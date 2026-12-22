import unittest

import torch
from inference import Cache, build_model, check, generate, oracle, prefix


class RetentionTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model = build_model()

    def setUp(self):
        self.cache = Cache("lifecycle")

    @torch.inference_mode()
    def test_eviction_changes_real_prefill(self):
        for arm, victim, reused in (("lru", "A", 0), ("lifecycle", "B", 32)):
            cache = Cache(arm)
            for index in range(3):
                _, stats = generate(self.model, cache, index)
            if stats["victim"] != victim or prefix(victim) in cache.entries:
                self.fail("Wrong retained branch")
            torch.testing.assert_close(stats["bytes"], 65536)
            logits, stats = generate(self.model, cache, 3)
            torch.testing.assert_close(stats["reuse"], reused)
            check(logits, oracle(self.model, 3))

    @torch.inference_mode()
    def test_observed_forward_lengths(self):
        lengths = []

        def record(_model, inputs):
            lengths.append(inputs[0].shape[-1])

        with self.model.register_forward_pre_hook(record):
            for arm in ("none", "lru"):
                cache = Cache(arm)
                for expected in (33, 33 if arm == "none" else 1):
                    lengths.clear()
                    _, stats = generate(self.model, cache, 0)
                    torch.testing.assert_close(sum(lengths) - 3, expected)
                    torch.testing.assert_close(stats["prefill"], expected)

    @torch.inference_mode()
    def test_invalid_state_falls_back_and_recovers(self):
        for fault in ("divergent", "nan", "truncated", "finite"):
            generate(self.model, self.cache, 0)
            entry = self.cache.entries[prefix("A")]
            if fault == "divergent":
                self.cache.entries[prefix("B")] = entry
                index = 1
            else:
                index = 3
                if fault == "truncated":
                    entry.state = entry.state[:1]
                else:
                    entry.state[0][0].fill_(float("nan") if fault == "nan" else 0)
            logits, stats = generate(self.model, self.cache, index)
            torch.testing.assert_close(stats["reuse"], 0)
            check(logits, oracle(self.model, index))
            logits, stats = generate(self.model, self.cache, index)
            torch.testing.assert_close(stats["reuse"], 32)
            check(logits, oracle(self.model, index))
            self.cache.entries.clear()

    @torch.inference_mode()
    def test_oracle_detects_wrong_prefix_even_with_same_suffix(self):
        expected = oracle(self.model, 0)
        wrong = oracle(self.model, 0, "B")
        try:
            check(wrong, expected)
        except AssertionError:
            return
        self.fail("Oracle accepted the divergent branch")


if __name__ == "__main__":
    unittest.main()
