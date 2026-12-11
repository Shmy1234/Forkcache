#include "forkcache/metrics.hpp"

#include <iomanip>
#include <sstream>

namespace forkcache {
namespace {

void write_timeline(std::ostringstream& out, const RunMetrics& metrics) {
  out << ",\"phases\":[";
  bool first = true;
  for (const auto& phase : metrics.phases) {
    out << (first ? "" : ",") << "{\"branch\":" << phase.branch
        << ",\"start_us\":" << phase.start_us << ",\"end_us\":" << phase.end_us
        << ",\"state\":\"" << phase.state << "\"}";
    first = false;
  }
  out << "],\"memory\":[";
  first = true;
  for (const auto& point : metrics.memory) {
    out << (first ? "" : ",") << "{\"time_us\":" << point.time_us
        << ",\"resident_blocks\":" << point.resident_blocks
        << ",\"swapped_blocks\":" << point.swapped_blocks
        << ",\"dropped_blocks\":" << point.dropped_blocks << "}";
    first = false;
  }
  out << "]";
}

}

double RunMetrics::modeled_goodput_tokens_per_s() const {
  if (makespan_us <= 0) {
    return 0.0;
  }
  return static_cast<double>(decoded_tokens) * 1e6 / static_cast<double>(makespan_us);
}

std::string to_json(std::string_view policy, const RunMetrics& metrics) {
  std::ostringstream out;
  out << std::fixed << std::setprecision(6);
  out << "{\"policy\":\"" << policy << "\","
      << "\"evidence\":\"modeled: costs come from the cost model, not hardware measurement\","
      << "\"budget_blocks\":" << metrics.budget_blocks << ","
      << "\"block_bytes\":" << metrics.block_bytes << ","
      << "\"makespan_us\":" << metrics.makespan_us << ","
      << "\"decoded_tokens\":" << metrics.decoded_tokens << ","
      << "\"modeled_goodput_tokens_per_s\":" << metrics.modeled_goodput_tokens_per_s() << ","
      << "\"prefill_tokens\":" << metrics.prefill_tokens << ","
      << "\"recomputed_tokens\":" << metrics.recomputed_tokens << ","
      << "\"prefix_hit_tokens\":" << metrics.prefix_hit_tokens << ","
      << "\"swap_out_bytes\":" << metrics.swap_out_bytes << ","
      << "\"swap_in_bytes\":" << metrics.swap_in_bytes << ","
      << "\"swap_bytes_total\":" << metrics.swap_out_bytes + metrics.swap_in_bytes << ","
      << "\"evictions\":" << metrics.evictions << ","
      << "\"drops\":" << metrics.drops << ","
      << "\"swaps\":" << metrics.swaps << ","
      << "\"peak_resident_blocks\":" << metrics.peak_resident_blocks << ","
      << "\"peak_memory_bytes\":" << metrics.peak_resident_blocks * metrics.block_bytes << ","
      << "\"resumes\":" << metrics.resumes << ","
      << "\"stalled_resumes\":" << metrics.stalled_resumes << ","
      << "\"resume_stall_us\":" << metrics.resume_stall_us;
  write_timeline(out, metrics);
  out << "}";
  return out.str();
}

}
