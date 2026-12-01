# FunnelScope — Market Research Synthesis (`pm-market-research`)

## 1. Competitor Analysis (`competitor-analysis`)
| Tool | Core Strength | Gap / Pain Point | FunnelScope Differentiation |
| :--- | :--- | :--- | :--- |
| **Mixpanel** | Event funnel UI | No native SQLite/SQL editor or A/B sample-size + AOV ROI link | Unifies editable SQL + funnel + A/B ROI in one screen |
| **Amplitude** | Behavioral cohorts | Heavy setup, enterprise pricing, no inline experiment sizing | Zero-setup in-browser SQLite WASM + instant CSV upload |
| **PostHog** | All-in-one OS analytics | Complex UI for non-technical PMs; SQL & experiments live in separate tabs | Single-page diagnosis-to-experiment workflow |
| **Looker / Metabase** | Full SQL flexibility | No built-in funnel benchmarks, journey friction, or MDE calculator | Pairs raw SQL with PLG benchmarks and statistical power |
| **Heap** | Autocapture events | Black-box definitions; hard to audit exact `GROUP BY` logic | Transparent, copyable CTE SQL on every metric |

## 2. Customer Journey Map (`customer-journey-map`)
| Funnel Step | User Action | Moment of Truth / Friction | High-Leverage Opportunity |
| :--- | :--- | :--- | :--- |
| **Visit (100%)** | Lands from Organic, Paid, Direct, or Referral | Clarity of value prop in < 5 seconds | Match landing headline to channel intent |
| **Sign up (46%)** | Submits email / OAuth | Password & form friction; trust hesitation | Social OAuth + single-field email capture |
| **Activate (17%)** | Completes first core workflow | **63% drop-off:** blank dashboard + email verification interrupt | Guided 3-step checklist, sample workspace, deferred verification |
| **Purchase (11%)** | Upgrades / completes checkout | Perceived ROI vs. price | Usage-triggered upgrade prompt after aha-moment |

## 3. Behavioral User Segmentation (`user-segmentation`)
1. **Fast Evaluators (< 60 min to activate):** High-intent Organic/Referral desktop users who convert to Purchase at high rates once they see sample data.
2. **Stalled Signups (Signed up, never activated):** Largest segment (2,900 users / 63% of signups) blocked by blank-state paralysis and inbox-switching.
3. **Mobile Explorers (38% of traffic):** Browse on mobile, sign up, but defer activation due to complex desktop-first onboarding.
