#include "forkcache/block_table.hpp"

namespace forkcache {

void BlockTable::add(BlockKey key, BlockState state, bool materialized) {
  blocks_.emplace(key, Block{state, 0, 0, materialized});
  ++counts_[slot(state)];
}

bool BlockTable::contains(BlockKey key) const { return blocks_.count(key) > 0; }

const Block& BlockTable::at(BlockKey key) const { return blocks_.at(key); }

void BlockTable::set_state(BlockKey key, BlockState state) {
  Block& block = blocks_.at(key);
  --counts_[slot(block.state)];
  block.state = state;
  ++counts_[slot(state)];
}

void BlockTable::mark_materialized(BlockKey key) { blocks_.at(key).materialized = true; }

void BlockTable::retain(BlockKey key) { ++blocks_.at(key).refs; }

void BlockTable::release(BlockKey key) { --blocks_.at(key).refs; }

void BlockTable::touch(BlockKey key, TimeUs time) { blocks_.at(key).last_use = time; }

std::int64_t BlockTable::count(BlockState state) const { return counts_[slot(state)]; }

std::int64_t BlockTable::total() const { return static_cast<std::int64_t>(blocks_.size()); }

bool BlockTable::consistent() const {
  std::array<std::int64_t, 3> recount{};
  for (const auto& entry : blocks_) {
    ++recount[slot(entry.second.state)];
  }
  return recount == counts_ && counts_[0] + counts_[1] + counts_[2] == total();
}

}  // namespace forkcache
