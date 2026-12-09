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
  Eviction choose(std::span<const Candidate> candidates, const EvictionContext&) const override {
    return {best_index(candidates, older), EvictAction::kDrop};
  }
};

class PrefixRefcountPolicy final : public Policy {
 public:
  std::string_view name() const override { return "prefix"; }
  Eviction choose(std::span<const Candidate> candidates, const EvictionContext&) const override {
    const auto less = [](const Candidate& left, const Candidate& right) {
      return std::tie(left.refs, left.last_use, left.key) <
             std::tie(right.refs, right.last_use, right.key);
    };
    return {best_index(candidates, less), EvictAction::kDrop};
  }
};

class RecomputeSwapPolicy final : public Policy {
 public:
  std::string_view name() const override { return "heuristic"; }
  Eviction choose(std::span<const Candidate> candidates,
                  const EvictionContext& context) const override {
    const EvictAction action =
        swap_is_worthwhile(context) ? EvictAction::kSwap : EvictAction::kDrop;
    return {best_index(candidates, older), action};
  }
};

class LifecyclePolicy final : public Policy {
 public:
  std::string_view name() const override { return "lifecycle"; }
  Eviction choose(std::span<const Candidate> candidates,
                  const EvictionContext& context) const override {
    const TimeUs now = context.now;
    const auto less = [now](const Candidate& left, const Candidate& right) {
      const TimeUs left_gap = reuse_gap(left, now);
      const TimeUs right_gap = reuse_gap(right, now);
      if (left_gap != right_gap) {
        return left_gap > right_gap;
      }
      if (left.refs != right.refs) {
        return left.refs < right.refs;
      }
      return older(left, right);
    };
    const std::size_t index = best_index(candidates, less);
    const bool live = candidates[index].refs > 0;
    const bool swap = live && swap_is_worthwhile(context);
    return {index, swap ? EvictAction::kSwap : EvictAction::kDrop};
  }
};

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
