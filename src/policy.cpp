#include "forkcache/policy.hpp"

#include <algorithm>
#include <string>
#include <tuple>

namespace forkcache {
namespace {

template <typename Less>
std::size_t best_index(std::span<const Candidate> candidates, Less less) {
  std::size_t best = 0;
  for (std::size_t index = 1; index < candidates.size(); ++index) {
    if (less(candidates[index], candidates[best])) {
      best = index;
    }
  }
  return best;
}

bool older(const Candidate& left, const Candidate& right) {
  return std::tie(left.last_use, left.key) < std::tie(right.last_use, right.key);
}

bool swap_is_worthwhile(const EvictionContext& context) {
  return context.host_has_room && context.swap_round_trip_us < context.recompute_us;
}

TimeUs reuse_gap(const Candidate& candidate, TimeUs now) {
  if (candidate.next_use == kNever) {
    return kNever;
  }
  return std::max<TimeUs>(0, candidate.next_use - now);
}

class LruPolicy final : public Policy {
 public:
  std::string_view name() const override { return "lru"; }
};

class PrefixRefcountPolicy final : public Policy {
 public:
  std::string_view name() const override { return "prefix"; }
  bool precedes(const Candidate& left, const Candidate& right, TimeUs) const override {
    return std::tie(left.refs, left.last_use, left.key) <
           std::tie(right.refs, right.last_use, right.key);
  }
};

class RecomputeSwapPolicy final : public Policy {
 public:
  std::string_view name() const override { return "heuristic"; }
  EvictAction action(const Candidate&, const EvictionContext& context) const override {
    return swap_is_worthwhile(context) ? EvictAction::kSwap : EvictAction::kDrop;
  }
};

class LifecyclePolicy final : public Policy {
 public:
  std::string_view name() const override { return "lifecycle"; }
  bool precedes(const Candidate& left, const Candidate& right, TimeUs now) const override {
    const TimeUs left_gap = reuse_gap(left, now);
    const TimeUs right_gap = reuse_gap(right, now);
    if (left_gap != right_gap) {
      return left_gap > right_gap;
    }
    if (left.refs != right.refs) {
      return left.refs < right.refs;
    }
    return older(left, right);
  }
  EvictAction action(const Candidate& victim, const EvictionContext& context) const override {
    const bool swap = victim.refs > 0 && swap_is_worthwhile(context);
    return swap ? EvictAction::kSwap : EvictAction::kDrop;
  }
};

}

bool Policy::precedes(const Candidate& left, const Candidate& right, TimeUs) const {
  return older(left, right);
}

EvictAction Policy::action(const Candidate&, const EvictionContext&) const {
  return EvictAction::kDrop;
}

Eviction Policy::choose(std::span<const Candidate> candidates, const EvictionContext& context) const {
  const auto less = [&](const Candidate& a, const Candidate& b) {
    return precedes(a, b, context.now);
  };
  const auto index = best_index(candidates, less);
  return {index, action(candidates[index], context)};
}

void Policy::rank(std::span<Candidate> candidates, std::size_t count, TimeUs now) const {
  const auto less = [&](const Candidate& a, const Candidate& b) { return precedes(a, b, now); };
  const auto limit = static_cast<std::ptrdiff_t>(std::min(count, candidates.size()));
  std::partial_sort(candidates.begin(), candidates.begin() + limit, candidates.end(), less);
}

Expected<std::unique_ptr<Policy>> make_policy(std::string_view name) {
  if (name == "lru") {
    return std::unique_ptr<Policy>(std::make_unique<LruPolicy>());
  }
  if (name == "prefix") {
    return std::unique_ptr<Policy>(std::make_unique<PrefixRefcountPolicy>());
  }
  if (name == "heuristic") {
    return std::unique_ptr<Policy>(std::make_unique<RecomputeSwapPolicy>());
  }
  if (name == "lifecycle") {
    return std::unique_ptr<Policy>(std::make_unique<LifecyclePolicy>());
  }
  return Error{"unknown policy: " + std::string(name)};
}

}
