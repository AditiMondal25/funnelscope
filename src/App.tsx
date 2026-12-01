import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  Check,
  Code2,
  Copy,
  Download,
  FileText,
  FlaskConical,
  Moon,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  Upload,
} from "lucide-react";
import defaultFunnelData from "./data/funnelData.json";
import {
  QUEUED_EXPERIMENTS,
  STEP_JOURNEY_CONTEXT,
  type ExperimentProposal,
} from "./data/experiments";
import {
  executeSqlQuery,
  extractUniqueEventsForColumn,
  inspectCsvPreview,
  loadCsvIntoDb,
  type CsvColumnMapping,
  type CsvPreview,
  type LoadedDatasetSummary,
  type SqlQueryOutput,
} from "./lib/sqlEngine";

interface FunnelStepView {
  key: string;
  label: string;
  users: number;
  shareOfVisitorsPct: number;
  stepConversionPct: number;
  stepDropoffPct: number;
  isBiggestDrop: boolean;
}

type ViewMode = "bars" | "table";
type SqlPresetId = "funnel" | "channel" | "device" | "velocity";

const STEP_LABELS: Record<string, string> = {
  visit: "Visit",
  sign_up: "Sign up",
  activate: "Activate",
  purchase: "Purchase",
};

const SQL_PRESETS: Record<SqlPresetId, { label: string; query: string }> = {
  funnel: {
    label: "30-Day Funnel CTE",
    query: defaultFunnelData.sql,
  },
  channel: {
    label: "By Acquisition Channel",
    query: `SELECT
  channel AS segment,
  COUNT(DISTINCT CASE WHEN event_name = 'visit' THEN user_id END) AS visit,
  COUNT(DISTINCT CASE WHEN event_name = 'sign_up' THEN user_id END) AS sign_up,
  COUNT(DISTINCT CASE WHEN event_name = 'activate' THEN user_id END) AS activate,
  COUNT(DISTINCT CASE WHEN event_name = 'purchase' THEN user_id END) AS purchase
FROM product_events
GROUP BY channel
ORDER BY visit DESC;`,
  },
  device: {
    label: "By Device Type",
    query: `SELECT
  device AS segment,
  COUNT(DISTINCT CASE WHEN event_name = 'visit' THEN user_id END) AS visit,
  COUNT(DISTINCT CASE WHEN event_name = 'sign_up' THEN user_id END) AS sign_up,
  COUNT(DISTINCT CASE WHEN event_name = 'activate' THEN user_id END) AS activate,
  COUNT(DISTINCT CASE WHEN event_name = 'purchase' THEN user_id END) AS purchase
FROM product_events
GROUP BY device
ORDER BY visit DESC;`,
  },
  velocity: {
    label: "Time-to-Activate Buckets",
    query: `WITH paired AS (
  SELECT
    s.user_id,
    ROUND((julianday(a.event_timestamp) - julianday(s.event_timestamp)) * 1440, 1) AS mins_to_activate
  FROM product_events s
  JOIN product_events a
    ON s.user_id = a.user_id
   AND s.event_name = 'sign_up'
   AND a.event_name = 'activate'
)
SELECT
  CASE
    WHEN mins_to_activate <= 30 THEN '0-30 min (Fast)'
    WHEN mins_to_activate <= 120 THEN '31-120 min (Normal)'
    ELSE '> 120 min (Slow)'
  END AS activation_speed,
  COUNT(*) AS activated_users,
  ROUND(AVG(mins_to_activate), 1) AS avg_minutes
FROM paired
GROUP BY activation_speed
ORDER BY activated_users DESC;`,
  },
};

function computeSampleSizePerArm(baselineRatePct: number, mdeRelativePct: number): number {
  const p1 = Math.min(Math.max(baselineRatePct / 100, 0.01), 0.95);
  const p2 = Math.min(p1 * (1 + mdeRelativePct / 100), 0.99);
  const delta = Math.abs(p2 - p1);
  if (delta < 0.001) return 0;
  const pBar = (p1 + p2) / 2;
  const zAlpha = 1.96;
  const zBeta = 0.8416;
  const num = Math.pow(
    zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) +
      zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)),
    2
  );
  return Math.ceil(num / (delta * delta));
}

function buildStepsForFilter(
  dataset: LoadedDatasetSummary,
  filterId: string
): FunnelStepView[] {
  let rawCounts: { key: string; users: number }[];

  if (filterId === "all") {
    rawCounts = dataset.steps.map((s) => ({ key: s.step, users: s.users }));
  } else {
    const [kind, name] = filterId.split(":");
    const list = kind === "channel" ? dataset.channels : dataset.devices;
    const found = list.find((item) => item.segment === name);
    if (!found) {
      rawCounts = dataset.steps.map((s) => ({ key: s.step, users: s.users }));
    } else {
      rawCounts = [
        { key: "visit", users: found.visit },
        { key: "sign_up", users: found.sign_up },
        { key: "activate", users: found.activate },
        { key: "purchase", users: found.purchase },
      ];
    }
  }

  const totalVisitors = rawCounts[0]?.users || 1;
  let maxDrop = -1;
  let maxDropIdx = -1;

  const computed = rawCounts.map((item, idx) => {
    const prev = idx === 0 ? item.users : rawCounts[idx - 1].users;
    const shareOfVisitorsPct = Math.round((1000 * item.users) / totalVisitors) / 10;
    const stepConversionPct =
      idx === 0 || prev === 0 ? 100 : Math.round((1000 * item.users) / prev) / 10;
    const stepDropoffPct =
      idx === 0 || prev === 0 ? 0 : Math.round((1000 * (prev - item.users)) / prev) / 10;

    if (idx > 0 && stepDropoffPct > maxDrop) {
      maxDrop = stepDropoffPct;
      maxDropIdx = idx;
    }

    return {
      key: item.key,
      label: STEP_LABELS[item.key] ?? item.key,
      users: item.users,
      shareOfVisitorsPct,
      stepConversionPct,
      stepDropoffPct,
      isBiggestDrop: false,
    };
  });

  if (maxDropIdx >= 0) {
    computed[maxDropIdx].isBiggestDrop = true;
  }

  return computed;
}

