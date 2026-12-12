#pragma once

#include <cstddef>
#include <cstdint>
#include <memory>
#include <span>
#include <string_view>

#include "forkcache/expected.hpp"
#include "forkcache/types.hpp"

namespace forkcache {

struct Candidate {
  BlockKey key;
  std::int32_t refs;
  TimeUs last_use;
  TimeUs next_use;
};

struct EvictionContext {
  TimeUs now;
  TimeUs swap_round_trip_us;
  TimeUs recompute_us;
  bool host_has_room;
};

struct Eviction {
  std::size_t index;
  EvictAction action;
};

class Policy {
 public:
  virtual ~Policy() = default;
  virtual std::string_view name() const = 0;
  void rank(std::span<Candidate> candidates, std::size_t count, TimeUs now) const;
  virtual bool precedes(const Candidate& left, const Candidate& right, TimeUs now) const;
  virtual EvictAction action(const Candidate& victim, const EvictionContext& context) const;
  Eviction choose(std::span<const Candidate> candidates, const EvictionContext& context) const;
};

Expected<std::unique_ptr<Policy>> make_policy(std::string_view name);

}
