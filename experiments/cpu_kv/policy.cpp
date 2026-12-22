#include <array>
#include <cstdint>
#include <exception>

#include "forkcache/policy.hpp"

namespace {

forkcache::Candidate candidate(const int* row) {
  const auto next = row[2] < 0 ? forkcache::kNever : row[2];
  return {{row[0], 0}, next == forkcache::kNever ? 0 : 1, row[1], next};
}

}

extern "C" __declspec(dllexport) int victim(const char* name, int now, const int* rows) {
  try {
    auto policy = forkcache::make_policy(name);
    if (!policy) {
      return -1;
    }
    const std::array options{candidate(rows), candidate(rows + 3)};
    const auto decision = policy.value()->choose(options, {now, 0, 0, false});
    return decision.action == forkcache::EvictAction::kDrop ? static_cast<int>(decision.index) : -1;
  } catch (const std::exception&) {
    return -1;
  }
}
