# FunnelScope — Product Discovery, ICP, Prompt & SEO Brief

## 1. SEO-Optimized Naming & Positioning (`claude-seo`)
- **Selected Name:** **FunnelScope**
- **Primary Keyword Target:** `SQL funnel analysis`, `signup funnel dashboard`, `conversion drop-off`
- **Title Tag:** `FunnelScope — SQL Funnel Analytics & Drop-Off Experimentation`
- **Technical & GEO Readiness:** Includes semantic HTML landmarks, Schema.org `WebApplication` JSON-LD, OpenGraph/Twitter tags, `robots.txt` (with AI crawler allowances for `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`), `sitemap.xml`, and `llms.txt`.

## 2. Ideal Customer Profile (`ideal-customer-profile`)
- **Primary Persona:** Growth Product Manager / Product Lead at a Series A–C PLG or E-commerce SaaS company (20–250 employees).
- **Primary JTBD:** Query raw product-event tables directly in SQL, pinpoint the highest-leverage funnel drop-off without waiting on an analyst queue, and turn findings into statistically-powered A/B test hypotheses.
- **Top Pain Points:**
  1. Waiting 3–5 days for data-team ticket turnaround on basic funnel cuts.
  2. Vanity top-of-funnel metrics masking massive post-signup activation leakage.
  3. Launching A/B tests without sample-size or MDE discipline.

## 3. Initial Product Ideation (`brainstorm-ideas-new`)
Top 5 prioritized ideas across PM, Designer, and Engineer viewpoints:
1. **Live SQL-Backed Funnel Bar Chart** — Highlight the steepest step-to-step drop-off (`Sign up -> Activate`, -63.0%) in high-contrast alert red.
2. **Copyable Production SQL Drawer** — Show the exact `WITH ... GROUP BY event_name` CTE query so any stakeholder can audit or fork it.
3. **Channel & Device Segment Slicer** — Pre-aggregated SQL breakdowns by acquisition channel and device.
4. **3 Queued A/B Test Proposals** — Structured with Hypothesis, Primary Metric, Guardrail Metric, and Sample Size.
5. **Interactive Sample-Size & Duration Calculator** — Two-proportion z-test estimator using the real 4,600 monthly signups baseline (`153 signups/day`).

## 4. Reusable SQL-to-Experiment Prompt (`prompt-master`)
```text
Act as a Staff Product Analyst. Given a product_events table with columns (user_id, event_name, event_timestamp, channel, device), write a single SQLite/PostgreSQL CTE query that computes unique users per funnel step (visit -> sign_up -> activate -> purchase) over the last 30 days, share of visitors, and step-to-step drop-off percentage. Identify the single step with the highest relative drop-off and propose 3 A/B test experiments, each with a falsifiable hypothesis, primary metric, guardrail metric, and required sample size per arm at 80% power and alpha = 0.05.
```
- **Target:** Claude / Gemini / SQL-capable LLM
- **Optimization:** Grounded schema, explicit CTE output contract, and statistical power parameters (80% power, α = 0.05) prevent vague recommendations.
