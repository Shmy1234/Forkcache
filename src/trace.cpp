#include "forkcache/trace.hpp"

#include <optional>
#include <sstream>
#include <string>

namespace forkcache {
namespace {

constexpr std::string_view kHeader = "forkcache-trace 1";

Error line_error(int number, const std::string& what) {
  return Error{"trace line " + std::to_string(number) + ": " + what};
}

Expected<BranchSpec> parse_branch(std::istringstream& fields, int number) {
  BranchSpec branch{};
  if (!(fields >> branch.id >> branch.start_us >> branch.parent >> branch.fork_tokens >>
        branch.prompt_tokens)) {
    return line_error(number, "branch needs five integers");
  }
  std::string extra;
  if (fields >> extra) {
    return line_error(number, "unexpected trailing fields");
  }
  return branch;
}

Expected<Step> parse_step(const std::string& word, std::istringstream& fields, int number) {
  Step step{};
  if (word == "decode") {
    step.kind = StepKind::kDecode;
    if (!(fields >> step.tokens) || step.tokens <= 0) {
      return line_error(number, "decode needs a positive token count");
    }
    std::string extra;
    if (fields >> extra) {
      return line_error(number, "unexpected trailing fields");
    }
    return step;
  }
  step.kind = StepKind::kPause;
  if (!(fields >> step.actual_us >> step.expected_us) || step.actual_us < 0 ||
      step.expected_us < 0) {
    return line_error(number, "pause needs two non-negative durations");
  }
  std::string extra;
  if (fields >> extra) {
    return line_error(number, "unexpected trailing fields");
  }
  return step;
}

std::optional<Error> validate_branch(const BranchSpec& branch, const std::vector<BranchSpec>& all) {
  const std::string name = "branch " + std::to_string(branch.id) + ": ";
  if (branch.prompt_tokens <= 0 || branch.start_us < 0) {
    return Error{name + "invalid prompt or start"};
  }
  if (branch.fork_tokens < 0 || branch.fork_tokens > branch.prompt_tokens) {
    return Error{name + "invalid fork tokens"};
  }
  if (branch.parent < -1 || branch.parent >= branch.id) {
    return Error{name + "invalid parent id"};
  }
  if (branch.parent == -1 && branch.fork_tokens != 0) {
    return Error{name + "root branch cannot have fork tokens"};
  }
  if (branch.parent >= 0 && all[static_cast<std::size_t>(branch.parent)].start_us > branch.start_us) {
    return Error{name + "parent starts later"};
  }
  if (branch.steps.empty() || branch.steps.back().kind != StepKind::kDecode) {
    return Error{name + "last step must be a decode"};
  }
  return std::nullopt;
}

std::optional<Error> validate(const Trace& trace) {
  for (std::size_t index = 0; index < trace.branches.size(); ++index) {
    if (static_cast<std::size_t>(trace.branches[index].id) != index) {
      return Error{"branch ids must be 0..n-1 in order"};
    }
    if (auto problem = validate_branch(trace.branches[index], trace.branches)) {
      return problem;
    }
  }
  return std::nullopt;
}

}

Expected<Trace> parse_trace(std::string_view text) {
  std::istringstream stream{std::string(text)};
  std::string line;
  Trace trace;
  int number = 0;
  bool header_seen = false;
  while (std::getline(stream, line)) {
    ++number;
    if (!line.empty() && line.back() == '\r') {
      line.pop_back();
    }
    std::istringstream fields(line);
    std::string word;
    if (!(fields >> word)) {
      continue;
    }
    if (!header_seen) {
      if (line != kHeader) {
        return line_error(number, "missing trace header");
      }
      header_seen = true;
      continue;
    }
    if (word == "branch") {
      auto branch = parse_branch(fields, number);
      if (!branch) {
        return branch.error();
      }
      trace.branches.push_back(branch.value());
      continue;
    }
    if (trace.branches.empty()) {
      return line_error(number, "step before any branch");
    }
    if (word != "decode" && word != "pause") {
      return line_error(number, "unknown record " + word);
    }
    auto step = parse_step(word, fields, number);
    if (!step) {
      return step.error();
    }
    trace.branches.back().steps.push_back(step.value());
  }
  if (!header_seen || trace.branches.empty()) {
    return Error{"trace is empty"};
  }
  if (auto problem = validate(trace)) {
    return *problem;
  }
  return trace;
}

}
