#pragma once

#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

namespace forkcache {

struct BranchPhase {
  std::int32_t branch;
  std::int64_t start_us;
  std::int64_t end_us;
  std::string state;
  bool operator==(const BranchPhase&) const = default;
};

struct MemoryPoint {
  std::int64_t time_us;
  std::int64_t resident_blocks;
  std::int64_t swapped_blocks;
  std::int64_t dropped_blocks;
  bool operator==(const MemoryPoint&) const = default;
};

struct RunMetrics {
  std::int64_t budget_blocks = 0;
  std::int64_t block_bytes = 0;
  std::int64_t makespan_us = 0;
  std::int64_t decoded_tokens = 0;
  std::int64_t prefill_tokens = 0;
  std::int64_t recomputed_tokens = 0;
  std::int64_t prefix_hit_tokens = 0;
  std::int64_t swap_out_bytes = 0;
  std::int64_t swap_in_bytes = 0;
  std::int64_t evictions = 0;
  std::int64_t drops = 0;
  std::int64_t swaps = 0;
  std::int64_t peak_resident_blocks = 0;
  std::int64_t resumes = 0;
  std::int64_t stalled_resumes = 0;
  std::int64_t resume_stall_us = 0;
  std::vector<BranchPhase> phases;
  std::vector<MemoryPoint> memory;

  bool operator==(const RunMetrics&) const = default;
  double modeled_goodput_tokens_per_s() const;
};

std::string to_json(std::string_view policy, const RunMetrics& metrics);

}
