import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";

export interface SqlQueryOutput {
  columns: string[];
  rows: (string | number | null)[][];
  durationMs: number;
}

export interface FunnelStepRow {
  step: string;
  step_order: number;
  users: number;
  share_of_visitors_pct: number;
  step_conversion_pct: number;
  step_dropoff_pct: number;
}

export interface SegmentRow {
  segment: string;
  visit: number;
  sign_up: number;
  activate: number;
  purchase: number;
}

export interface DailyTrendRow {
  day: string;
  sign_ups: number;
  activations: number;
  activation_rate_pct: number;
}

export interface LoadedDatasetSummary {
  datasetName: string;
  totalEvents: number;
  steps: FunnelStepRow[];
  dailyTrend: DailyTrendRow[];
  channels: SegmentRow[];
  devices: SegmentRow[];
}

export interface CsvColumnMapping {
  userIdCol: string;
  eventCol: string;
  timestampCol: string;
  channelCol: string; // "" means default "Uploaded"
  deviceCol: string; // "" means default "Unknown"
  eventMap: {
    visit: string;
    sign_up: string;
    activate: string;
    purchase: string;
  };
}

export interface CsvPreview {
  headers: string[];
  uniqueEvents: string[];
  rowCount: number;
  matchesDefaultSchema: boolean;
}

let sqlStaticPromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;

async function getSqlStatic(): Promise<SqlJsStatic> {
  if (!sqlStaticPromise) {
    sqlStaticPromise = initSqlJs({
      locateFile: () => "/sql-wasm.wasm",
    });
  }
  return sqlStaticPromise;
}

