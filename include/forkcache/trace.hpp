#pragma once

#include <cstdint>
#include <string_view>
#include <vector>

#include "forkcache/expected.hpp"
#include "forkcache/types.hpp"

namespace forkcache {

enum class StepKind { kDecode, kPause };

struct Step {
  StepKind kind;
  std::int64_t tokens;
  TimeUs actual_us;
  TimeUs expected_us;
};

struct BranchSpec {
  BranchId id;
  TimeUs start_us;
  BranchId parent;
  std::int64_t fork_tokens;
  std::int64_t prompt_tokens;
  std::vector<Step> steps;
};

struct Trace {
  std::vector<BranchSpec> branches;
};

Expected<Trace> parse_trace(std::string_view text);

}  // namespace forkcache
