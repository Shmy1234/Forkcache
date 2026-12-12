#include "forkcache/trace.hpp"

#include <gtest/gtest.h>

#include <string>

namespace forkcache {
namespace {

const std::string kValid =
    "forkcache-trace 1\n"
    "branch 0 0 -1 0 96\ndecode 16\npause 1000 900\ndecode 16\n"
    "branch 1 500 0 64 120\ndecode 8\n";

TEST(TraceParseTest, RejectsHeaderWithoutBranches) {
  EXPECT_FALSE(parse_trace("forkcache-trace 1\n").has_value());
}

TEST(TraceParseTest, ParsesBranchesAndSteps) {
  auto parsed = parse_trace(kValid);
  ASSERT_TRUE(parsed.has_value());
  const Trace& trace = parsed.value();
  ASSERT_EQ(trace.branches.size(), 2U);
  EXPECT_EQ(trace.branches[0].steps.size(), 3U);
  EXPECT_EQ(trace.branches[0].steps[1].kind, StepKind::kPause);
  EXPECT_EQ(trace.branches[0].steps[1].actual_us, 1000);
  EXPECT_EQ(trace.branches[0].steps[1].expected_us, 900);
  EXPECT_EQ(trace.branches[1].parent, 0);
  EXPECT_EQ(trace.branches[1].fork_tokens, 64);
}

TEST(TraceParseTest, AcceptsWindowsLineEndings) {
  EXPECT_TRUE(parse_trace("forkcache-trace 1\r\nbranch 0 0 -1 0 16\r\ndecode 1\r\n"));
}

TEST(TraceParseTest, RejectsMalformedTraces) {
  const std::string head = "forkcache-trace 1\n";
  EXPECT_FALSE(parse_trace("").has_value());
  EXPECT_FALSE(parse_trace("decode 4\n").has_value());
  EXPECT_FALSE(parse_trace(head + "decode 4\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 1 0 -1 0 16\ndecode 4\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 0 -1 0 16\npause 1 1\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 0 -1 0 16\ndecode x\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 0 -1 32 16\ndecode 4\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 0 -1 8 16\ndecode 4\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 0 -2 0 16\ndecode 4\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 0 -1 0 16 extra\ndecode 4\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 0 -1 0 16\ndecode 4 extra\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 0 -1 0 16\nsleep 4\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 0 -1 0 16\npause 0 10\ndecode 4\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 0 -1 0 16\npause 10 0\ndecode 4\n").has_value());
  EXPECT_FALSE(parse_trace(head + "branch 0 100 -1 0 16\ndecode 4\nbranch 1 50 0 16 16\ndecode 4\n")
                   .has_value());
}

}
}