// shortcut: basic quote-toggle CSV parser without RFC-4180 escaped-quote unescaping; swap for a streaming parser if multi-line quoted fields are needed
function parseCsvLines(csvText: string): string[][] {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((line) => line.trim().length > 0);

  return lines.map((line) => {
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

export function inspectCsvPreview(csvText: string): CsvPreview {
  const parsed = parseCsvLines(csvText);
  if (parsed.length < 2) {
    throw new Error("CSV must include a header row and at least one event row.");
  }
  const headers = parsed[0];
  const lower = headers.map((h) => h.toLowerCase());
  const required = ["user_id", "event_name", "event_timestamp", "channel", "device"];
  const matchesDefaultSchema = required.every((col) => lower.includes(col));

  const eventColIdx = Math.max(0, lower.indexOf("event_name") >= 0 ? lower.indexOf("event_name") : 1);
  const eventSet = new Set<string>();
  for (let i = 1; i < Math.min(parsed.length, 5000); i++) {
    const val = parsed[i][eventColIdx];
    if (val) eventSet.add(val);
    if (eventSet.size >= 25) break;
  }

  return {
    headers,
    uniqueEvents: Array.from(eventSet),
    rowCount: parsed.length - 1,
    matchesDefaultSchema,
  };
}

export function extractUniqueEventsForColumn(csvText: string, colName: string): string[] {
  const parsed = parseCsvLines(csvText);
  if (parsed.length < 2) return [];
  const idx = parsed[0].indexOf(colName);
  if (idx < 0) return [];
  const set = new Set<string>();
  for (let i = 1; i < Math.min(parsed.length, 5000); i++) {
    const val = parsed[i][idx];
    if (val) set.add(val);
    if (set.size >= 30) break;
  }
  return Array.from(set);
}

export async function loadCsvIntoDb(
  csvText: string,
  datasetName: string,
  mapping?: CsvColumnMapping
): Promise<LoadedDatasetSummary> {
  const SQL = await getSqlStatic();
  if (dbInstance) {
    dbInstance.close();
  }
  const db = new SQL.Database();
  dbInstance = db;

  const parsed = parseCsvLines(csvText);
  if (parsed.length < 2) {
    throw new Error("CSV must include a header row and at least one event row.");
  }

  const headers = parsed[0];
  const lowerHeaders = headers.map((h) => h.toLowerCase());

  let userIdx: number;
  let eventIdx: number;
  let tsIdx: number;
  let chanIdx: number;
  let devIdx: number;
  let reverseEventMap: Record<string, string> | null = null;

  if (!mapping) {
    const required = ["user_id", "event_name", "event_timestamp", "channel", "device"];
    const idxList = required.map((col) => lowerHeaders.indexOf(col));
    if (idxList.some((idx) => idx === -1)) {
      throw new Error(
        `CSV header must contain: ${required.join(", ")}. Found: ${headers.join(", ")}`
      );
    }
    [userIdx, eventIdx, tsIdx, chanIdx, devIdx] = idxList;
  } else {
    userIdx = headers.indexOf(mapping.userIdCol);
    eventIdx = headers.indexOf(mapping.eventCol);
    tsIdx = headers.indexOf(mapping.timestampCol);
    chanIdx = mapping.channelCol ? headers.indexOf(mapping.channelCol) : -1;
    devIdx = mapping.deviceCol ? headers.indexOf(mapping.deviceCol) : -1;
    if (userIdx < 0 || eventIdx < 0 || tsIdx < 0) {
      throw new Error("Mapped User ID, Event Name, and Timestamp columns are required.");
    }
    reverseEventMap = {
      [mapping.eventMap.visit]: "visit",
      [mapping.eventMap.sign_up]: "sign_up",
      [mapping.eventMap.activate]: "activate",
      [mapping.eventMap.purchase]: "purchase",
    };
  }

  db.run(`
    CREATE TABLE product_events (
      event_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      event_name TEXT NOT NULL,
      event_timestamp TEXT NOT NULL,
      channel TEXT NOT NULL,
      device TEXT NOT NULL
    );
  `);

  db.run("BEGIN TRANSACTION;");
  const stmt = db.prepare(
    "INSERT INTO product_events (user_id, event_name, event_timestamp, channel, device) VALUES (?, ?, ?, ?, ?);"
  );
  let inserted = 0;
  for (let i = 1; i < parsed.length; i++) {
    const row = parsed[i];
    const uid = row[userIdx];
    const rawEvt = row[eventIdx];
    const ts = row[tsIdx];
    if (!uid || !rawEvt || !ts) continue;
    const mappedEvt = reverseEventMap ? (reverseEventMap[rawEvt] ?? rawEvt) : rawEvt;
    const chan = chanIdx >= 0 && row[chanIdx] ? row[chanIdx] : "Uploaded";
    const dev = devIdx >= 0 && row[devIdx] ? row[devIdx] : "All";
    stmt.run([uid, mappedEvt, ts, chan, dev]);
    inserted++;
  }
  stmt.free();
  db.run("COMMIT;");
  db.run("CREATE INDEX idx_events_user ON product_events(user_id);");
  db.run("CREATE INDEX idx_events_name ON product_events(event_name);");

  const funnelRes = db.exec(`
    WITH step_counts AS (
      SELECT
        event_name AS step,
        CASE event_name
          WHEN 'visit' THEN 1
          WHEN 'sign_up' THEN 2
          WHEN 'activate' THEN 3
          WHEN 'purchase' THEN 4
          ELSE 99
        END AS step_order,
        COUNT(DISTINCT user_id) AS users
      FROM product_events
      GROUP BY event_name
    ),
    with_prev AS (
      SELECT
        step,
        step_order,
        users,
        FIRST_VALUE(users) OVER (ORDER BY step_order) AS total_visitors,
        LAG(users) OVER (ORDER BY step_order) AS prev_step_users
      FROM step_counts
      WHERE step_order <= 4
    )
    SELECT
      step,
      step_order,
      users,
      ROUND(100.0 * users / total_visitors, 1) AS share_of_visitors_pct,
      CASE
        WHEN prev_step_users IS NULL THEN 100.0
        ELSE ROUND(100.0 * users / prev_step_users, 1)
      END AS step_conversion_pct,
      CASE
        WHEN prev_step_users IS NULL THEN 0.0
        ELSE ROUND(100.0 * (prev_step_users - users) / prev_step_users, 1)
      END AS step_dropoff_pct
    FROM with_prev
    ORDER BY step_order;
  `);

  const steps: FunnelStepRow[] =
    funnelRes[0]?.values.map((v) => ({
      step: String(v[0]),
      step_order: Number(v[1]),
      users: Number(v[2]),
      share_of_visitors_pct: Number(v[3]),
      step_conversion_pct: Number(v[4]),
      step_dropoff_pct: Number(v[5]),
    })) ?? [];

  const trendRes = db.exec(`
    SELECT
      substr(event_timestamp, 1, 10) AS day,
      COUNT(DISTINCT CASE WHEN event_name = 'sign_up' THEN user_id END) AS sign_ups,
      COUNT(DISTINCT CASE WHEN event_name = 'activate' THEN user_id END) AS activations,
      ROUND(
        100.0 * COUNT(DISTINCT CASE WHEN event_name = 'activate' THEN user_id END) /
        NULLIF(COUNT(DISTINCT CASE WHEN event_name = 'sign_up' THEN user_id END), 0),
        1
      ) AS activation_rate_pct
    FROM product_events
    GROUP BY day
    HAVING sign_ups > 0
    ORDER BY day ASC;
  `);

  const dailyTrend: DailyTrendRow[] =
    trendRes[0]?.values.map((v) => ({
      day: String(v[0]),
      sign_ups: Number(v[1]),
      activations: Number(v[2]),
      activation_rate_pct: Number(v[3] ?? 0),
    })) ?? [];

  const readSegments = (col: "channel" | "device"): SegmentRow[] => {
    const res = db.exec(`
      SELECT
        ${col} AS segment,
        COUNT(DISTINCT CASE WHEN event_name = 'visit' THEN user_id END) AS visit,
        COUNT(DISTINCT CASE WHEN event_name = 'sign_up' THEN user_id END) AS sign_up,
        COUNT(DISTINCT CASE WHEN event_name = 'activate' THEN user_id END) AS activate,
        COUNT(DISTINCT CASE WHEN event_name = 'purchase' THEN user_id END) AS purchase
      FROM product_events
      GROUP BY ${col}
      ORDER BY visit DESC;
    `);
    return (
      res[0]?.values.map((v) => ({
        segment: String(v[0]),
        visit: Number(v[1]),
        sign_up: Number(v[2]),
        activate: Number(v[3]),
        purchase: Number(v[4]),
      })) ?? []
    );
  };

  return {
    datasetName,
    totalEvents: inserted,
    steps,
    dailyTrend,
    channels: readSegments("channel"),
    devices: readSegments("device"),
  };
}

export async function ensureDefaultDbLoaded(): Promise<void> {
  if (dbInstance) return;
  const resp = await fetch("/events.csv");
  if (!resp.ok) {
    throw new Error("Failed to fetch /events.csv for in-browser SQLite.");
  }
  const text = await resp.text();
  await loadCsvIntoDb(text, "Open E-Commerce Product Events (30-Day Window)");
}

export async function executeSqlQuery(query: string): Promise<SqlQueryOutput> {
  await ensureDefaultDbLoaded();
  if (!dbInstance) {
    throw new Error("SQLite database is not initialized.");
  }
  const t0 = performance.now();
  const results = dbInstance.exec(query);
  const durationMs = Math.max(1, Math.round(performance.now() - t0));

  if (results.length === 0) {
    return { columns: [], rows: [], durationMs };
  }
  const first = results[0];
  return {
    columns: first.columns,
    rows: first.values.map((r) =>
      r.map((cell) => (cell instanceof Uint8Array ? "[blob]" : cell))
    ),
    durationMs,
  };
}