const DEFAULT_DATASET: LoadedDatasetSummary = {
  datasetName: defaultFunnelData.meta.dataset,
  totalEvents: defaultFunnelData.meta.total_events,
  steps: defaultFunnelData.steps,
  dailyTrend: defaultFunnelData.dailyTrend,
  channels: defaultFunnelData.segments.channel,
  devices: defaultFunnelData.segments.device,
};

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [dataset, setDataset] = useState<LoadedDatasetSummary>(DEFAULT_DATASET);
  const [isCustomCsv, setIsCustomCsv] = useState<boolean>(false);

  const [segmentFilter, setSegmentFilter] = useState<string>("all");
  const [compareFilter, setCompareFilter] = useState<string>("none");
  const [viewMode, setViewMode] = useState<ViewMode>("bars");
  const [selectedStepKey, setSelectedStepKey] = useState<string>("activate");
  const [simulatedExpId, setSimulatedExpId] = useState<string | null>(null);
  const [showBenchmarks, setShowBenchmarks] = useState<boolean>(true);

  const [showSql, setShowSql] = useState<boolean>(true);
  const [sqlPreset, setSqlPreset] = useState<SqlPresetId>("funnel");
  const [sqlText, setSqlText] = useState<string>(SQL_PRESETS.funnel.query);
  const [sqlRunning, setSqlRunning] = useState<boolean>(false);
  const [sqlResult, setSqlResult] = useState<SqlQueryOutput | null>(null);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState<boolean>(false);
  const [copiedBrief, setCopiedBrief] = useState<boolean>(false);

  const [pendingCsv, setPendingCsv] = useState<{
    fileName: string;
    text: string;
    preview: CsvPreview;
  } | null>(null);
  const [csvMapping, setCsvMapping] = useState<CsvColumnMapping>({
    userIdCol: "",
    eventCol: "",
    timestampCol: "",
    channelCol: "",
    deviceCol: "",
    eventMap: { visit: "", sign_up: "", activate: "", purchase: "" },
  });
  const [availableEvents, setAvailableEvents] = useState<string[]>([]);

  const [baselineRate, setBaselineRate] = useState<number>(37.0);
  const [mdeRelative, setMdeRelative] = useState<number>(20);
  const [dailySignups, setDailySignups] = useState<number>(153);
  const [aovDollars, setAovDollars] = useState<number>(79);

  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const sqlEditorRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const segmentChips = useMemo(() => {
    const items: { id: string; label: string }[] = [{ id: "all", label: "All visitors" }];
    for (const c of dataset.channels) {
      items.push({ id: `channel:${c.segment}`, label: c.segment });
    }
    for (const d of dataset.devices) {
      items.push({ id: `device:${d.segment}`, label: d.segment });
    }
    return items;
  }, [dataset]);

  const steps = useMemo(
    () => buildStepsForFilter(dataset, segmentFilter),
    [dataset, segmentFilter]
  );

  const compareSteps = useMemo(() => {
    if (compareFilter === "none") return null;
    return buildStepsForFilter(dataset, compareFilter);
  }, [dataset, compareFilter]);

  const activeExperiment = useMemo(
    () => QUEUED_EXPERIMENTS.find((e) => e.id === simulatedExpId) ?? null,
    [simulatedExpId]
  );

  const biggestDropStep = steps.find((s) => s.isBiggestDrop) ?? steps[2] ?? steps[0];
  const prevOfBiggest =
    steps[Math.max(0, steps.findIndex((s) => s.key === biggestDropStep.key) - 1)] ?? steps[0];

  const selectedStep = steps.find((s) => s.key === selectedStepKey) ?? biggestDropStep;
  const selectedStepIdx = steps.findIndex((s) => s.key === selectedStep.key);
  const selectedPrevStep = selectedStepIdx > 0 ? steps[selectedStepIdx - 1] : null;

  const activateUsers = steps.find((s) => s.key === "activate")?.users ?? 1700;
  const purchaseUsers = steps.find((s) => s.key === "purchase")?.users ?? 1100;
  const activateToPurchaseRate = activateUsers > 0 ? purchaseUsers / activateUsers : 0.647;

  const sampleSizePerArm = useMemo(
    () => computeSampleSizePerArm(baselineRate, mdeRelative),
    [baselineRate, mdeRelative]
  );
  const estimatedDays =
    dailySignups > 0 ? Math.ceil((sampleSizePerArm * 2) / dailySignups) : 0;

  const computeMonthlyRevRecovered = (mdePct: number): number => {
    const addedActivated = Math.round(activateUsers * (mdePct / 100));
    const addedPurchases = addedActivated * activateToPurchaseRate;
    return Math.round(addedPurchases * aovDollars);
  };

  const estimatorMonthlyRev = useMemo(
    () => computeMonthlyRevRecovered(mdeRelative),
    [mdeRelative, activateUsers, activateToPurchaseRate, aovDollars]
  );

  const simulatedActivationPct = useMemo(() => {
    if (!activeExperiment) return null;
    const activateStep = steps.find((s) => s.key === "activate");
    if (!activateStep) return null;
    return Math.min(
      Math.round(
        activateStep.shareOfVisitorsPct * (1 + activeExperiment.mdeRelativePct / 100) * 10
      ) / 10,
      steps[1]?.shareOfVisitorsPct ?? 46
    );
  }, [activeExperiment, steps]);

  const handleRunSql = async (queryOverride?: string) => {
    const q = queryOverride ?? sqlText;
    setSqlRunning(true);
    setSqlError(null);
    try {
      const output = await executeSqlQuery(q);
      setSqlResult(output);
    } catch (err) {
      setSqlError(err instanceof Error ? err.message : "SQL execution failed.");
      setSqlResult(null);
    } finally {
      setSqlRunning(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSqlError(null);
    try {
      const text = await file.text();
      const preview = inspectCsvPreview(text);
      if (preview.matchesDefaultSchema) {
        setSqlRunning(true);
        const summary = await loadCsvIntoDb(text, file.name);
        setDataset(summary);
        setIsCustomCsv(true);
        setSegmentFilter("all");
        setCompareFilter("none");
        const output = await executeSqlQuery(sqlText);
        setSqlResult(output);
        setSqlRunning(false);
      } else {
        const h = preview.headers;
        const guessEventCol = h[1] ?? h[0];
        const events = extractUniqueEventsForColumn(text, guessEventCol);
        setAvailableEvents(events);
        setCsvMapping({
          userIdCol: h[0] ?? "",
          eventCol: guessEventCol,
          timestampCol: h[2] ?? h[0],
          channelCol: h[3] ?? "",
          deviceCol: h[4] ?? "",
          eventMap: {
            visit: events[0] ?? "",
            sign_up: events[1] ?? events[0] ?? "",
            activate: events[2] ?? events[0] ?? "",
            purchase: events[3] ?? events[0] ?? "",
          },
        });
        setPendingCsv({ fileName: file.name, text, preview });
      }
    } catch (err) {
      setSqlError(err instanceof Error ? err.message : "Failed to parse CSV.");
      setSqlRunning(false);
    } finally {
      e.target.value = "";
    }
  };

  const handleApplyCsvMapping = async () => {
    if (!pendingCsv) return;
    setSqlRunning(true);
    setSqlError(null);
    try {
      const summary = await loadCsvIntoDb(
        pendingCsv.text,
        pendingCsv.fileName,
        csvMapping
      );
      setDataset(summary);
      setIsCustomCsv(true);
      setSegmentFilter("all");
      setCompareFilter("none");
      setPendingCsv(null);
      const output = await executeSqlQuery(sqlText);
      setSqlResult(output);
    } catch (err) {
      setSqlError(err instanceof Error ? err.message : "Failed to map CSV.");
    } finally {
      setSqlRunning(false);
    }
  };

  const handleCopyBrief = async () => {
    const tableLines = steps
      .map(
        (s) =>
          `| ${s.label} | ${s.users.toLocaleString()} | ${s.shareOfVisitorsPct}% | -${s.stepDropoffPct}% |`
      )
      .join("\n");
    const expLines = QUEUED_EXPERIMENTS.map(
      (exp) =>
        `${exp.rank}. **${exp.title}** (+${exp.mdeRelativePct}% MDE, n=${exp.sampleSizePerArm.toLocaleString()}/arm, ~${exp.estimatedDays}d, est. +$${computeMonthlyRevRecovered(exp.mdeRelativePct).toLocaleString()}/mo)\n   - *Hypothesis:* ${exp.hypothesis}\n   - *Primary Metric:* ${exp.primaryMetric}`
    ).join("\n");

    const brief = `# FunnelScope Experimentation Brief (${dataset.datasetName})

## 30-Day Funnel Summary
| Step | Users | Share of Visitors | Step Drop-off |
| --- | --- | --- | --- |
${tableLines}

**Biggest Drop-off:** ${prevOfBiggest.label} → ${biggestDropStep.label} loses **${biggestDropStep.stepDropoffPct}%** of users.

## Queued A/B Tests (at $${aovDollars} AOV)
${expLines}

## SQL Definition
\`\`\`sql
${sqlText}
\`\`\`
`;
    try {
      await navigator.clipboard.writeText(brief);
      setCopiedBrief(true);
      window.setTimeout(() => setCopiedBrief(false), 1800);
    } catch {
      setCopiedBrief(false);
    }
  };

  const insertSchemaColumn = (col: string) => {
    const el = sqlEditorRef.current;
    if (!el) {
      setSqlText((prev) => `${prev} ${col}`);
      return;
    }
    const start = el.selectionStart ?? sqlText.length;
    const end = el.selectionEnd ?? sqlText.length;
    const next = sqlText.slice(0, start) + col + sqlText.slice(end);
    setSqlText(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + col.length, start + col.length);
    });
  };

  const handleResetDefaultCsv = async () => {
    setIsCustomCsv(false);
    setDataset(DEFAULT_DATASET);
    setSegmentFilter("all");
    setCompareFilter("none");
    setSqlError(null);
    setSqlResult(null);
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(sqlText);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 1800);
    } catch {
      setCopiedSql(false);
    }
  };

  const handleExportCsv = () => {
    const header = "step,users,share_of_visitors_pct,step_conversion_pct,step_dropoff_pct\n";
    const rows = steps
      .map(
        (s) =>
          `${s.label},${s.users},${s.shareOfVisitorsPct},${s.stepConversionPct},${s.stepDropoffPct}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `funnelscope-${segmentFilter.replace(":", "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSimulateExperiment = (exp: ExperimentProposal) => {
    if (simulatedExpId === exp.id) {
      setSimulatedExpId(null);
      return;
    }
    setSimulatedExpId(exp.id);
    setMdeRelative(exp.mdeRelativePct);
    setBaselineRate(biggestDropStep.stepConversionPct);
  };

  const totalVisitors = steps[0]?.users ?? 0;
  const totalPurchases = steps[3]?.users ?? 0;
  const overallConversion = steps[3]?.shareOfVisitorsPct ?? 0;
  const compareLabel =
    segmentChips.find((c) => c.id === compareFilter)?.label ?? compareFilter;

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <BarChart3 size={22} />
          </div>
          <div>
            <h1 className="brand-title">FunnelScope</h1>
            <p className="brand-subtitle">
              Live in-browser SQLite funnel analytics and A/B test revenue sizing
            </p>
          </div>
        </div>

        <div className="header-actions">
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={handleCsvUpload}
            aria-label="Upload product events CSV"
          />
          <button
            type="button"
            className="btn-secondary"
            onClick={() => csvInputRef.current?.click()}
          >
            <Upload size={15} aria-hidden="true" />
            Load CSV
          </button>
          {isCustomCsv && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleResetDefaultCsv}
            >
              <RotateCcw size={15} aria-hidden="true" />
              Reset dataset
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={handleCopyBrief}>
            {copiedBrief ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <FileText size={15} aria-hidden="true" />
            )}
            {copiedBrief ? "Copied Brief" : "Copy PM Brief"}
          </button>
          <button type="button" className="btn-secondary" onClick={handleExportCsv}>
            <Download size={15} aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setShowSql((prev) => !prev)}
            aria-pressed={showSql}
          >
            <Code2 size={15} aria-hidden="true" />
            SQL Workbench
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
            aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          >
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </header>

      <main>
        {/* Segment Filter Chips + Side-by-Side Comparison */}
        <section className="filter-bar" aria-label="Filter and compare segments">
          <div className="chip-list" role="group" aria-label="Audience segments">
            {segmentChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={`filter-chip ${
                  segmentFilter === chip.id ? "filter-chip--active" : ""
                }`}
                onClick={() => setSegmentFilter(chip.id)}
                aria-pressed={segmentFilter === chip.id}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="compare-controls">
            <label htmlFor="compare-select" className="compare-label">
              Compare with:
            </label>
            <select
              id="compare-select"
              className="compare-select"
              value={compareFilter}
              onChange={(e) => setCompareFilter(e.target.value)}
            >
              <option value="none">None</option>
              {segmentChips.map((chip) => (
                <option key={chip.id} value={chip.id}>
                  {chip.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Top KPI strip */}
        <section className="kpi-grid" aria-label="Funnel summary metrics">
          <div className="kpi-card">
            <p className="kpi-label">30-day unique visitors</p>
            <p className="kpi-value">{totalVisitors.toLocaleString()}</p>
            <p className="kpi-note">{dataset.totalEvents.toLocaleString()} product events</p>
          </div>

          <div className="kpi-card">
            <p className="kpi-label">Visitor to purchase</p>
            <p className="kpi-value">{overallConversion}%</p>
            <p className="kpi-note">{totalPurchases.toLocaleString()} completed purchases</p>
          </div>

          <div className="kpi-card kpi-card--alert">
            <p className="kpi-label">Biggest funnel drop-off</p>
            <p className="kpi-value">-{biggestDropStep.stepDropoffPct}%</p>
            <p className="kpi-note">
              {prevOfBiggest.label} → {biggestDropStep.label}
            </p>
          </div>

          <div className={`kpi-card ${activeExperiment ? "kpi-card--success" : ""}`}>
            <p className="kpi-label">
              {activeExperiment ? "Simulated activation" : "Experiments queued"}
            </p>
            <p className="kpi-value">
              {activeExperiment && simulatedActivationPct !== null
                ? `${simulatedActivationPct}%`
                : QUEUED_EXPERIMENTS.length}
            </p>
            <p className="kpi-note">
              {activeExperiment
                ? `+$${computeMonthlyRevRecovered(activeExperiment.mdeRelativePct).toLocaleString()}/mo est.`
                : "Targeting activation lift"}
            </p>
          </div>
        </section>

        {/* Funnel chart + Side callout */}
        <section className="workspace-grid" aria-label="Signup funnel and drop-off diagnosis">
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <h2 className="panel-title">Signup funnel · last 30 days</h2>
                <code className="sql-hint">SELECT … GROUP BY step</code>
              </div>

              <div className="compare-controls">
                <button
                  type="button"
                  className={`filter-chip ${showBenchmarks ? "filter-chip--active" : ""}`}
                  onClick={() => setShowBenchmarks((prev) => !prev)}
                  aria-pressed={showBenchmarks}
                >
                  PLG Benchmark
                </button>
                <div className="segmented-control" role="tablist" aria-label="Funnel view mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === "bars"}
                    className={`segment-tab ${viewMode === "bars" ? "segment-tab--active" : ""}`}
                    onClick={() => setViewMode("bars")}
                  >
                    Chart
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === "table"}
                    className={`segment-tab ${viewMode === "table" ? "segment-tab--active" : ""}`}
                    onClick={() => setViewMode("table")}
                  >
                    Table
                  </button>
                </div>
              </div>
            </div>

            {viewMode === "bars" ? (
              <div className="funnel-list" role="list" aria-label="Interactive funnel steps">
                {steps.map((step, idx) => {
                  const showLift =
                    step.key === "activate" &&
                    activeExperiment &&
                    simulatedActivationPct !== null;
                  const compStep = compareSteps?.[idx] ?? null;
                  const deltaPts = compStep
                    ? Math.round((step.shareOfVisitorsPct - compStep.shareOfVisitorsPct) * 10) /
                      10
                    : null;

                  return (
                    <button
                      type="button"
                      key={step.key}
                      role="listitem"
                      className={`funnel-row-btn ${
                        selectedStepKey === step.key ? "funnel-row-btn--selected" : ""
                      }`}
                      onClick={() => setSelectedStepKey(step.key)}
                      aria-pressed={selectedStepKey === step.key}
                    >
                      <div className="funnel-step-name">
                        <span>{step.label}</span>
                        {step.stepDropoffPct > 0 && (
                          <span className="funnel-step-conv">
                            -{step.stepDropoffPct}% drop
                          </span>
                        )}
                      </div>

                      <div className="funnel-bars-stack">
                        <div className="funnel-bar-track">
                          <div
                            className={`funnel-bar-fill ${
                              step.isBiggestDrop ? "funnel-bar-fill--alert" : ""
                            }`}
                            style={{ width: `${step.shareOfVisitorsPct}%` }}
                          />
                          {showLift && (
                            <div
                              className="funnel-bar-simulated"
                              style={{
                                left: `${step.shareOfVisitorsPct}%`,
                                width: `${Math.max(
                                  0,
                                  simulatedActivationPct - step.shareOfVisitorsPct
                                )}%`,
                              }}
                            />
                          )}
                          {showBenchmarks && step.key !== "visit" && (
                            <div
                              className="benchmark-marker"
                              style={{
                                left: `${
                                  step.key === "sign_up"
                                    ? 38
                                    : step.key === "activate"
                                    ? 18.2
                                    : 10.6
                                }%`,
                              }}
                              title={`PLG median benchmark: ${
                                STEP_JOURNEY_CONTEXT[step.key]?.benchmarkStepConvPct ?? 0
                              }% step conversion`}
                            />
                          )}
                        </div>
                        {compStep && (
                          <div
                            className="funnel-bar-track--compare"
                            title={`${compareLabel}: ${compStep.shareOfVisitorsPct}%`}
                          >
                            <div
                              className="funnel-bar-fill--compare"
                              style={{ width: `${compStep.shareOfVisitorsPct}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="funnel-metrics">
                        <span
                          className={`funnel-pct ${
                            step.isBiggestDrop ? "funnel-pct--alert" : ""
                          }`}
                        >
                          {step.shareOfVisitorsPct}%
                        </span>
                        {deltaPts !== null && deltaPts !== 0 && (
                          <span
                            className={`delta-badge ${
                              deltaPts > 0 ? "delta-badge--pos" : "delta-badge--neg"
                            }`}
                          >
                            {deltaPts > 0 ? `+${deltaPts}` : deltaPts} pts
                          </span>
                        )}
                        {showLift && (
                          <span className="funnel-pct--lift">
                            → {simulatedActivationPct}%
                          </span>
                        )}
                        <span className="funnel-users">
                          {step.users.toLocaleString()} users
                          {compStep ? ` vs ${compStep.shareOfVisitorsPct}%` : ""}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Step</th>
                    <th>Users</th>
                    <th>Share of visitors</th>
                    <th>Step conversion</th>
                    <th>Step drop-off</th>
                  </tr>
                </thead>
                <tbody>
                  {steps.map((s) => (
                    <tr key={s.key} className={s.isBiggestDrop ? "row-alert" : ""}>
                      <td>{s.label}</td>
                      <td>{s.users.toLocaleString()}</td>
                      <td>{s.shareOfVisitorsPct}%</td>
                      <td>{s.stepConversionPct}%</td>
                      <td>{s.stepDropoffPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="step-inspector" aria-live="polite">
              <div>
                <p className="step-inspector-title">
                  Selected step: {selectedStep.label} ({selectedStep.users.toLocaleString()} users)
                </p>
                <p className="step-inspector-detail">
                  {selectedPrevStep
                    ? `${selectedStep.stepConversionPct}% converted from ${selectedPrevStep.label} (${(
                        selectedPrevStep.users - selectedStep.users
                      ).toLocaleString()} users dropped off)`
                    : "Entry step: 100% of 30-day unique visitors"}
                </p>
              </div>
              <code className="sql-hint">WHERE event_name = '{selectedStep.key}'</code>

              {STEP_JOURNEY_CONTEXT[selectedStep.key] && (
                <div className="journey-grid">
                  <div>
                    <p className="journey-item-label">Journey touchpoint</p>
                    <p className="journey-item-text">
                      {STEP_JOURNEY_CONTEXT[selectedStep.key].touchpoint}
                    </p>
                  </div>
                  <div>
                    <p className="journey-item-label">Friction &amp; moment of truth</p>
                    <p className="journey-item-text">
                      {STEP_JOURNEY_CONTEXT[selectedStep.key].friction}
                    </p>
                  </div>
                  <div>
                    <p className="journey-item-label">Growth opportunity</p>
                    <p className="journey-item-text">
                      {STEP_JOURNEY_CONTEXT[selectedStep.key].opportunity}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <aside className="callout-panel" aria-label="Biggest drop-off callout">
            <div className="callout-badge">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>Highest-leverage bottleneck</span>
            </div>
            <h2 className="callout-headline">
              {prevOfBiggest.label} → {biggestDropStep.label} loses{" "}
              {Math.round(biggestDropStep.stepDropoffPct)}% of users
            </h2>
            <p className="callout-body">
              {prevOfBiggest.users.toLocaleString()} users signed up, but only{" "}
              {biggestDropStep.users.toLocaleString()} activated (
              {prevOfBiggest.shareOfVisitorsPct}% to {biggestDropStep.shareOfVisitorsPct}% of
              visitors). Recovering a fifth of this drop-off yields roughly{" "}
              {Math.round(activateUsers * 0.2).toLocaleString()} additional activated accounts
              per month, with {QUEUED_EXPERIMENTS.length} A/B tests queued.
            </p>
            <div className="callout-stats">
              <div>
                <p className="callout-stat-label">Step conversion</p>
                <p className="callout-stat-value">{biggestDropStep.stepConversionPct}%</p>
              </div>
              <div>
                <p className="callout-stat-label">Users lost</p>
                <p className="callout-stat-value">
                  {(prevOfBiggest.users - biggestDropStep.users).toLocaleString()}
                </p>
              </div>
            </div>

            {dataset.dailyTrend.length > 1 && (() => {
              const rates = dataset.dailyTrend.map((d) => d.activation_rate_pct);
              const minR = Math.min(...rates);
              const maxR = Math.max(...rates);
              const span = Math.max(maxR - minR, 1);
              const pts = rates
                .map((r, i) => {
                  const x = (i / (rates.length - 1)) * 280;
                  const y = 46 - ((r - minR) / span) * 38;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(" ");
              return (
                <div className="sparkline-box">
                  <div className="sparkline-header">
                    <p className="sparkline-title">Daily activation trend ({dataset.dailyTrend.length}d)</p>
                    <span className="sparkline-meta">
                      {minR}% – {maxR}%
                    </span>
                  </div>
                  <svg
                    className="sparkline-svg"
                    viewBox="0 0 280 52"
                    preserveAspectRatio="none"
                    role="img"
                    aria-label={`Daily activation rate sparkline ranging from ${minR}% to ${maxR}%`}
                  >
                    <polyline
                      fill="none"
                      stroke="var(--danger)"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={pts}
                    />
                  </svg>
                </div>
              );
            })()}

            <div className="callout-actions" style={{ marginTop: "var(--space-4)" }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => handleSimulateExperiment(QUEUED_EXPERIMENTS[0])}
              >
                <Sparkles size={15} aria-hidden="true" />
                {simulatedExpId === "exp-1" ? "Clear simulation" : "Simulate top fix (+20%)"}
              </button>
            </div>
          </aside>
        </section>

        {/* Live In-Browser SQLite Workbench */}
        {showSql && (
          <section className="panel sql-panel" aria-label="Live in-browser SQL workbench">
            <div className="panel-header">
              <h2 className="panel-title">
                Live SQLite WASM workbench (table: product_events)
              </h2>
              <div className="header-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleRunSql()}
                  disabled={sqlRunning}
                >
                  <Play size={14} aria-hidden="true" />
                  {sqlRunning ? "Running..." : "Run query"}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setSqlText(SQL_PRESETS[sqlPreset].query);
                    setSqlError(null);
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Reset SQL
                </button>
                <button type="button" className="btn-secondary" onClick={handleCopySql}>
                  {copiedSql ? (
                    <Check size={15} aria-hidden="true" />
                  ) : (
                    <Copy size={15} aria-hidden="true" />
                  )}
                  {copiedSql ? "Copied SQL" : "Copy SQL"}
                </button>
              </div>
            </div>

            <div className="sql-tabs" role="tablist" aria-label="SQL query presets">
              {(Object.keys(SQL_PRESETS) as SqlPresetId[]).map((presetKey) => (
                <button
                  key={presetKey}
                  type="button"
                  role="tab"
                  aria-selected={sqlPreset === presetKey}
                  className={`filter-chip ${
                    sqlPreset === presetKey ? "filter-chip--active" : ""
                  }`}
                  onClick={() => {
                    setSqlPreset(presetKey);
                    setSqlText(SQL_PRESETS[presetKey].query);
                    void handleRunSql(SQL_PRESETS[presetKey].query);
                  }}
                >
                  {SQL_PRESETS[presetKey].label}
                </button>
              ))}
            </div>

            <div className="schema-bar" aria-label="Insert product_events column into SQL">
              <span className="schema-label">Columns:</span>
              {["user_id", "event_name", "event_timestamp", "channel", "device"].map((col) => (
                <button
                  key={col}
                  type="button"
                  className="schema-pill"
                  onClick={() => insertSchemaColumn(col)}
                >
                  + {col}
                </button>
              ))}
            </div>

            <label htmlFor="sql-editor-textarea" className="sr-only">
              Editable SQL query
            </label>
            <textarea
              ref={sqlEditorRef}
              id="sql-editor-textarea"
              className="sql-editor"
              value={sqlText}
              onChange={(e) => setSqlText(e.target.value)}
              spellCheck={false}
            />

            {sqlError && (
              <div className="sql-error" role="alert">
                {sqlError}
              </div>
            )}

            {sqlResult && (
              <>
                <div className="sql-meta-bar">
                  <span>
                    Executed in-browser via SQLite WASM ({sqlResult.durationMs} ms)
                  </span>
                  <span>{sqlResult.rows.length} rows returned</span>
                </div>
                <div className="sql-result-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {sqlResult.columns.map((col) => (
                          <th key={col}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sqlResult.rows.slice(0, 50).map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx}>{cell === null ? "NULL" : String(cell)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}

        {/* 3 Queued A/B Test Proposals */}
        <section aria-label="Queued A/B test experiments">
          <div className="section-header-row">
            <div>
              <h2 className="section-heading">3 queued A/B tests to fix activation</h2>
              <p className="section-lead">
                Ranked by projected monthly revenue recovery at ${aovDollars} AOV and{" "}
                {Math.round(activateToPurchaseRate * 1000) / 10}% Activate → Purchase rate.
              </p>
            </div>
          </div>

          <div className="experiments-grid">
            {QUEUED_EXPERIMENTS.map((exp) => {
              const isSimulating = simulatedExpId === exp.id;
              const projectedRev = computeMonthlyRevRecovered(exp.mdeRelativePct);
              return (
                <article
                  className={`exp-card ${isSimulating ? "exp-card--active" : ""}`}
                  key={exp.id}
                >
                  <div className="exp-rank">
                    <span>
                      <FlaskConical
                        size={14}
                        style={{ display: "inline", verticalAlign: "-2px", marginRight: 6 }}
                        aria-hidden="true"
                      />
                      Experiment {exp.rank}
                    </span>
                    <span className="exp-rev-pill">
                      +${projectedRev.toLocaleString()}/mo
                    </span>
                  </div>
                  <h3 className="exp-title">{exp.title}</h3>
                  <div>
                    <p className="exp-block-label">Hypothesis</p>
                    <p className="exp-block-text">{exp.hypothesis}</p>
                  </div>
                  <div>
                    <p className="exp-block-label">Primary metric</p>
                    <p className="exp-block-text">{exp.primaryMetric}</p>
                  </div>
                  <div>
                    <p className="exp-block-label">Guardrail metric</p>
                    <p className="exp-block-text">{exp.guardrailMetric}</p>
                  </div>
                  <div className="exp-footer">
                    <span>
                      n = {exp.sampleSizePerArm.toLocaleString()} / arm (~{exp.estimatedDays}d)
                    </span>
                    <button
                      type="button"
                      className={isSimulating ? "btn-primary" : "btn-secondary"}
                      onClick={() => handleSimulateExperiment(exp)}
                    >
                      {isSimulating ? "Active" : "Simulate lift"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Interactive Sample-Size & Revenue Estimator */}
        <section className="panel" aria-label="A/B test sample size and revenue calculator">
          <div className="panel-header">
            <h2 className="panel-title">
              <Calculator
                size={18}
                style={{ display: "inline", verticalAlign: "-3px", marginRight: 8 }}
                aria-hidden="true"
              />
              Experiment sample-size &amp; revenue estimator (80% power, α = 0.05)
            </h2>
          </div>

          <div className="calc-grid calc-grid--four">
            <div className="calc-field">
              <label htmlFor="calc-baseline">
                <span>Baseline Sign up → Activate</span>
                <span>{baselineRate}%</span>
              </label>
              <input
                id="calc-baseline"
                type="number"
                min={1}
                max={95}
                step={0.5}
                value={baselineRate}
                onChange={(e) => setBaselineRate(Number(e.target.value) || 0)}
              />
              <input
                type="range"
                min={5}
                max={80}
                step={0.5}
                value={baselineRate}
                onChange={(e) => setBaselineRate(Number(e.target.value))}
                aria-label="Baseline conversion slider"
              />
            </div>

            <div className="calc-field">
              <label htmlFor="calc-mde">
                <span>Target relative lift (MDE)</span>
                <span>+{mdeRelative}%</span>
              </label>
              <input
                id="calc-mde"
                type="number"
                min={1}
                max={100}
                step={1}
                value={mdeRelative}
                onChange={(e) => setMdeRelative(Number(e.target.value) || 0)}
              />
              <input
                type="range"
                min={5}
                max={50}
                step={1}
                value={mdeRelative}
                onChange={(e) => setMdeRelative(Number(e.target.value))}
                aria-label="Minimum detectable lift slider"
              />
            </div>

            <div className="calc-field">
              <label htmlFor="calc-traffic">
                <span>Daily new signups</span>
                <span>{dailySignups}/day</span>
              </label>
              <input
                id="calc-traffic"
                type="number"
                min={10}
                max={100000}
                step={10}
                value={dailySignups}
                onChange={(e) => setDailySignups(Number(e.target.value) || 0)}
              />
              <input
                type="range"
                min={50}
                max={1000}
                step={10}
                value={Math.min(dailySignups, 1000)}
                onChange={(e) => setDailySignups(Number(e.target.value))}
                aria-label="Daily signups slider"
              />
            </div>

            <div className="calc-field">
              <label htmlFor="calc-aov">
                <span>Average order value (AOV)</span>
                <span>${aovDollars}</span>
              </label>
              <input
                id="calc-aov"
                type="number"
                min={5}
                max={5000}
                step={5}
                value={aovDollars}
                onChange={(e) => setAovDollars(Number(e.target.value) || 0)}
              />
              <input
                type="range"
                min={10}
                max={500}
                step={5}
                value={Math.min(aovDollars, 500)}
                onChange={(e) => setAovDollars(Number(e.target.value))}
                aria-label="Average order value slider"
              />
            </div>
          </div>

          <div className="calc-result" role="status" aria-live="polite">
            <div>
              <p className="callout-stat-label">Required sample per arm</p>
              <p className="callout-stat-value">
                {sampleSizePerArm.toLocaleString()} users
              </p>
            </div>
            <div>
              <p className="callout-stat-label">Total users (50/50 split)</p>
              <p className="callout-stat-value">
                {(sampleSizePerArm * 2).toLocaleString()} users
              </p>
            </div>
            <div>
              <p className="callout-stat-label">Estimated runtime</p>
              <p className="callout-stat-value">{estimatedDays} days</p>
            </div>
            <div>
              <p className="callout-stat-label">Projected monthly revenue</p>
              <p className="callout-stat-value" style={{ color: "var(--success)" }}>
                +${estimatorMonthlyRev.toLocaleString()}/mo
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <span>FunnelScope — Live SQLite WASM Funnel Analytics</span>
        <span>Dataset: {dataset.datasetName}</span>
      </footer>

      {pendingCsv && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="csv-mapper-title"
        >
          <div className="modal-card">
            <h2 id="csv-mapper-title" className="panel-title">
              Map CSV columns ({pendingCsv.fileName})
            </h2>
            <p className="brand-subtitle" style={{ marginTop: 4 }}>
              Detected {pendingCsv.preview.rowCount.toLocaleString()} rows. Map your columns and
              funnel step names to load into SQLite.
            </p>

            <div className="modal-grid">
              <div className="modal-field">
                <label htmlFor="map-userid">User ID column</label>
                <select
                  id="map-userid"
                  value={csvMapping.userIdCol}
                  onChange={(e) =>
                    setCsvMapping((m) => ({ ...m, userIdCol: e.target.value }))
                  }
                >
                  {pendingCsv.preview.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div className="modal-field">
                <label htmlFor="map-event">Event Name column</label>
                <select
                  id="map-event"
                  value={csvMapping.eventCol}
                  onChange={(e) => {
                    const col = e.target.value;
                    const evts = extractUniqueEventsForColumn(pendingCsv.text, col);
                    setAvailableEvents(evts);
                    setCsvMapping((m) => ({
                      ...m,
                      eventCol: col,
                      eventMap: {
                        visit: evts[0] ?? "",
                        sign_up: evts[1] ?? evts[0] ?? "",
                        activate: evts[2] ?? evts[0] ?? "",
                        purchase: evts[3] ?? evts[0] ?? "",
                      },
                    }));
                  }}
                >
                  {pendingCsv.preview.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div className="modal-field">
                <label htmlFor="map-ts">Timestamp column</label>
                <select
                  id="map-ts"
                  value={csvMapping.timestampCol}
                  onChange={(e) =>
                    setCsvMapping((m) => ({ ...m, timestampCol: e.target.value }))
                  }
                >
                  {pendingCsv.preview.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div className="modal-field">
                <label htmlFor="map-channel">Channel column (optional)</label>
                <select
                  id="map-channel"
                  value={csvMapping.channelCol}
                  onChange={(e) =>
                    setCsvMapping((m) => ({ ...m, channelCol: e.target.value }))
                  }
                >
                  <option value="">None (use "Uploaded")</option>
                  {pendingCsv.preview.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              {(["visit", "sign_up", "activate", "purchase"] as const).map((stepKey) => (
                <div className="modal-field" key={stepKey}>
                  <label htmlFor={`map-evt-${stepKey}`}>
                    Event for {STEP_LABELS[stepKey]}
                  </label>
                  <select
                    id={`map-evt-${stepKey}`}
                    value={csvMapping.eventMap[stepKey]}
                    onChange={(e) =>
                      setCsvMapping((m) => ({
                        ...m,
                        eventMap: { ...m.eventMap, [stepKey]: e.target.value },
                      }))
                    }
                  >
                    {availableEvents.map((ev) => (
                      <option key={ev} value={ev}>
                        {ev}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setPendingCsv(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleApplyCsvMapping}
              >
                Load into SQLite
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
