import { parseDataset } from "../tools/data-contract.mjs";
import type { Dataset, Policy } from "./types";

export function readDataset(value: unknown): Dataset {
  return parseDataset(value) as Dataset;
}

export const policyNames: Record<Policy, string> = {
  lru: "LRU",
  prefix: "Prefix cache",
  heuristic: "Cost heuristic",
  lifecycle: "Lifecycle-aware",
};

export const policyDescriptions: Record<Policy, string> = {
  lru: "Drop the least recently used unpinned blocks.",
  prefix: "Retain shared prefixes; drop blocks with fewer references first.",
  heuristic:
    "Swap instead of dropping when a round trip costs less than recomputation.",
  lifecycle:
    "Evict blocks with the longest expected wait; preserve near-term branch reuse.",
};

export const numeric = (value: number, digits = 1) =>
  value.toLocaleString("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });

export function downloadDataset(data: Dataset) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "forkcache-results.json";
  anchor.click();
  URL.revokeObjectURL(url);
}
