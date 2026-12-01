# Buyer panel: FunnelScope (browser-local SQLite WASM funnel audit and A/B experimentation workbench)

**9 buy · 91 pass** (9% buy) out of 100 simulated buyers. Seed 440962, so the same cards can be dealt again.

These are simulated buyers, not customers. Use this to find objections and weak spots, then confirm the big ones with real people before you spend.

## By segment

| group | buyers | buy rate |
| --- | ---: | ---: |
| Fractional Growth Consultant / Analyst | 25 | 20% |
| Startup Founder / Head of Growth | 35 | 6% |
| Growth Product Manager | 40 | 5% |

## By buying behaviour

| group | buyers | buy rate |
| --- | ---: | ---: |
| ROI-driven buyer | 12 | 42% |
| Speed-first operator | 25 | 16% |
| Spreadsheet + AI substitute user | 20 | 0% |
| Privacy-conscious / compliance-bound | 18 | 0% |
| Incumbent-locked | 15 | 0% |
| One-off tool skeptic | 10 | 0% |

## By income

| group | buyers | buy rate |
| --- | ---: | ---: |
| $138,000 to $164,000 | 34 | 15% |
| under $138,000 | 32 | 9% |
| $164,000 and up | 34 | 3% |

## Why they pass

| reason | buyers | in their words |
| --- | ---: | --- |
| habit | 47 | "I already drop my Monday Stripe and Postgres exports into Claude or Google Sheets and use free sample-size calculators, so I don't see a reason to add another $49/month subscription." (P001) · "I'd run this once for a sprint audit—if InfoSec even let me—and then never open it again, so I'm not paying $49/month for shelfware. The Notion/Jira brief export fits my workflow, but I'd test the free first CSV at most and bounce." (P003) |
| trust | 25 | "Even with the browser-local SQLite WASM claim, I can't drop customer Stripe or Postgres CSVs into an unvetted Vercel web app under our compliance rules, and we already pay for PostHog or Mixpanel." (P002) · "The browser-local SQLite pitch is appealing for client NDAs, but I already query my own Stripe and Postgres CSVs before Monday planning and I cannot put unverified PLG benchmarks or black-box revenue projections in front of my clients." (P004) |
| need | 8 | "We already pay for PostHog or Mixpanel, so I can inspect funnel drop-offs directly without pulling and uploading CSVs. While the Notion/Jira experiment brief export sounds handy, a standalone CSV tool doesn't add enough over our existing analytics stack to justify $49/month." (P035) · "We already pay for PostHog and Mixpanel, so paying another $49 a month to manually export CSVs and re-upload them feels like an extra step rather than a faster workflow. The Notion and Jira brief export is nice, but I can pull funnel numbers out of our existing stack in five minutes without another subscription." (P043) |
| quality | 6 | "The $49/month price is an easy expense if it actually saves me 3-5 days waiting on our data team, but running SQLite in the browser sounds fragile for real SaaS exports. My Mixpanel and Postgres CSVs are messy and 200k+ rows, and I don't want to spend time pre-cleaning data just to watch a browser tab freeze." (P014) · "I'd gladly pay $49/month to skip a 3-to-5-day data-team ticket, but pitching browser-local SQLite with zero mention of row limits or messy-schema cleanup makes me think it'll stall on real production exports." (P023) |
| price | 5 | "I would run my Stripe or Postgres CSV through the free first upload before Monday sprint planning so I don't have to write raw SQL, then I'd stop before the $49/month kicks in. Paying a recurring monthly SaaS bill for a client-side CSV utility feels like overkill when I only need a quick check." (P027) · "I might test the free first CSV out of curiosity, but I'm not paying $49 every month for a static CSV utility when I can already drop exports into Claude or Google Sheets. Funnel audits are periodic for me, so a recurring subscription feels unnecessary." (P034) |

## Why they buy

| reason | buyers | in their words |
| --- | ---: | --- |
| convenience | 9 | "At $49/month I can expense it on my corporate card without asking anyone, and running client CSVs locally in browser SQLite without waiting on their data team saves me hours during week-one growth audits." (P005) · "At $49/month I can easily expense this, and getting Notion/Jira-ready experiment briefs with power calculations from a client CSV without writing raw SQL saves me hours every week. The browser-local SQLite setup also means I don't have to worry about uploading client event data to a third-party server." (P010) |

## What would flip a no

- If it connected directly to Stripe and Postgres on a Monday morning schedule and dropped the finished brief into Slack automatically, or cost under $19/mo.
- An open-source or downloadable local CLI/desktop app with zero network calls that our security team can audit, or a SOC 2 / enterprise security page.
- A one-time pay-per-audit option (or verifiable offline/open-source binary for InfoSec sign-off) instead of a monthly subscription.
- Published methodology and sample sizes behind the PLG benchmarks (segmented by ACV/vertical) plus a verifiable zero-network-call guarantee or open-source local runner.
- If it had a one-time or pay-per-use option (or lived inside my existing workflow without a recurring monthly bill) and proved it could merge Stripe revenue data with Postgres events faster than my Monday morning spreadsheet.
- Showing the exact sample sizes, industry/ACV segmentation, and editable formulas behind the PLG benchmarks and revenue recovery projections so I can audit and defend them to clients.
- Pay-per-use pricing (like $15-$20 per audit) instead of a monthly subscription, or live connectors to Mixpanel and Postgres that automate weekly funnel monitoring.
- An open-source or downloadable offline desktop/CLI version that infosec can audit, or a verified zero-network-call guarantee with compliance docs.
- If it pulled live data directly from Mixpanel or Postgres on a schedule without manual CSV exports, or sat around $15-$19/month as a dead-simple dedicated shortcut.
- An auditable open-source build or InfoSec-cleared offline desktop app proving zero network calls, with clear value over what PostHog and Mixpanel already compute.
- Seeing it cleanly ingest a messy 250k+ row Stripe/Postgres CSV in seconds without choking the browser, at closer to $19–$25/month.
- Show clear benchmarks and supported row/file-size limits proving it handles messy 200k+ row Mixpanel or Postgres CSVs in the browser without choking or manual pre-cleaning.

Buyers say they would buy **1.0 times** in the first month on average.

100 buyers gave all four price answers. Run founder-pricing's van_westendorp.py on the answers folder.
