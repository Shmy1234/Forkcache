import { ExperimentControls, Methodology, StatCards } from "./Panels";
import { useEffect, useRef, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { MemoryChart, Timeline } from "./Charts";
import { Comparison } from "./Comparison";
import {
  downloadDataset,
  numeric,
  policyDescriptions,
  policyNames,
  readDataset,
} from "./data";
import type { Dataset, Policy } from "./types";

const query = new URLSearchParams(window.location.search);
const initialPolicy = query.get("policy") as Policy;
const cursorKeySteps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
  PageDown: -10,
  PageUp: 10,
};

function Workspace({ dataset }: { dataset: Dataset }) {
  const [scenarioId, setScenarioId] = useState(
    query.get("workload") ?? "pressure",
  );
  const [policy, setPolicy] = useState<Policy>(
    Object.hasOwn(policyNames, initialPolicy) ? initialPolicy : "lifecycle",
  );
  const [seed, setSeed] = useState(Number(query.get("seed") ?? 1234));
  const [cursor, setCursor] = useState(() => {
    const percent = Number(query.get("cursor") ?? 55);
    return Number.isFinite(percent)
      ? Math.min(100, Math.max(0, percent)) / 100
      : 0.55;
  });
  const [view, setView] = useState(
    query.get("view") === "method" ? "method" : "explore",
  );
  const scenario =
    dataset.scenarios.find((item) => item.id === scenarioId) ??
    dataset.scenarios[0];
  const trace =
    scenario?.traces.find((item) => item.seed === seed) ?? scenario?.traces[0];
  const actualPolicy = trace?.results[policy]
    ? policy
    : (Object.keys(trace?.results ?? {})[0] as Policy);
  const run = trace?.results[actualPolicy];
  useEffect(() => {
    const url = new URL(window.location.href);
    if (scenario && trace && actualPolicy) {
      url.searchParams.set("workload", scenario.id);
      url.searchParams.set("policy", actualPolicy);
      url.searchParams.set("seed", String(trace.seed));
      url.searchParams.set("cursor", (cursor * 100).toFixed(1));
      url.searchParams.set("view", view);
      window.history.replaceState(null, "", url);
    }
  }, [scenario, trace, actualPolicy, cursor, view]);
  if (!scenario || !trace || !run)
    return (
      <div className="state-panel">
        <span className="state-icon">∅</span>
        <h1>No experiment runs yet.</h1>
        <p>
          Generate simulator outputs with <code>npm run demo:data</code>, then
          reload. You can also import a Forkcache dataset above.
        </p>
        <button onClick={() => window.location.reload()}>Reload results</button>
      </div>
    );
  return (
    <>
      <ExperimentControls
        scenario={scenario}
        scenarios={dataset.scenarios}
        trace={trace}
        policy={actualPolicy}
        onScenario={setScenarioId}
        onPolicy={setPolicy}
        onSeed={setSeed}
      />
      <div className="workspace-heading">
        <div>
          <span className="eyebrow">
            BRANCH-AWARE INFERENCE / EXPERIMENT LAB
          </span>
          <h1>Keep what runs next.</h1>
          <p>
            Explore how tool waits change which KV-cache blocks are worth
            keeping.
          </p>
        </div>
        <span className="evidence-pill">MODELED / CPU SIMULATION</span>
      </div>
      <div className="run-heading">
        <h2>
          {policyNames[actualPolicy]}
          <span> / seed {trace.seed}</span>
        </h2>
        <p>{policyDescriptions[actualPolicy]}</p>
      </div>
      <StatCards run={run} />
      <Tabs.Root value={view} onValueChange={setView}>
        <div className="view-toolbar">
          <Tabs.List className="view-tabs" aria-label="Result views">
            <Tabs.Trigger value="explore">Explore trace</Tabs.Trigger>
            <Tabs.Trigger value="method">Model & evidence</Tabs.Trigger>
          </Tabs.List>
          <span className="muted run-context">
            {trace.branches.length} branches · {numeric(run.makespan_us / 1e6)}{" "}
            s modeled
          </span>
        </div>
        <Tabs.Content value="explore">
          <div className="trace-panels">
            <div>
              <MemoryChart run={run} cursor={cursor} onCursor={setCursor} />
              <div className="scrubber">
                <label htmlFor="time-cursor">Inspect modeled time</label>
                <input
                  id="time-cursor"
                  type="range"
                  min="0"
                  max="100"
                  step="0.1"
                  value={cursor * 100}
                  aria-describedby="scrubber-keys"
                  onKeyDown={(event) => {
                    if (!Object.hasOwn(cursorKeySteps, event.key)) return;
                    event.preventDefault();
                    const tenths =
                      Math.round(cursor * 1000) +
                      cursorKeySteps[event.key] * 10;
                    setCursor(Math.min(1000, Math.max(0, tenths)) / 1000);
                  }}
                  aria-valuetext={`${numeric((cursor * run.makespan_us) / 1e6, 2)} seconds modeled`}
                  onChange={(event) =>
                    setCursor(Number(event.target.value) / 100)
                  }
                />
                <span className="sr-only" id="scrubber-keys">
                  Use arrow keys for one percent, Page Up or Down for ten
                  percent, and Home or End to jump to the start or end.
                </span>
                <output htmlFor="time-cursor">
                  {numeric((cursor * run.makespan_us) / 1e6, 2)} s
                </output>
              </div>
            </div>
            <Timeline
              key={`${scenario.id}-${trace.seed}`}
              run={run}
              trace={trace}
              cursor={cursor}
            />
          </div>
          <Comparison
            scenario={scenario}
            policy={actualPolicy}
            onPolicy={setPolicy}
          />
        </Tabs.Content>
        <Tabs.Content value="method">
          <Methodology scenario={scenario} />
        </Tabs.Content>
      </Tabs.Root>
      <footer>
        <span>
          FORKCACHE{" "}
          <span className="muted">/ reproducible systems research</span>
        </span>
        <span>All costs modeled. No GPU performance claim.</span>
      </footer>
    </>
  );
}

