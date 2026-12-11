#include "forkcache/simulator.hpp"

#include <gtest/gtest.h>

#include <memory>
#include <sstream>
#include <string>

namespace forkcache {
namespace {

constexpr std::int64_t kBlockBytes = 8192;

CostConfig tiny_config(std::int64_t budget_blocks, std::int64_t host_blocks) {
  CostConfig config;
  config.layers = 2;
  config.kv_heads = 1;
  config.head_dim = 64;
  config.dtype_bytes = 2;
  config.block_tokens = 16;
  config.params_billion = 1.0;
  config.gpu_tflops = 100.0;
  config.gpu_mfu = 0.5;
  config.gpu_hbm_gbps = 1000.0;
  config.pcie_gbps = 0.1;
  config.kv_budget_bytes = budget_blocks * kBlockBytes;
  config.host_swap_bytes = host_blocks * kBlockBytes;
  return config;
}

Trace parse(const std::string& text) {
  auto parsed = parse_trace(text);
  EXPECT_TRUE(parsed.has_value());
  return parsed.value();
}

const std::string kTwoBranches =
    "forkcache-trace 1\n"
    "branch 0 0 -1 0 96\ndecode 16\npause 1000000 1000000\ndecode 16\n"
    "branch 1 1000 -1 0 96\ndecode 16\npause 100 100\ndecode 16\n";

struct Outcome {
  RunMetrics metrics;
  bool consistent;
};

Outcome run(const CostConfig& config, const Trace& trace, std::string_view policy_name) {
  const CostModel cost(config);
  auto policy = make_policy(policy_name);
  EXPECT_TRUE(policy.has_value());
  Simulator simulator(cost, *policy.value(), trace);
  auto result = simulator.run();
  EXPECT_TRUE(result.has_value());
  return {result.value(), simulator.blocks().consistent()};
}

TEST(ResumeCostTest, EvictedBlocksArePaidForAsRecomputeOnResume) {
  const Outcome outcome = run(tiny_config(10, 0), parse(kTwoBranches), "lru");
  EXPECT_EQ(outcome.metrics.prefill_tokens, 192);
  EXPECT_EQ(outcome.metrics.decoded_tokens, 64);
  EXPECT_EQ(outcome.metrics.recomputed_tokens, 80);
  EXPECT_EQ(outcome.metrics.resumes, 2);
  EXPECT_EQ(outcome.metrics.stalled_resumes, 1);
  EXPECT_EQ(outcome.metrics.resume_stall_us, 3200);
  EXPECT_TRUE(outcome.consistent);
}

TEST(ResumeCostTest, AmpleMemoryMeansResumeFindsItsBlocks) {
  const Outcome outcome = run(tiny_config(100, 0), parse(kTwoBranches), "lru");
  EXPECT_EQ(outcome.metrics.recomputed_tokens, 0);
  EXPECT_EQ(outcome.metrics.resume_stall_us, 0);
  EXPECT_EQ(outcome.metrics.evictions, 0);
  EXPECT_EQ(outcome.metrics.prefill_tokens, 192);
}

TEST(ResumeCostTest, SwappedBlocksPaySwapInInsteadOfRecompute) {
  const Outcome outcome = run(tiny_config(10, 20), parse(kTwoBranches), "heuristic");
  EXPECT_EQ(outcome.metrics.recomputed_tokens, 0);
  EXPECT_EQ(outcome.metrics.swap_in_bytes, 5 * kBlockBytes);
  EXPECT_GE(outcome.metrics.swap_out_bytes, outcome.metrics.swap_in_bytes);
  EXPECT_GT(outcome.metrics.resume_stall_us, 0);
  EXPECT_TRUE(outcome.consistent);
}

TEST(ResumeCostTest, FullHostMemoryTurnsSwapIntoDrop) {
  const Outcome outcome = run(tiny_config(10, 1), parse(kTwoBranches), "heuristic");
  EXPECT_GT(outcome.metrics.recomputed_tokens, 0);
  EXPECT_GT(outcome.metrics.drops, 0);
  EXPECT_LE(outcome.metrics.swap_out_bytes, outcome.metrics.swaps * kBlockBytes);
}

TEST(ForkTest, ChildSharesWholePrefixBlocksWithItsParent) {
  const std::string text =
      "forkcache-trace 1\n"
      "branch 0 0 -1 0 96\ndecode 16\npause 1000 1000\ndecode 16\n"
      "branch 1 100 0 96 112\ndecode 16\n";
  const Outcome outcome = run(tiny_config(100, 0), parse(text), "prefix");
  EXPECT_EQ(outcome.metrics.prefix_hit_tokens, 96);
  EXPECT_EQ(outcome.metrics.prefill_tokens, 96 + 16);
  EXPECT_EQ(outcome.metrics.recomputed_tokens, 0);
}

TEST(BudgetTest, ABranchLargerThanTheBudgetIsAnError) {
  const CostModel cost(tiny_config(3, 0));
  auto policy = make_policy("lru");
  const Trace trace = parse(kTwoBranches);
  EXPECT_FALSE(simulate(cost, *policy.value(), trace).has_value());
}

std::string workload_text() {
  std::ostringstream text;
  text << "forkcache-trace 1\n";
  int id = 0;
  for (int agent = 0; agent < 4; ++agent) {
    const int root = id;
    const long long start = agent * 1000000LL;
    text << "branch " << id++ << " " << start << " -1 0 320\ndecode 32\npause 50000 50000\ndecode 32\n";
    for (int child = 0; child < 3; ++child) {
      text << "branch " << id++ << " " << start + (child + 1) * 100000LL << " " << root
           << " 320 400\ndecode 32\npause " << (child % 2 == 0 ? 50000 : 2000000) << " "
           << (child % 2 == 0 ? 50000 : 2000000)
           << "\ndecode 32\npause 50000 50000\ndecode 32\n";
    }
  }
  return text.str();
}

TEST(BudgetInvariantTest, ResidentMemoryNeverExceedsTheBudgetUnderAnyPolicy) {
  const Trace trace = parse(workload_text());
  std::int64_t expected_decoded = 0;
  for (const BranchSpec& branch : trace.branches) {
    for (const Step& step : branch.steps) {
      expected_decoded += step.kind == StepKind::kDecode ? step.tokens : 0;
    }
  }
  for (const char* name : {"lru", "prefix", "heuristic", "lifecycle"}) {
    const Outcome outcome = run(tiny_config(80, 40), trace, name);
    EXPECT_LE(outcome.metrics.peak_resident_blocks, 80) << name;
    EXPECT_GT(outcome.metrics.evictions, 0) << name;
    EXPECT_EQ(outcome.metrics.decoded_tokens, expected_decoded) << name;
    EXPECT_TRUE(outcome.consistent) << name;
  }
}

TEST(DeterminismTest, SameTraceAndPolicyGiveIdenticalResults) {
  const Trace trace = parse(workload_text());
  for (const char* name : {"lru", "prefix", "heuristic", "lifecycle"}) {
    const Outcome first = run(tiny_config(80, 40), trace, name);
    const Outcome second = run(tiny_config(80, 40), trace, name);
    EXPECT_EQ(first.metrics, second.metrics) << name;
  }
}

TEST(MetricsTest, GoodputIsModeledAndJsonCarriesTheLabel) {
  RunMetrics metrics;
  metrics.decoded_tokens = 500;
  metrics.makespan_us = 2000000;
  EXPECT_DOUBLE_EQ(metrics.modeled_goodput_tokens_per_s(), 250.0);
  const std::string json = to_json("lru", metrics);
  EXPECT_NE(json.find("\"policy\":\"lru\""), std::string::npos);
  EXPECT_NE(json.find("modeled"), std::string::npos);
  EXPECT_EQ(RunMetrics{}.modeled_goodput_tokens_per_s(), 0.0);
}

TEST(TimelineTest, RecordsExecutedPhasesAndMemoryWithinTheBudget) {
  const Outcome outcome = run(tiny_config(10, 0), parse(kTwoBranches), "lru");
  std::int64_t decode_us = 0;
  bool saw_pause = false;
  bool saw_recompute = false;
  for (const auto& phase : outcome.metrics.phases) {
    EXPECT_GE(phase.end_us, phase.start_us);
    EXPECT_GE(phase.branch, 0);
    EXPECT_LT(phase.branch, 2);
    if (phase.state == "decode") {
      decode_us += phase.end_us - phase.start_us;
    }
    saw_pause = saw_pause || phase.state == "pause";
    saw_recompute = saw_recompute || phase.state == "restore";
  }
  EXPECT_EQ(decode_us, CostModel(tiny_config(10, 0)).decode_us(64));
  EXPECT_TRUE(saw_pause);
  EXPECT_TRUE(saw_recompute);
  ASSERT_FALSE(outcome.metrics.memory.empty());
  for (const auto& point : outcome.metrics.memory) {
    EXPECT_LE(point.resident_blocks, 10);
    EXPECT_GE(point.resident_blocks, 0);
    EXPECT_GE(point.swapped_blocks, 0);
  }
  const std::string json = to_json("lru", outcome.metrics);
  EXPECT_NE(json.find("\"phases\":["), std::string::npos);
  EXPECT_NE(json.find("\"memory\":["), std::string::npos);
}

}
}
