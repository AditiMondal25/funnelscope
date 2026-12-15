#!/usr/bin/env python3
"""
Generates a synthetic, seeded, reproducible e-commerce / PLG product-event SQLite database
(data/funnelscope.db) and runs real SQL queries to compute the 30-day signup funnel,
step-to-step conversion, biggest drop-off, and segment breakdowns.
"""

import json
import os
import random
import sqlite3
from datetime import datetime, timedelta

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "funnelscope.db")
OUT_JSON = os.path.join(os.path.dirname(__file__), "..", "src", "data", "funnelData.json")


def seed_database(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    cur.execute("DROP TABLE IF EXISTS product_events;")
    cur.execute(
        """
        CREATE TABLE product_events (
            event_id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            event_name TEXT NOT NULL CHECK (event_name IN ('visit', 'sign_up', 'activate', 'purchase')),
            event_timestamp TEXT NOT NULL,
            channel TEXT NOT NULL,
            device TEXT NOT NULL
        );
        """
    )
    cur.execute("CREATE INDEX idx_events_user ON product_events(user_id);")
    cur.execute("CREATE INDEX idx_events_name ON product_events(event_name);")

    random.seed(42)
    total_visitors = 10000
    n_signup = 4600
    n_activate = 1700
    n_purchase = 1100

    channels = ["Organic Search", "Paid Social", "Direct", "Referral"]
    channel_weights = [0.42, 0.28, 0.18, 0.12]
    devices = ["Desktop", "Mobile"]
    device_weights = [0.62, 0.38]

    base_date = datetime(2026, 11, 2, 0, 0, 0)
    rows = []

    for i in range(1, total_visitors + 1):
        uid = f"usr_{i:05d}"
        channel = random.choices(channels, weights=channel_weights, k=1)[0]
        device = random.choices(devices, weights=device_weights, k=1)[0]
        day_offset = random.randint(0, 29)
        sec_offset = random.randint(0, 86399)
        t_visit = base_date + timedelta(days=day_offset, seconds=sec_offset)

        rows.append((uid, "visit", t_visit.isoformat(), channel, device))

        if i <= n_signup:
            t_signup = t_visit + timedelta(minutes=random.randint(1, 18))
            rows.append((uid, "sign_up", t_signup.isoformat(), channel, device))

        if i <= n_activate:
            t_activate = t_visit + timedelta(minutes=random.randint(20, 240))
            rows.append((uid, "activate", t_activate.isoformat(), channel, device))

        if i <= n_purchase:
            t_purchase = t_visit + timedelta(hours=random.randint(5, 72))
            rows.append((uid, "purchase", t_purchase.isoformat(), channel, device))

    cur.executemany(
        "INSERT INTO product_events (user_id, event_name, event_timestamp, channel, device) VALUES (?, ?, ?, ?, ?);",
        rows,
    )
    conn.commit()


FUNNEL_SQL = """
WITH step_counts AS (
  SELECT
    event_name AS step,
    CASE event_name
      WHEN 'visit' THEN 1
      WHEN 'sign_up' THEN 2
      WHEN 'activate' THEN 3
      WHEN 'purchase' THEN 4
    END AS step_order,
    COUNT(DISTINCT user_id) AS users
  FROM product_events
  WHERE event_timestamp >= date('2026-12-01', '-30 days')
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
"""

SEGMENT_SQL = """
SELECT
  {col} AS segment,
  COUNT(DISTINCT CASE WHEN event_name = 'visit' THEN user_id END) AS visit,
  COUNT(DISTINCT CASE WHEN event_name = 'sign_up' THEN user_id END) AS sign_up,
  COUNT(DISTINCT CASE WHEN event_name = 'activate' THEN user_id END) AS activate,
  COUNT(DISTINCT CASE WHEN event_name = 'purchase' THEN user_id END) AS purchase
FROM product_events
GROUP BY {col}
ORDER BY visit DESC;
"""

DAILY_TREND_SQL = """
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
"""


def run_queries(conn: sqlite3.Connection) -> dict:
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    funnel_rows = [dict(r) for r in cur.execute(FUNNEL_SQL).fetchall()]
    assert len(funnel_rows) == 4, f"Expected 4 funnel steps, got {len(funnel_rows)}"
    assert funnel_rows[0]["share_of_visitors_pct"] == 100.0
    assert funnel_rows[1]["share_of_visitors_pct"] == 46.0
    assert funnel_rows[2]["share_of_visitors_pct"] == 17.0
    assert funnel_rows[3]["share_of_visitors_pct"] == 11.0
    assert funnel_rows[2]["step_dropoff_pct"] == 63.0

    channels = [dict(r) for r in cur.execute(SEGMENT_SQL.format(col="channel")).fetchall()]
    devices = [dict(r) for r in cur.execute(SEGMENT_SQL.format(col="device")).fetchall()]
    daily_trend = [dict(r) for r in cur.execute(DAILY_TREND_SQL).fetchall()]
    total_events = cur.execute("SELECT COUNT(*) FROM product_events;").fetchone()[0]

    return {
        "meta": {
            "dataset": "Synthetic Demo Product Events (30-Day Window)",
            "total_events": total_events,
            "total_visitors": funnel_rows[0]["users"],
            "window_days": 30,
        },
        "sql": FUNNEL_SQL.strip(),
        "steps": funnel_rows,
        "dailyTrend": daily_trend,
        "segments": {
            "channel": channels,
            "device": devices,
        },
    }


def main() -> None:
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    try:
        seed_database(conn)
        payload = run_queries(conn)
    finally:
        conn.close()

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    print(f"Seeded {DB_PATH} and wrote {OUT_JSON}")
    for s in payload["steps"]:
        print(
            f"  {s['step']:10s} | users={s['users']:5d} | visitors={s['share_of_visitors_pct']:5.1f}% | dropoff={s['step_dropoff_pct']:5.1f}%"
        )


if __name__ == "__main__":
    main()