export function App() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState(
    query.get("theme") === "light" ? "light" : "dark",
  );
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}demo/dataset.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok)
          throw new Error(
            "Bundled results could not be loaded. Run npm run demo:data.",
          );
        return response.json();
      })
      .then((value: unknown) => {
        setDataset(readDataset(value));
        setLoading(false);
      })
      .catch((problem: Error) => {
        if (problem.name !== "AbortError") {
          setError(problem.message);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const url = new URL(window.location.href);
    url.searchParams.set("theme", theme);
    window.history.replaceState(null, "", url);
  }, [theme]);
  async function importFile(file?: File) {
    if (!file) return;
    setLoading(true);
    setError("");
    try {
      if (file.size > 20 * 1024 ** 2)
        throw new Error("Result files must be smaller than 20 MiB.");
      setDataset(readDataset(JSON.parse(await file.text())));
    } catch (problem) {
      setError(
        problem instanceof Error
          ? problem.message
          : "Could not read result file.",
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to results
      </a>
      <header className="app-header">
        <a className="brand" href={import.meta.env.BASE_URL}>
          <span className="brand-mark" aria-hidden="true">
            ⋔
          </span>
          forkcache<span className="version">v1 / lab</span>
        </a>
        <nav aria-label="Result actions">
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          >
            {theme === "dark" ? "☼" : "☾"}
            <span className="desktop-only">
              {" "}
              {theme === "dark" ? "Light" : "Dark"}
            </span>
          </button>
          <button
            disabled={loading && dataset !== null}
            onClick={() => fileInput.current?.click()}
          >
            {loading && dataset ? "Reading JSON..." : "Import JSON"}
          </button>
          <button
            className="primary-button"
            disabled={!dataset}
            onClick={() => dataset && downloadDataset(dataset)}
          >
            Export results <span aria-hidden="true">↓</span>
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            aria-label="Import result file"
            className="sr-only"
            onChange={(event) => {
              void importFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </nav>
      </header>
      <main id="main" aria-busy={loading}>
        {error && (
          <div className="error-banner" role="alert">
            <strong>Could not load results.</strong>
            <span>{error}</span>
            <button
              onClick={() => {
                setError("");
                if (!dataset) window.location.reload();
              }}
            >
              {dataset ? "Dismiss" : "Retry"}
            </button>
          </div>
        )}
        {loading && !dataset ? (
          <div className="state-panel" role="status">
            <div className="loading-line" />
            <span className="eyebrow">LOADING EXPERIMENT</span>
            <h1>Reading simulator outputs…</h1>
            <p>
              Loading seeded traces, memory samples, and paired comparisons.
            </p>
          </div>
        ) : dataset ? (
          <Workspace dataset={dataset} />
        ) : (
          <div className="state-panel">
            <h1>The lab needs a result file.</h1>
            <p>
              Run <code>npm run demo:data</code> and retry, or import an
              exported Forkcache dataset.
            </p>
            <button
              className="primary-button"
              onClick={() => fileInput.current?.click()}
            >
              Import results
            </button>
          </div>
        )}
      </main>
    </>
  );
}
