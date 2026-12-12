import { ExperimentControls, Methodology, StatCards } from "./Panels";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { MemoryChart } from "./Charts";
import { Timeline } from "./Timeline";
import { Comparison } from "./Comparison";
import { TransitionReplay } from "./TransitionReplay";
import { recordedTransition } from "./transition";
import {
  downloadDataset,
  numeric,
  policyDescriptions,
  policyNames,
  readDataset,
} from "./data";
import type { Dataset, Policy, Run } from "./types";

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
  const transition = useMemo(() => run && recordedTransition(run), [run]);
  const [exact, setExact] = useState<{ run: Run; time: number } | null>(() => {
    const time = Number(query.get("time_us") ?? NaN);
    return run?.memory.some((point) => point.time_us === time)
      ? { run, time }
      : null;
  });
  const exactTime = exact?.run === run ? exact?.time : undefined;
  const time = exactTime ?? cursor * (run?.makespan_us ?? 0);
  const inspectFrame = useCallback(
    (time: number) => {
      if (!run) return;
      setExact({ run, time });
      setCursor(run.makespan_us ? time / run.makespan_us : 0);
    },
    [run],
  );
  function scrub(fraction: number) {
    setExact(null);
    setCursor(fraction);
  }
  function choosePolicy(value: Policy) {
    if (value === actualPolicy) return;
    setExact(null);
    setPolicy(value);
  }
  useEffect(() => {
    const url = new URL(window.location.href);
    if (scenario && trace && actualPolicy) {
      url.searchParams.set("workload", scenario.id);
      url.searchParams.set("policy", actualPolicy);
      url.searchParams.set("seed", String(trace.seed));
      url.searchParams.set("cursor", (cursor * 100).toFixed(1));
      if (exactTime === undefined) url.searchParams.delete("time_us");
      else url.searchParams.set("time_us", String(exactTime));
      url.searchParams.set("view", view);
      window.history.replaceState(null, "", url);
    }
  }, [scenario, trace, actualPolicy, cursor, exactTime, view]);
  if (!scenario || !trace || !run)
    return (
      <div className="state-panel">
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
      <section className="workspace-heading" aria-labelledby="workspace-title">
        <div>
          <span className="eyebrow">KV-cache replay lab</span>
          <h1 id="workspace-title">Keep what runs next.</h1>
          <p>
            Explore how tool waits change which KV-cache blocks are worth
            keeping.
          </p>
        </div>
        <div className="evidence-label">
          <span>Modeled</span>
          <span>Recorded CPU simulation</span>
        </div>
      </section>
      <ExperimentControls
        scenario={scenario}
        scenarios={dataset.scenarios}
        trace={trace}
        policy={actualPolicy}
        onScenario={(value) => {
          setExact(null);
          setScenarioId(value);
        }}
        onPolicy={choosePolicy}
        onSeed={(value) => {
          setExact(null);
          setSeed(value);
        }}
      />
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
            <div className="memory-bay">
              <MemoryChart run={run} time={time} onCursor={scrub} />
              <div className="scrubber">
                <label htmlFor="time-cursor">Inspect modeled time</label>
                <output htmlFor="time-cursor" aria-live="off">
                  {numeric(time / 1e6, 2)} s
                </output>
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
                    scrub(Math.min(1000, Math.max(0, tenths)) / 1000);
                  }}
                  aria-valuetext={`${numeric(time / 1e6, 2)} seconds modeled`}
                  onChange={(event) => scrub(Number(event.target.value) / 100)}
                />
                <span className="sr-only" id="scrubber-keys">
                  Use arrow keys for one percent, Page Up or Down for ten
                  percent, and Home or End to jump to the start or end.
                </span>
              </div>
              {transition && (
                <TransitionReplay
                  transition={transition}
                  time={exactTime}
                  budget={run.budget_blocks}
                  onFrame={inspectFrame}
                />
              )}
            </div>
            <Timeline
              key={`${scenario.id}-${trace.seed}`}
              run={run}
              trace={trace}
              time={time}
              replayBranch={
                exactTime !== undefined ? transition?.phase.branch : undefined
              }
            />
          </div>
          <Comparison
            scenario={scenario}
            policy={actualPolicy}
            onPolicy={choosePolicy}
          />
        </Tabs.Content>
        <Tabs.Content value="method">
          <Methodology scenario={scenario} />
        </Tabs.Content>
      </Tabs.Root>
      <footer>
        <span>
          Forkcache{" "}
          <span className="muted">/ reproducible systems research</span>
        </span>
        <span>All costs modeled. No GPU performance claim.</span>
      </footer>
    </>
  );
}

