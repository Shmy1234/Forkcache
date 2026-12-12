#include <fstream>
#include <iostream>
#include <iterator>
#include <string>

#include "forkcache/cost_model.hpp"
#include "forkcache/metrics.hpp"
#include "forkcache/policy.hpp"
#include "forkcache/simulator.hpp"
#include "forkcache/trace.hpp"

namespace {

struct Arguments {
  std::string config;
  std::string trace;
  std::string policy;
};

forkcache::Expected<std::string> read_file(const std::string& path) {
  std::ifstream input(path, std::ios::binary);
  if (!input) {
    return forkcache::Error{"cannot read " + path};
  }
  return std::string(std::istreambuf_iterator<char>(input), std::istreambuf_iterator<char>());
}

forkcache::Expected<Arguments> parse_arguments(int argc, char** argv) {
  Arguments arguments;
  for (int index = 1; index + 1 < argc; index += 2) {
    const std::string flag = argv[index];
    const std::string value = argv[index + 1];
    if (flag == "--config") {
      arguments.config = value;
    } else if (flag == "--trace") {
      arguments.trace = value;
    } else if (flag == "--policy") {
      arguments.policy = value;
    } else {
      return forkcache::Error{"unknown flag " + flag};
    }
  }
  if (arguments.config.empty() || arguments.trace.empty() || arguments.policy.empty()) {
    return forkcache::Error{"usage: forkcache_sim --config FILE --trace FILE --policy NAME"};
  }
  return arguments;
}

int fail(const std::string& message) {
  std::cerr << "error: " << message << "\n";
  return 1;
}

}

int main(int argc, char** argv) {
  for (int index = 1; index < argc; ++index) {
    const std::string arg = argv[index];
    if (arg == "--help" || arg == "-h") {
      std::cout << "usage: forkcache_sim --config FILE --trace FILE --policy NAME\n";
      return 0;
    }
  }
  const auto arguments = parse_arguments(argc, argv);
  if (!arguments) {
    return fail(arguments.error().message);
  }
  const auto config_text = read_file(arguments.value().config);
  const auto trace_text = read_file(arguments.value().trace);
  if (!config_text || !trace_text) {
    return fail(config_text ? trace_text.error().message : config_text.error().message);
  }
  const auto config = forkcache::parse_cost_config(config_text.value());
  const auto trace = forkcache::parse_trace(trace_text.value());
  const auto policy = forkcache::make_policy(arguments.value().policy);
  if (!config || !trace || !policy) {
    return fail(!config ? config.error().message
                        : (!trace ? trace.error().message : policy.error().message));
  }
  const forkcache::CostModel cost(config.value());
  const auto metrics = forkcache::simulate(cost, *policy.value(), trace.value());
  if (!metrics) {
    return fail(metrics.error().message);
  }
  std::cout << forkcache::to_json(policy.value()->name(), metrics.value()) << "\n";
  return 0;
}
