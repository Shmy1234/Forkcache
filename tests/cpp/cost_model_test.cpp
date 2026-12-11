#include "forkcache/cost_model.hpp"

#include <gtest/gtest.h>

#include <string>

namespace forkcache {
namespace {

const std::string kConfigText =
    "layers=32\nkv_heads=8\nhead_dim=128\ndtype_bytes=2\nblock_tokens=16\n"
    "params_billion=8\ngpu_tflops=312\ngpu_mfu=0.5\ngpu_hbm_gbps=2000\npcie_gbps=25\n"
    "kv_budget_mib=1024\nhost_swap_mib=256\n";

TEST(CostConfigTest, ParsesAllKeys) {
  auto parsed = parse_cost_config(kConfigText);
  ASSERT_TRUE(parsed.has_value());
  EXPECT_EQ(parsed.value().layers, 32);
  EXPECT_EQ(parsed.value().kv_budget_bytes, 1024LL * 1024 * 1024);
  EXPECT_EQ(parsed.value().host_swap_bytes, 256LL * 1024 * 1024);
  EXPECT_DOUBLE_EQ(parsed.value().gpu_mfu, 0.5);
}

TEST(CostConfigTest, RejectsMissingUnknownAndMalformedInput) {
  EXPECT_FALSE(parse_cost_config("layers=32\n").has_value());
  EXPECT_FALSE(parse_cost_config(kConfigText + "extra=1\n").has_value());
  EXPECT_FALSE(parse_cost_config("layers 32\n").has_value());
  EXPECT_FALSE(parse_cost_config("layers=abc\n").has_value());
}

TEST(CostConfigTest, RejectsNonFiniteFractionalDimensionsAndTrailingGarbage) {
  for (const char* value : {"nan", "inf", "0.5", "16junk", "2147483648"}) {
    std::string text = kConfigText;
    text.replace(text.find("block_tokens=16"), std::string("block_tokens=16").size(),
                 std::string("block_tokens=") + value);
    EXPECT_FALSE(parse_cost_config(text)) << value;
  }
  EXPECT_FALSE(parse_cost_config(kConfigText + "layers=32\n"));
}

TEST(CostModelTest, KvBytesFollowModelShape) {
  CostModel model(parse_cost_config(kConfigText).value());
  EXPECT_EQ(model.kv_bytes_per_token(), 2 * 32 * 8 * 128 * 2);
  EXPECT_EQ(model.block_bytes(), 16 * model.kv_bytes_per_token());
  EXPECT_EQ(model.budget_blocks(), 1024LL * 1024 * 1024 / model.block_bytes());
  EXPECT_EQ(model.host_blocks(), 256LL * 1024 * 1024 / model.block_bytes());
}

TEST(CostModelTest, TimesScaleLinearlyAndSwapIsCheaperThanRecompute) {
  CostModel model(parse_cost_config(kConfigText).value());
  EXPECT_EQ(model.prefill_us(0), 0);
  EXPECT_NEAR(static_cast<double>(model.prefill_us(1000)), 102564.0, 2.0);
  EXPECT_EQ(model.decode_us(10), 80000);
  EXPECT_EQ(model.swap_us(25000), 1);
  const auto block_tokens = model.block_tokens();
  EXPECT_LT(model.swap_us(2 * model.block_bytes()), model.prefill_us(block_tokens));
}

}
}
