import ctypes
import hashlib
from dataclasses import dataclass
from pathlib import Path

import torch
from transformers import GPT2Config, GPT2LMHeadModel

ORDER = "ABCABACBA"
SLOTS = 2
STEPS = 4
State = tuple[tuple[torch.Tensor, ...], ...]


def build_model() -> GPT2LMHeadModel:
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(2301)
    config = GPT2Config(
        vocab_size=128, n_positions=64, n_embd=64, n_layer=2, n_head=4, attn_implementation="eager"
    )
    return GPT2LMHeadModel(config).eval()


def prefix(branch: str) -> tuple[int, ...]:
    return (*range(1, 32), 41 + "ABC".index(branch))


def digest(tokens: tuple[int, ...], state: State) -> bytes:
    result = hashlib.sha256(bytes(tokens))
    for layer in state:
        for tensor in layer:
            result.update(str((tensor.shape, tensor.dtype)).encode())
            result.update(tensor.numpy().tobytes())
    return result.digest()


def clone(state: State) -> State:
    return tuple(tuple(tensor.clone() for tensor in layer) for layer in state)


@dataclass
class Entry:
    state: State
    checksum: bytes
    last: int


class Cache:
    def __init__(self, arm: str):
        if arm not in ("lru", "lifecycle", "none"):
            raise ValueError(arm)
        self.arm = arm
        self.entries: dict[tuple[int, ...], Entry] = {}
        library = ctypes.CDLL(str(Path("artifacts/kv_policy.dll").resolve()))
        self.choose = library.victim
        self.choose.argtypes = [ctypes.c_char_p, ctypes.c_int, ctypes.POINTER(ctypes.c_int)]
        self.choose.restype = ctypes.c_int

    def fetch(self, tokens: tuple[int, ...], now: int) -> State | None:
        entry = self.entries.get(tokens)
        if entry is None:
            return None
        if digest(tokens, entry.state) != entry.checksum:
            del self.entries[tokens]
            return None
        entry.last = now
        return clone(entry.state)

    def evict(self, now: int) -> str:
        rows = []
        for tokens, entry in self.entries.items():
            branch = "ABC"[tokens[-1] - 41]
            rows.extend((tokens[-1], entry.last, ORDER.find(branch, now + 1)))
        index = self.choose(self.arm.encode(), now, (ctypes.c_int * len(rows))(*rows))
        if index not in range(SLOTS):
            raise RuntimeError("Invalid policy decision")
        victim = list(self.entries)[index]
        del self.entries[victim]
        return "ABC"[victim[-1] - 41]

    def admit(self, tokens: tuple[int, ...], state: State, now: int) -> str:
        if self.arm == "none":
            return ""
        victim = self.evict(now) if len(self.entries) == SLOTS else ""
        self.entries[tokens] = Entry(clone(state), digest(tokens, state), now)
        return victim

    def payload(self) -> int:
        return sum(
            tensor.nbytes
            for entry in self.entries.values()
            for layer in entry.state
            for tensor in layer
        )


def generate(model: GPT2LMHeadModel, cache: Cache, index: int) -> tuple[torch.Tensor, dict]:
    tokens = prefix(ORDER[index])
    state = cache.fetch(tokens, index)
    reuse = len(tokens) if state else 0
    victim = ""
    if state is None:
        state = model(torch.tensor([tokens]), use_cache=True).past_key_values
        victim = cache.admit(tokens, state, index)
    current = torch.tensor([[50 + index]])
    scores = []
    for _ in range(STEPS):
        output = model(current, past_key_values=state, use_cache=True)
        scores.append(output.logits[0, -1])
        state = output.past_key_values
        current = output.logits.argmax(-1)
    return torch.stack(scores), {
        "reuse": reuse,
        "prefill": len(tokens) + 1 - reuse,
        "recompute": len(tokens) - reuse if ORDER[index] in ORDER[:index] else 0,
        "victim": victim,
        "bytes": cache.payload(),
    }


def oracle(model: GPT2LMHeadModel, index: int, branch: str | None = None) -> torch.Tensor:
    context = [*prefix(branch or ORDER[index]), 50 + index]
    scores = []
    for _ in range(STEPS):
        logits = model(torch.tensor([context]), use_cache=False).logits[0, -1]
        scores.append(logits)
        context.append(int(logits.argmax()))
    return torch.stack(scores)


def check(actual: torch.Tensor, expected: torch.Tensor) -> None:
    torch.testing.assert_close(actual.argmax(-1), expected.argmax(-1), atol=0, rtol=0)
    torch.testing.assert_close(actual, expected, atol=1e-5, rtol=1e-5)
