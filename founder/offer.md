# FunnelScope — Grand Slam Offer (`founder/offer.md`)

> Built from `founder/idea.md` and `founder/competitors.md` using the Offers lens. Note: `founder/panel/results.md` and `founder/numbers.json` have not been generated yet; re-test with `/founder-consumer --quick` and `/founder-cfo` next.

---

## 1. The Problem List (18 Buyer Obstacles)

### Before Buying (Doubt, Price, Effort to Switch)
1. "I have to wait 2–4 weeks for engineering to instrument an SDK before I see a single funnel."
2. "Enterprise analytics tools (Heap, Amplitude, Mixpanel) jump to \$15k–\$24k/yr once our events scale."
3. "My team already has raw events in Postgres/Stripe/GA4—I don't want another data silo."
4. "I'm worried about sending sensitive user-level CSVs to a third-party cloud."
5. "I don't know SQL well enough to write window-function funnel CTEs from scratch."

### During Use (Waiting, Learning, Inconvenience)
6. "My exported CSV columns aren't named `user_id` and `event_name`."
7. "The UI in Mixpanel/PostHog feels overwhelming when I just want one conversion answer."
8. "I see a 37% activation rate, but I have no idea if that's normal or broken for PLG."
9. "I don't know if this drop-off is across everyone or just Mobile / Paid Social."
10. "A 30-day average hides whether a drop-off started after Tuesday's deploy."
11. "Once I find the drop-off, I still have to leave the tool to calculate A/B sample size."
12. "I don't know how to translate a conversion lift into monthly dollar impact for my CFO."

### After (Does It Last, What If It Fails?)
13. "I can't easily convince engineering/leadership in sprint planning without showing the exact SQL."
14. "Writing up 3 A/B test hypotheses with primary and guardrail metrics takes me 2 hours."
15. "If I edit the SQL query and break it, I'm stuck."
16. "I need to share the funnel table in Excel/Sheets with my CEO."
17. "What if my team runs an underpowered A/B test and wastes 3 weeks?"
18. "What if I pay for a tool and my team doesn't actually use it?"

---

## 2. Solutions Trimmed & Stacked (Value 1–5 vs. Cost 1–5)

| Problem # | Solution | Value (1–5) | Delivery Cost (1–5) | Keep? |
| :--- | :--- | :---: | :---: | :---: |
| 1, 3, 4 | **Client-side SQLite WASM** (zero SDK, data never leaves browser) | 5 | 1 | **Yes** |
| 5, 13, 15 | **Editable SQL Workbench + Schema Pills + Reset SQL** | 5 | 1 | **Yes** |
| 6 | **Interactive CSV Column & Event Mapper** | 5 | 1 | **Yes** |
| 8 | **PLG Benchmark Overlay** (`38%` sign up, `48%` activate, `58%` purchase) | 4 | 1 | **Yes** |
| 9, 10 | **Side-by-Side Segment Comparison + 30-Day Daily Sparkline** | 4 | 1 | **Yes** |
| 11, 12, 17 | **Built-in 80%-Power Sample Size & AOV Revenue Estimator** | 5 | 1 | **Yes** |
| 14, 16 | **1-Click Copy PM Experiment Brief (Markdown) + Export CSV** | 5 | 1 | **Yes** |
| 18 | **5-Minute First-Insight Guarantee** | 5 | 1 | **Yes** |
| — | *Cut:* Live 1-on-1 analyst consulting on every free account | 4 | 5 | **No** (too expensive) |

---

## 3. The Offer Stack

- **Offer Name:** **The 5-Minute Funnel Fix Kit**
- **The Core (Outcome-Focused):** Drop any product-event CSV into FunnelScope, isolate your #1 revenue-leaking funnel step in live SQL, and walk into sprint planning with 3 statistically-powered, AOV-priced A/B tests in under 5 minutes—with zero SDK setup and 100% browser-local privacy.
- **Bonus 1 — Plug-and-Play CSV Column & Event Mapper:** Works with any Stripe, Mixpanel, GA4, or Postgres export—no data-engineering cleanup required. *(Kills "my columns don't match")*
- **Bonus 2 — 1-Click Sprint-Ready PM Brief:** Copies a formatted Markdown report (Funnel Table + Bottleneck + SQL + 3 A/B Tests + Sample Size + Monthly Revenue ROI) straight into Notion, Jira, or Slack. *(Kills "takes 2 hours to write up")*
- **Bonus 3 — PLG Benchmark & Velocity SQL Pack:** Pre-loaded `Time-to-Activate Buckets` SQL, 30-day daily activation sparkline, and industry median markers. *(Kills "is 37% actually bad?")*
- **The Guarantee:** **5-Minute First-Insight Guarantee.** If you load a valid event CSV and cannot pinpoint your steepest funnel drop-off and export a sized A/B test brief in under 5 minutes, you pay \$0 (or 100% refund within 30 days on paid plans, no questions asked). *CFO check:* Marginal cost of client-side WASM execution is ~\$0.
- **Urgency & Scarcity:** Founding Cohort access (all 3 bonuses unlocked free for early adopters while in public beta). *No fake countdowns.*

---

## 4. Value Equation Score (1–10)

| Dimension | Before (Product Only) | After (Grand Slam Offer) | What Moved the Score |
| :--- | :---: | :---: | :--- |
| **Dream Outcome** | 6 | **9** | Ties SQL drop-off directly to projected monthly \$ recovered via AOV |
| **Perceived Likelihood** | 4 | **8** | Live SQL transparency + PLG benchmarks + 5-Minute Guarantee |
| **Time Delay** | 7 (days/weeks for SDK) | **9** (under 5 min) | Instant CSV drop-in + SQLite WASM in-browser |
| **Effort & Sacrifice** | 6 (SQL/taxonomy lift) | **9** (near zero) | Column Mapper + Schema Pills + 1-Click PM Brief |

---

## 5. Next Step
- Re-test this offer against 20–100 simulated buyers with `/founder-consumer --quick` and validate pricing/margins with `/founder-cfo`.
