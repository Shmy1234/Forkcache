#include "forkcache/cost_model.hpp"

#include <cmath>
#include <exception>
#include <iterator>
#include <limits>
#include <map>
#include <optional>
#include <sstream>
#include <string>

namespace forkcache {
namespace {

constexpr std::int64_t kBytesPerMib = 1024 * 1024;

Expected<std::map<std::string, double>> parse_key_values(std::string_view text) {
  std::map<std::string, double> values;
  std::istringstream stream{std::string(text)};
  std::string line;
  int number = 0;
  while (std::getline(stream, line)) {
    ++number;
    if (line.empty()) {
      continue;
    }
    const auto equals = line.find('=');
    if (equals == std::string::npos) {
      return Error{"config line " + std::to_string(number) + ": expected key=value"};
    }
    try {
      const std::string value_text = line.substr(equals + 1);
      std::size_t consumed = 0;
      const double value = std::stod(value_text, &consumed);
      if (!std::isfinite(value) || value_text.find_first_not_of(" \t\r", consumed) !=
                                       std::string::npos) {
        return Error{"config line " + std::to_string(number) + ": invalid finite number"};
      }
      if (!values.emplace(line.substr(0, equals), value).second) {
        return Error{"config line " + std::to_string(number) + ": duplicate key"};
      }
    } catch (const std::exception&) {
      return Error{"config line " + std::to_string(number) + ": value is not a number"};
    }
  }
  return values;
}

std::optional<Error> validate_dimensions(const std::map<std::string, double>& values) {
  long double block_bytes = 2;
  for (const char* key : {"layers", "kv_heads", "head_dim", "dtype_bytes", "block_tokens"}) {
    const double value = values.at(key);
    if (std::floor(value) != value || value > std::numeric_limits<std::int32_t>::max()) {
      return Error{std::string("config needs an integer dimension: ") + key};
    }
    block_bytes *= value;
  }
  if (block_bytes > std::numeric_limits<std::int64_t>::max()) {
    return Error{"config block size exceeds integer range"};
  }
  for (const char* key : {"kv_budget_mib", "host_swap_mib"}) {
    if (values.at(key) >= static_cast<double>(std::numeric_limits<std::int64_t>::max()) /
                              static_cast<double>(kBytesPerMib)) {
      return Error{"config memory size exceeds integer range"};
    }
  }
  if (values.at("gpu_mfu") > 1.0) {
    return Error{"config gpu_mfu must be at most one"};
  }
  return std::nullopt;
}

std::int32_t as_int(double value) { return static_cast<std::int32_t>(value); }

std::int64_t mib_to_bytes(double mib) {
  return static_cast<std::int64_t>(mib * static_cast<double>(kBytesPerMib));
}

}

Expected<CostConfig> parse_cost_config(std::string_view text) {
  auto parsed = parse_key_values(text);
  if (!parsed) {
    return parsed.error();
  }
  auto values = parsed.value();
  const char* required[] = {"layers",         "kv_heads",       "head_dim",       "dtype_bytes",
                            "block_tokens",   "params_billion", "gpu_tflops",     "gpu_mfu",
                            "gpu_hbm_gbps",   "pcie_gbps",      "kv_budget_mib",  "host_swap_mib"};
  for (const char* key : required) {
    const auto found = values.find(key);
    if (found == values.end()) {
      return Error{std::string("config is missing ") + key};
    }
    if (found->second < 0.0 || (found->second == 0.0 && std::string(key) != "host_swap_mib")) {
      return Error{std::string("config value must be positive: ") + key};
    }
  }
  if (values.size() != std::size(required)) {
    return Error{"config has an unknown key"};
  }
  if (auto problem = validate_dimensions(values)) {
    return *problem;
  }
  CostConfig config;
  config.layers = as_int(values["layers"]);
  config.kv_heads = as_int(values["kv_heads"]);
  config.head_dim = as_int(values["head_dim"]);
  config.dtype_bytes = as_int(values["dtype_bytes"]);
  config.block_tokens = as_int(values["block_tokens"]);
  config.params_billion = values["params_billion"];
  config.gpu_tflops = values["gpu_tflops"];
  config.gpu_mfu = values["gpu_mfu"];
  config.gpu_hbm_gbps = values["gpu_hbm_gbps"];
  config.pcie_gbps = values["pcie_gbps"];
  config.kv_budget_bytes = mib_to_bytes(values["kv_budget_mib"]);
  config.host_swap_bytes = mib_to_bytes(values["host_swap_mib"]);
  return config;
}

CostModel::CostModel(const CostConfig& config) : config_(config) {}

std::int64_t CostModel::kv_bytes_per_token() const {
  return std::int64_t{2} * config_.layers * config_.kv_heads * config_.head_dim *
         config_.dtype_bytes;
}

std::int64_t CostModel::block_bytes() const { return kv_bytes_per_token() * block_tokens(); }

std::int64_t CostModel::budget_blocks() const { return config_.kv_budget_bytes / block_bytes(); }

std::int64_t CostModel::host_blocks() const { return config_.host_swap_bytes / block_bytes(); }

TimeUs CostModel::prefill_us(std::int64_t tokens) const {
  const double flops_per_token = 2.0 * config_.params_billion * 1e9;
  const double flops_per_us = config_.gpu_tflops * 1e12 * config_.gpu_mfu / 1e6;
  return std::llround(static_cast<double>(tokens) * flops_per_token / flops_per_us);
}

TimeUs CostModel::decode_us(std::int64_t tokens) const {
  const double weight_bytes = config_.params_billion * 1e9 * config_.dtype_bytes;
  const double bytes_per_us = config_.gpu_hbm_gbps * 1e3;
  return std::llround(static_cast<double>(tokens) * weight_bytes / bytes_per_us);
}

TimeUs CostModel::swap_us(std::int64_t bytes) const {
  const double bytes_per_us = config_.pcie_gbps * 1e3;
  return std::llround(static_cast<double>(bytes) / bytes_per_us);
}

}
