#pragma once

#include <cstddef>
#include <optional>
#include <queue>
#include <functional>
#include <vector>

#include "forkcache/block_table.hpp"
#include "forkcache/cost_model.hpp"
#include "forkcache/expected.hpp"
#include "forkcache/metrics.hpp"
#include "forkcache/policy.hpp"
#include "forkcache/trace.hpp"

namespace forkcache {

class Simulator {
 public:
  Simulator(const CostModel& cost, const Policy& policy, const Trace& trace);

  Expected<RunMetrics> run();
  const BlockTable& blocks() const { return table_; }

 private:
  struct BranchRuntime {
    const BranchSpec* spec = nullptr;
    BranchState state = BranchState::kPending;
    std::vector<BlockKey> table;
    std::int64_t tokens = 0;
    std::size_t next_step = 0;
    TimeUs expected_resume = 0;
    TimeUs actual_resume = 0;
  };

  struct ReadyEvent {
    TimeUs time;
    std::int64_t sequence;
    std::size_t branch;

    bool operator>(const ReadyEvent& other) const {
      return time != other.time ? time > other.time : sequence > other.sequence;
    }
  };

  using EventQueue =
      std::priority_queue<ReadyEvent, std::vector<ReadyEvent>, std::greater<ReadyEvent>>;

  void push_event(TimeUs time, std::size_t branch);
  std::optional<Error> execute(const ReadyEvent& event);
  std::optional<Error> activate(BranchRuntime& branch);
  Expected<TimeUs> make_resident(BranchRuntime& branch, TimeUs now);
  std::optional<Error> make_room(std::int64_t needed, const BranchRuntime& branch, TimeUs now);
  std::optional<Error> grow(BranchRuntime& branch, std::int64_t tokens, TimeUs now);
  std::optional<Error> run_steps(std::size_t index, TimeUs now);
  std::vector<Candidate> build_candidates(const BranchRuntime& branch, TimeUs now) const;
  void evict(BlockKey key, EvictAction action, TimeUs now);
  void finish_job(TimeUs now);
  void note_memory(TimeUs now);
  std::int64_t blocks_for(std::int64_t tokens) const;

  const CostModel& cost_;
  const Policy& policy_;
  BlockTable table_;
  std::vector<BranchRuntime> branches_;
  EventQueue queue_;
  std::int64_t sequence_ = 0;
  TimeUs server_free_ = 0;
  TimeUs link_free_ = 0;
  RunMetrics metrics_;
};

Expected<RunMetrics> simulate(const CostModel& cost, const Policy& policy, const Trace& trace);

}
