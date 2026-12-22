# CPU KV protocol for issue 23

Freeze before scoring. Run a single process, one PyTorch CPU intra-op
and inter-op thread, FP32 eager GPT2LMHeadModel in inference and eval
modes. Use torch 2.8.0, transformers 4.48.3, numpy 2.2.6, seed 2301
before construction, vocabulary 128, positions 64, width 64, two layers,
four heads, other GPT2Config defaults. Use locally initialized weights.
This tests real causal attention and KV movement without measuring
language quality or downloading a checkpoint.

A, B and C are token IDs 1 through 31 inclusive followed respectively
by 41, 42 and 43. Replay ABCABACBA. At zero-based request i append
token 50+i to the selected prefix and emit four greedy IDs with no
early stop. The trailing prompt token always runs. Cache only the
32-token fork point. Count a repeat miss as 32 recomputed tokens.
Report actual prompt tokens processed separately from three decode
inputs. No partial matching, sharing, batching or swap.

Start empty each pass. Compare none (zero slots), lru and lifecycle
(two slots each, 65536 bytes total retained K and V). Always admit a
miss, choosing between the two residents before insertion via native
Policy::choose. Last and next use are request indices, with kNever for
no future request and refs one for live, zero otherwise. Lifecycle
gets exact future knowledge. These indices carry no latency meaning.
Report retained tensor payload excluding metadata, active inference
state, weights, allocator overhead and transient clones.

Check every emitted ID and all four logit vectors against separate
full-context forwards with use_cache disabled at each step (absolute
and relative tolerance 1e-5). Abort on mismatch. Test divergent and
corrupt entries and cold recovery separately. Use one warmup pass per
arm then nine rounds rotating the above arm order left by round index.
Collect perf_counter_ns per request from lookup through generation,
including checks of retained state, policy and tensor copies. Exclude
oracle comparisons, model setup and serialization. Publish every
sample, pass sums, median and range, including losses. No outlier
removal or inference about production throughput. No simulator clocks,
trace results or GPU measurements enter this comparison.
