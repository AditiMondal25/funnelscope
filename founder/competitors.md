# FunnelScope — Competitive Landscape & Gap Analysis

> Compiled from public sources on 2026-12-02 per `/founder-competitors`.

## 1. Competitor Table (Direct, Indirect & Substitutes)

| Name | Type | URL | Comparable Price | What It Sells | Rating |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Mixpanel** | Direct | [mixpanel.com/pricing](https://mixpanel.com/pricing/) | Free (1M events/mo); Growth usage-based | Event funnels, cohorts, replays | 4.5/5 (G2) |
| **Amplitude** | Direct | [amplitude.com/pricing](https://amplitude.com/pricing) | Free (50K MTUs); Plus $49/mo+ | Behavioral analytics & experimentation | 4.5/5 (G2) |
| **PostHog** | Direct | [posthog.com/pricing](https://posthog.com/pricing) | Free allowance; usage-based | All-in-one analytics, flags, A/B | 4.5/5 (G2) |
| **Heap** | Direct | [heap.io](https://www.heap.io/) | 10K sessions free; Basic ~$24,000/yr | Autocapture analytics & heatmaps | 4.3–4.4/5 (G2) |
| **Statsig** | Direct | [statsig.com/pricing](https://www.statsig.com/pricing) | Free tier; Pro ~$150/mo+ | Feature flags, A/B stats, analytics | 4.7+/5 (G2) |
| **June.so** | Direct | [june.so](https://www.june.so/) | Free startup tier; usage-based | Plug-and-play B2B SaaS analytics | 4.6–4.8/5 (G2) |
| **Metabase** | Indirect | [metabase.com/pricing](https://www.metabase.com/pricing/) | $0 self-hosted; Enterprise ~$15,000+/yr | Visual SQL & BI dashboards | 4.5/5 (G2) |
| **SQL + Sheets + Evan Miller** | Substitute | [evanmiller.org](https://www.evanmiller.org/ab-testing/sample-size.html) | $0 (analyst hours) | Manual SQL + spreadsheet + A/B math | N/A |

## 2. Price Range (Comparable Entry Paid Tier)
- **Lowest:** $0 (Metabase OSS, DIY SQL + Sheets, or free tiers of PostHog / Mixpanel / Amplitude)
- **Median:** ~$49–$150/month (Amplitude Plus $49/mo, Statsig Pro ~$150/mo)
- **Highest:** ~$15,000–$24,000/year (Metabase Enterprise ~$15k/yr, Heap Basic ~$24k/yr annual contract)

## 3. Positioning Map

```text
                Zero-Setup / Instant CSV & In-Browser
                                  ▲
                                  │
         FunnelScope              │         June.so
      (SQL + Funnel + A/B ROI)    │      (B2B plug-and-play)
                                  │
  Simple / Focused ───────────────┼───────────────────────▶ Heavy / All-in-One Suite
                                  │
       DIY SQL + Sheets           │   Mixpanel    Amplitude
                                  │   Metabase    PostHog / Statsig
                                  │               Heap
                                  ▼
                Requires SDK / Warehouse Setup & Contracts
```

## 4. Ranked Customer Complaints (Public G2 / Review Themes)

1. **Steep Learning Curve & UI Intimidation (Mixpanel, Amplitude, PostHog, Heap, Statsig):**
   - Non-technical PMs and marketers find complex filters, multi-step reports, and sprawling all-in-one suites overwhelming ([G2 Mixpanel](https://www.g2.com/products/mixpanel/reviews), [G2 PostHog](https://www.g2.com/products/posthog/reviews), [G2 Amplitude](https://www.g2.com/products/amplitude-analytics/reviews)).
2. **Pricing Escalation & Annual Lock-In (Heap, Mixpanel, Amplitude, Metabase):**
   - Free tiers are great, but scaling events/MTUs or upgrading to paid tiers triggers sudden jumps (~$24,000/yr at Heap, steep Growth jumps at Mixpanel/Amplitude, ~$15,000/yr at Metabase Enterprise).
3. **Complex Initial Setup & Messy Event Taxonomy (PostHog, Mixpanel, Amplitude):**
   - Teams must configure SDKs, reverse proxies, and strict event naming conventions before seeing their first funnel insight ([G2 PostHog](https://www.g2.com/products/posthog/reviews)).
4. **Slow Queries / Performance Lag on Heavy Datasets (Heap, Metabase, Mixpanel):**
   - Autocapture overload or slow underlying warehouses cause dashboard refresh lag.

## 5. The Gap FunnelScope Can Own
**Nobody serves the "5-minute, zero-SDK, SQL-transparent diagnosis-to-experiment" workflow.**
- Enterprise suites (Amplitude, Heap, PostHog, Mixpanel) require SDK instrumentation, event governance, and steep scaling bills before you can answer a single funnel question.
- BI tools (Metabase) give you raw SQL, but lack funnel drop-off diagnostics, PLG benchmarks, journey friction context, and A/B sample-size + revenue ROI sizing.
- **FunnelScope's Ownable Wedge:** Upload any CSV (or query live in-browser SQLite WASM), immediately see the steepest funnel drop-off flagged against PLG benchmarks, and convert that finding into 3 statistically-powered, AOV-priced A/B tests — with **$0 SDK setup** and **zero data lock-in**.

## 6. Biggest Threat
**PostHog** or **Amplitude** could copy this fastest by adding a "Drop a CSV / Instant Funnel Sandbox" mode to their free tier as a top-of-funnel acquisition wedge.
