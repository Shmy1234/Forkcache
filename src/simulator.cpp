#include "forkcache/simulator.hpp"

#include <algorithm>
#include <map>
#include <set>
#include <string>

namespace forkcache {

Simulator::Simulator(const CostModel& cost, const Policy& policy, const Trace& trace)
    : cost_(cost), policy_(policy) {
  branches_.resize(trace.branches.size());
  for (std::size_t index = 0; index < trace.branches.size(); ++index) {
    branches_[index].spec = &trace.branches[index];
  }
}

Expected<RunMetrics> Simulator::run() {
  note_memory(0);
  for (std::size_t index = 0; index < branches_.size(); ++index) {
    push_event(branches_[index].spec->start_us, index);
  }
  while (!queue_.empty()) {
    const ReadyEvent event = queue_.top();
    queue_.pop();
    if (auto problem = execute(event)) {
      return *problem;
    }
  }
  metrics_.budget_blocks = cost_.budget_blocks();
  metrics_.block_bytes = cost_.block_bytes();
  note_memory(metrics_.makespan_us);
  return metrics_;
}

void Simulator::push_event(TimeUs time, std::size_t branch) {
  queue_.push(ReadyEvent{time, sequence_++, branch});
}

std::int64_t Simulator::blocks_for(std::int64_t tokens) const {
  const std::int64_t per_block = cost_.block_tokens();
  return (tokens + per_block - 1) / per_block;
}

std::optional<Error> Simulator::execute(const ReadyEvent& event) {
  BranchRuntime& branch = branches_[event.branch];
  const TimeUs start = std::max(event.time, server_free_);
  if (start > event.time) {
    metrics_.phases.push_back({branch.spec->id, event.time, start, "queued"});
  }
  const bool resuming = branch.state == BranchState::kPaused;
  if (branch.state == BranchState::kPending) {
    if (auto problem = activate(branch)) {
      return problem;
    }
  }
  branch.state = BranchState::kRunning;
  auto ready = make_resident(branch, start);
  if (!ready) {
    return ready.error();
  }
  metrics_.phases.push_back(
      {branch.spec->id, start, ready.value(), resuming ? "restore" : "prefill"});
  if (resuming) {
    const TimeUs stall = ready.value() - start;
    ++metrics_.resumes;
    metrics_.resume_stall_us += stall;
    metrics_.stalled_resumes += stall > 0 ? 1 : 0;
  }
  return run_steps(event.branch, ready.value());
}

std::optional<Error> Simulator::activate(BranchRuntime& branch) {
  const BranchSpec& spec = *branch.spec;
  const std::int64_t per_block = cost_.block_tokens();
  const std::int64_t total_blocks = blocks_for(spec.prompt_tokens);
  std::int64_t shared_blocks = 0;
  if (spec.parent >= 0) {
    const BranchRuntime& parent = branches_[static_cast<std::size_t>(spec.parent)];
    const std::int64_t shared_tokens = std::min(spec.fork_tokens, parent.spec->prompt_tokens);
    shared_blocks = std::min(shared_tokens / per_block, total_blocks);
    if (static_cast<std::int64_t>(parent.table.size()) < shared_blocks) {
      return Error{"branch " + std::to_string(spec.id) + " forks a parent that has not started"};
    }
    for (std::int64_t index = 0; index < shared_blocks; ++index) {
      const BlockKey key = parent.table[static_cast<std::size_t>(index)];
      table_.retain(key);
      branch.table.push_back(key);
      if (table_.at(key).state == BlockState::kResident) {
        metrics_.prefix_hit_tokens += per_block;
      }
    }
  }
  for (std::int64_t index = shared_blocks; index < total_blocks; ++index) {
    const BlockKey key{spec.id, static_cast<std::int32_t>(index)};
    table_.add(key, BlockState::kDropped, false);
    table_.retain(key);
    branch.table.push_back(key);
  }
  branch.tokens = spec.prompt_tokens;
  return std::nullopt;
}

Expected<TimeUs> Simulator::make_resident(BranchRuntime& branch, TimeUs now) {
  std::int64_t missing = 0;
  for (const BlockKey& key : branch.table) {
    missing += table_.at(key).state == BlockState::kResident ? 0 : 1;
  }
  if (auto problem = make_room(missing, branch, now)) {
    return *problem;
  }
  const std::int64_t per_block = cost_.block_tokens();
  std::int64_t compute_tokens = 0;
  std::int64_t swap_in_blocks = 0;
  for (const BlockKey& key : branch.table) {
    const Block block = table_.at(key);
    if (block.state == BlockState::kResident) {
      continue;
    }
    if (block.state == BlockState::kSwapped) {
      ++swap_in_blocks;
    } else {
      compute_tokens += per_block;
      (block.materialized ? metrics_.recomputed_tokens : metrics_.prefill_tokens) += per_block;
    }
    table_.set_state(key, BlockState::kResident);
    table_.mark_materialized(key);
  }
  note_memory(now);
  TimeUs ready = now + cost_.prefill_us(compute_tokens);
  if (swap_in_blocks > 0) {
    const std::int64_t bytes = swap_in_blocks * cost_.block_bytes();
    metrics_.swap_in_bytes += bytes;
    link_free_ = std::max(link_free_, now) + cost_.swap_us(bytes);
    ready = std::max(ready, link_free_);
  }
  return ready;
}

std::vector<Candidate> Simulator::build_candidates(const BranchRuntime& branch,
                                                   TimeUs now) const {
  std::map<BlockKey, TimeUs> next_use;
  for (const BranchRuntime& other : branches_) {
    if (other.state == BranchState::kPending || other.state == BranchState::kDone) {
      continue;
    }
    const bool overdue = other.actual_resume <= now;
    const TimeUs use = other.state == BranchState::kPaused && !overdue ? other.expected_resume : now;
    for (const BlockKey& key : other.table) {
      const auto inserted = next_use.try_emplace(key, use);
      inserted.first->second = std::min(inserted.first->second, use);
    }
  }
  const std::set<BlockKey> pinned(branch.table.begin(), branch.table.end());
  std::vector<Candidate> candidates;
  for (const auto& entry : table_.blocks()) {
    if (entry.second.state != BlockState::kResident || pinned.count(entry.first) > 0) {
      continue;
    }
    const auto found = next_use.find(entry.first);
    const TimeUs use = found == next_use.end() ? kNever : found->second;
    candidates.push_back({entry.first, entry.second.refs, entry.second.last_use, use});
  }
  return candidates;
}

std::optional<Error> Simulator::make_room(std::int64_t needed, const BranchRuntime& branch,
                                          TimeUs now) {
  std::int64_t over = table_.count(BlockState::kResident) + needed - cost_.budget_blocks();
  if (over <= 0) {
    return std::nullopt;
  }
  std::vector<Candidate> candidates = build_candidates(branch, now);
  while (over > 0) {
    if (candidates.empty()) {
      return Error{"kv budget is too small for the working set of branch " +
                   std::to_string(branch.spec->id)};
    }
    const EvictionContext context{now, 2 * cost_.swap_us(cost_.block_bytes()),
                                  cost_.prefill_us(cost_.block_tokens()),
                                  table_.count(BlockState::kSwapped) < cost_.host_blocks()};
    const Eviction choice = policy_.choose(candidates, context);
    if (choice.index >= candidates.size()) {
      return Error{"policy chose an invalid victim"};
    }
    evict(candidates[choice.index].key, choice.action, now);
    candidates.erase(candidates.begin() + static_cast<std::ptrdiff_t>(choice.index));
    --over;
  }
  return std::nullopt;
}

void Simulator::evict(BlockKey key, EvictAction action, TimeUs now) {
  const bool host_full = table_.count(BlockState::kSwapped) >= cost_.host_blocks();
  ++metrics_.evictions;
  if (action == EvictAction::kSwap && !host_full) {
    table_.set_state(key, BlockState::kSwapped);
    ++metrics_.swaps;
    metrics_.swap_out_bytes += cost_.block_bytes();
    link_free_ = std::max(link_free_, now) + cost_.swap_us(cost_.block_bytes());
    note_memory(now);
    return;
  }
  table_.set_state(key, BlockState::kDropped);
  ++metrics_.drops;
  note_memory(now);
}

std::optional<Error> Simulator::grow(BranchRuntime& branch, std::int64_t tokens, TimeUs now) {
  const std::int64_t new_tokens = branch.tokens + tokens;
  const std::int64_t extra = blocks_for(new_tokens) - static_cast<std::int64_t>(branch.table.size());
  if (extra > 0) {
    if (auto problem = make_room(extra, branch, now)) {
      return problem;
    }
    for (std::int64_t added = 0; added < extra; ++added) {
      const BlockKey key{branch.spec->id, static_cast<std::int32_t>(branch.table.size())};
      table_.add(key, BlockState::kResident, true);
      table_.retain(key);
      branch.table.push_back(key);
    }
    note_memory(now);
  }
  branch.tokens = new_tokens;
  return std::nullopt;
}

std::optional<Error> Simulator::run_steps(std::size_t index, TimeUs now) {
  BranchRuntime& branch = branches_[index];
  const std::vector<Step>& steps = branch.spec->steps;
  while (branch.next_step < steps.size()) {
    const Step& step = steps[branch.next_step++];
    if (step.kind == StepKind::kPause) {
      branch.state = BranchState::kPaused;
      branch.expected_resume = now + step.expected_us;
      branch.actual_resume = now + step.actual_us;
      metrics_.phases.push_back({branch.spec->id, now, branch.actual_resume, "pause"});
      push_event(branch.actual_resume, index);
      finish_job(now);
      return std::nullopt;
    }
    if (auto problem = grow(branch, step.tokens, now)) {
      return problem;
    }
    const TimeUs decode_start = now;
    now += cost_.decode_us(step.tokens);
    metrics_.phases.push_back({branch.spec->id, decode_start, now, "decode"});
    metrics_.decoded_tokens += step.tokens;
    for (const BlockKey& key : branch.table) {
      table_.touch(key, now);
    }
  }
  branch.state = BranchState::kDone;
  for (const BlockKey& key : branch.table) {
    table_.release(key);
  }
  finish_job(now);
  return std::nullopt;
}

void Simulator::finish_job(TimeUs now) {
  server_free_ = now;
  metrics_.makespan_us = std::max(metrics_.makespan_us, now);
}

void Simulator::note_memory(TimeUs now) {
  metrics_.peak_resident_blocks =
      std::max(metrics_.peak_resident_blocks, table_.count(BlockState::kResident));
  metrics_.memory.push_back({now, table_.count(BlockState::kResident),
                             table_.count(BlockState::kSwapped),
                             table_.count(BlockState::kDropped)});
}

Expected<RunMetrics> simulate(const CostModel& cost, const Policy& policy, const Trace& trace) {
  Simulator simulator(cost, policy, trace);
  return simulator.run();
}

}