export function App() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [loadError, setLoadError] = useState("");
  const [importError, setImportError] = useState("");
  const [source, setSource] = useState("");
  const [importing, setImporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState(() => {
    const preference = query.get("theme");
    if (preference !== null) return preference === "light" ? "light" : "dark";
    return window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  });
  const fileInput = useRef<HTMLInputElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const bundledRequest = useRef<AbortController>(null);
  useEffect(() => {
    const controller = new AbortController();
    bundledRequest.current = controller;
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
        if (controller.signal.aborted) return;
        setDataset(readDataset(value));
        setLoading(false);
      })
      .catch((problem: Error) => {
        if (problem.name !== "AbortError") {
          setLoadError(problem.message);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        "content",
        getComputedStyle(document.documentElement).backgroundColor,
      );
    const url = new URL(window.location.href);
    url.searchParams.set("theme", theme);
    window.history.replaceState(null, "", url);
  }, [theme]);
  async function importFile(file?: File) {
    if (!file) return;
    setImporting(true);
    setImportError("");
    try {
      if (file.size > 20 * 1024 ** 2)
        throw new Error("Result files must be smaller than 20 MiB.");
      const value: unknown = JSON.parse(await file.text());
      const imported = readDataset(value);
      bundledRequest.current?.abort();
      setDataset(imported);
      setSource(file.name);
      setLoadError("");
      setLoading(false);
    } catch (problem) {
      const reason =
        problem instanceof SyntaxError
          ? "Choose a valid JSON file exported from Forkcache."
          : problem instanceof Error
            ? problem.message
            : "Could not read result file.";
      setImportError(`${file.name}: ${reason}`);
    } finally {
      setImporting(false);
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
            <i />
            <i />
            <i />
          </span>
          Forkcache
        </a>
        <nav aria-label="Result actions">
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          >
            <span aria-hidden="true">{theme === "dark" ? "☼" : "☾"}</span>
            <span className="desktop-only">
              {theme === "dark" ? "Light" : "Dark"}
            </span>
          </button>
          <button
            ref={importButton}
            aria-disabled={importing || undefined}
            onClick={() => {
              if (!importing) fileInput.current?.click();
            }}
          >
            {importing ? "Reading JSON..." : "Import JSON"}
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
            tabIndex={-1}
            onChange={(event) => {
              void importFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </nav>
      </header>
      <main id="main" tabIndex={-1} aria-busy={loading || importing}>
        {importError && (
          <div className="error-banner" role="alert">
            <strong>Could not import results.</strong>
            <span>{importError}</span>
            <button
              onClick={() => {
                setImportError("");
                importButton.current?.focus();
              }}
            >
              Dismiss
            </button>
          </div>
        )}
        {loadError && (
          <div className="error-banner" role="alert">
            <strong>Could not load results.</strong>
            <span>{loadError}</span>
            <button onClick={() => window.location.reload()}>Retry</button>
          </div>
        )}
        <div className={source ? "import-status" : "sr-only"} role="status">
          {source && `Imported ${source}`}
        </div>
        {loading && !dataset ? (
          <div
            className="state-panel"
            role="status"
            aria-label="Loading results"
          >
            <div className="loading-line" aria-hidden="true" />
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
              disabled={importing}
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
