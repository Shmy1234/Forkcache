#pragma once

#include <compare>
#include <cstdint>
#include <limits>

namespace forkcache {

using TimeUs = std::int64_t;
using BranchId = std::int32_t;

inline constexpr TimeUs kNever = std::numeric_limits<TimeUs>::max();

struct BlockKey {
  BranchId origin;
  std::int32_t index;

  auto operator<=>(const BlockKey&) const = default;
};

enum class BlockState { kResident, kSwapped, kDropped };

enum class BranchState { kPending, kRunning, kPaused, kDone };

enum class EvictAction { kSwap, kDrop };

}  // namespace forkcache
