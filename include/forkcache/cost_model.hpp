#pragma once

#include <cstdint>
#include <string_view>

#include "forkcache/expected.hpp"
#include "forkcache/types.hpp"

namespace forkcache {

struct CostConfig {
  std::int32_t layers = 32;
  std::int32_t kv_heads = 8;
  std::int32_t head_dim = 128;
  std::int32_t dtype_bytes = 2;
  std::int32_t block_tokens = 16;
  double params_billion = 8.0;
  double gpu_tflops = 312.0;
  double gpu_mfu = 0.5;
  double gpu_hbm_gbps = 2000.0;
  double pcie_gbps = 25.0;
  std::int64_t kv_budget_bytes = 0;
  std::int64_t host_swap_bytes = 0;
};

Expected<CostConfig> parse_cost_config(std::string_view text);

class CostModel {
 public:
  explicit CostModel(const CostConfig& config);

  std::int64_t block_tokens() const { return config_.block_tokens; }
  std::int64_t kv_bytes_per_token() const;
  std::int64_t block_bytes() const;
  std::int64_t budget_blocks() const;
  std::int64_t host_blocks() const;
  TimeUs prefill_us(std::int64_t tokens) const;
  TimeUs decode_us(std::int64_t tokens) const;
  TimeUs swap_us(std::int64_t bytes) const;

 private:
  CostConfig config_;
};

}  // namespace forkcache
