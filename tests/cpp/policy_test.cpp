#include "forkcache/policy.hpp"

#include <gtest/gtest.h>

#include <vector>

namespace forkcache {
namespace {

constexpr TimeUs kNow = 1000;

EvictionContext context(bool host_has_room, TimeUs swap_us = 10, TimeUs recompute_us = 100) {
  return {kNow, swap_us, recompute_us, host_has_room};
}

std::unique_ptr<Policy> policy(std::string_view name) {
  auto made = make_policy(name);
  EXPECT_TRUE(made.has_value());
  return std::move(made.value());
}

TEST(PolicyFactoryTest, KnowsTheFourPoliciesAndRejectsOthers) {
  for (const char* name : {"lru", "prefix", "heuristic", "lifecycle"}) {
    EXPECT_EQ(policy(name)->name(), name);
  }
  EXPECT_FALSE(make_policy("random").has_value());
}

TEST(LruPolicyTest, EvictsLeastRecentlyUsedAndDrops) {
  const std::vector<Candidate> candidates = {{{0, 0}, 1, 50, kNever}, {{0, 1}, 1, 10, 0}, {{0, 2}, 1, 30, 0}};
  const Eviction eviction = policy("lru")->choose(candidates, context(true));
  EXPECT_EQ(eviction.index, 1U);
  EXPECT_EQ(eviction.action, EvictAction::kDrop);
}

TEST(PrefixPolicyTest, EvictsLowestReferenceCountFirst) {
  const std::vector<Candidate> candidates = {{{0, 0}, 3, 1, 0}, {{0, 1}, 1, 90, 0}, {{0, 2}, 0, 95, kNever}};
  const Eviction eviction = policy("prefix")->choose(candidates, context(true));
  EXPECT_EQ(eviction.index, 2U);
  EXPECT_EQ(eviction.action, EvictAction::kDrop);
}

TEST(HeuristicPolicyTest, SwapsOnlyWhenCheaperAndHostHasRoom) {
  const std::vector<Candidate> candidates = {{{0, 0}, 1, 5, 0}, {{0, 1}, 1, 9, 0}};
  EXPECT_EQ(policy("heuristic")->choose(candidates, context(true)).action, EvictAction::kSwap);
  EXPECT_EQ(policy("heuristic")->choose(candidates, context(false)).action, EvictAction::kDrop);
  EXPECT_EQ(policy("heuristic")->choose(candidates, context(true, 200, 100)).action,
            EvictAction::kDrop);
  EXPECT_EQ(policy("heuristic")->choose(candidates, context(true)).index, 0U);
}

TEST(LifecyclePolicyTest, PrefersBlocksNobodyWillUseAndDropsThem) {
  const std::vector<Candidate> candidates = {
      {{0, 0}, 1, 1, kNow + 500}, {{0, 1}, 0, 999, kNever}, {{0, 2}, 1, 2, kNow + 9000}};
  const Eviction eviction = policy("lifecycle")->choose(candidates, context(true));
  EXPECT_EQ(eviction.index, 1U);
  EXPECT_EQ(eviction.action, EvictAction::kDrop);
}

TEST(LifecyclePolicyTest, PrefersTheLongestExpectedPauseAndSwapsIt) {
  const std::vector<Candidate> candidates = {
      {{0, 0}, 1, 1, kNow + 500}, {{0, 1}, 1, 999, kNow + 9000}, {{0, 2}, 1, 2, kNow}};
  const Eviction eviction = policy("lifecycle")->choose(candidates, context(true));
  EXPECT_EQ(eviction.index, 1U);
  EXPECT_EQ(eviction.action, EvictAction::kSwap);
  EXPECT_EQ(policy("lifecycle")->choose(candidates, context(false)).action, EvictAction::kDrop);
}

TEST(LifecyclePolicyTest, TreatsOverdueResumesAsImmediateAndBreaksTiesByRefsThenAge) {
  const std::vector<Candidate> candidates = {
      {{0, 0}, 2, 5, kNow - 300}, {{0, 1}, 1, 9, kNow}, {{0, 2}, 1, 4, kNow}};
  EXPECT_EQ(policy("lifecycle")->choose(candidates, context(true)).index, 2U);
}


TEST(BurstTest, RanksOnlyTheRequestedVictims) {
  std::vector<Candidate> candidates = {
      {{0, 0}, 1, 30, 0}, {{0, 1}, 1, 10, 0}, {{0, 2}, 1, 20, 0}};
  policy("lru")->rank(candidates, 2, kNow);
  EXPECT_EQ(candidates[0].last_use, 10);
  EXPECT_EQ(candidates[1].last_use, 20);
}

TEST(BurstTest, PreservesVictimOrderAcrossHostExhaustion) {
  const std::vector<Candidate> input = {
      {{1, 1}, 1, 1, 2000}, {{0, 0}, 1, 1, 2000}, {{2, 0}, 0, 3, kNever}};
  for (const char* name : {"lru", "prefix", "heuristic", "lifecycle"}) {
    auto strategy = policy(name);
    auto ordered = input;
    auto remaining = input;
    strategy->rank(ordered, ordered.size(), kNow);
    for (const auto& victim : ordered) {
      auto state = context(remaining.size() == input.size());
      auto expected = strategy->choose(remaining, state);
      EXPECT_EQ(victim.key, remaining[expected.index].key);
      EXPECT_EQ(strategy->choose({&victim, 1}, state).action, expected.action);
      remaining.erase(remaining.begin() + static_cast<std::ptrdiff_t>(expected.index));
    }
  }
}

}
}
