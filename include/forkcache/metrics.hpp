#pragma once

#include <cstdint>
#include <string>
#include <string_view>

namespace forkcache {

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

  bool operator==(const RunMetrics&) const = default;
  double modeled_goodput_tokens_per_s() const;
};

std::string to_json(std::string_view policy, const RunMetrics& metrics);

}
