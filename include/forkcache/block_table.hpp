#pragma once

#include <array>
#include <cstdint>
#include <map>

#include "forkcache/types.hpp"

namespace forkcache {

struct Block {
  BlockState state;
  std::int32_t refs;
  TimeUs last_use;
  bool materialized;
};

class BlockTable {
 public:
  void add(BlockKey key, BlockState state, bool materialized);
  bool contains(BlockKey key) const;
  const Block& at(BlockKey key) const;
  void set_state(BlockKey key, BlockState state);
  void mark_materialized(BlockKey key);
  void retain(BlockKey key);
  void release(BlockKey key);
  void touch(BlockKey key, TimeUs time);

  std::int64_t count(BlockState state) const;
  std::int64_t total() const;
  bool consistent() const;
  const std::map<BlockKey, Block>& blocks() const { return blocks_; }

 private:
  static std::size_t slot(BlockState state) { return static_cast<std::size_t>(state); }

  std::map<BlockKey, Block> blocks_;
  std::array<std::int64_t, 3> counts_{};
};

}  // namespace forkcache
