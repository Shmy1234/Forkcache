#include "forkcache/block_table.hpp"

#include <gtest/gtest.h>

namespace forkcache {
namespace {

TEST(BlockTableTest, EveryBlockIsInExactlyOneState) {
  BlockTable table;
  for (std::int32_t index = 0; index < 10; ++index) {
    table.add({0, index}, BlockState::kResident, true);
  }
  table.set_state({0, 1}, BlockState::kSwapped);
  table.set_state({0, 2}, BlockState::kDropped);
  table.set_state({0, 3}, BlockState::kDropped);
  table.set_state({0, 3}, BlockState::kResident);
  EXPECT_EQ(table.count(BlockState::kResident), 8);
  EXPECT_EQ(table.count(BlockState::kSwapped), 1);
  EXPECT_EQ(table.count(BlockState::kDropped), 1);
  EXPECT_EQ(table.total(), 10);
  EXPECT_TRUE(table.consistent());
}

TEST(BlockTableTest, TracksReferencesUseAndMaterialization) {
  BlockTable table;
  table.add({2, 5}, BlockState::kDropped, false);
  table.retain({2, 5});
  table.retain({2, 5});
  table.release({2, 5});
  table.touch({2, 5}, 99);
  table.mark_materialized({2, 5});
  const Block& block = table.at({2, 5});
  EXPECT_EQ(block.refs, 1);
  EXPECT_EQ(block.last_use, 99);
  EXPECT_TRUE(block.materialized);
  EXPECT_TRUE(table.contains({2, 5}));
  EXPECT_FALSE(table.contains({2, 6}));
}

}  // namespace
}  // namespace forkcache
