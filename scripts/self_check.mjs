import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import initSqlJs from "sql.js";
import { computeSampleSizePerArm } from "../src/lib/stats.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const SQL = await initSqlJs({
  locateFile: (file) => path.join(root, "node_modules/sql.js/dist", file),
});

const csvText = fs.readFileSync(path.join(root, "public/events.csv"), "utf8");
const lines = csvText.trim().split(/\r?\n/);
assert.equal(lines.length, 17401, "events.csv should have 1 header + 17,400 event rows");

const db = new SQL.Database();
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
for (let i = 1; i < lines.length; i++) {
  const [user_id, event_name, event_timestamp, channel, device] = lines[i].split(",");
  stmt.run([user_id, event_name, event_timestamp, channel, device]);
}
stmt.free();
db.run("COMMIT;");

const funnelData = JSON.parse(
  fs.readFileSync(path.join(root, "src/data/funnelData.json"), "utf8")
);
const funnelRes = db.exec(funnelData.sql);
assert.equal(funnelRes[0].values.length, 4, "Funnel query must return 4 steps");
assert.equal(funnelRes[0].values[2][0], "activate");
assert.equal(funnelRes[0].values[2][5], 63.0, "Sign up -> Activate drop-off must be 63.0%");

const velocityRes = db.exec(`
  WITH paired AS (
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
    COUNT(*) AS activated_users
  FROM paired
  GROUP BY activation_speed;
`);
const totalActivatedFromBuckets = velocityRes[0].values.reduce(
  (sum, row) => sum + Number(row[1]),
  0
);
assert.equal(totalActivatedFromBuckets, 1700, "Velocity buckets must sum to 1,700 activated users");

db.close();

assert.equal(computeSampleSizePerArm(37, 20), 691);
assert.equal(computeSampleSizePerArm(37, 15), 1220);
assert.equal(computeSampleSizePerArm(37, 12), 1898);

console.log("self_check.mjs passed: CSV rows, SQLite funnel CTE (63.0% drop-off), velocity buckets, and sample sizes verified.");
