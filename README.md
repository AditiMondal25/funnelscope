<a id="readme-top"></a>

[![Vite][Vite-shield]][Vite-url]
[![React][React-shield]][React-url]
[![TypeScript][TypeScript-shield]][TypeScript-url]
[![SQLite][SQLite-shield]][SQLite-url]
[![Vercel][Vercel-shield]][Vercel-url]

<!-- PROJECT HEADER -->
<br />
<div align="center">
  <h2 align="center">FunnelScope</h2>

  <p align="center">
    Browser-local SQLite WASM funnel analytics, drop-off diagnostics, and A/B test revenue sizing.
    <br />
    <a href="https://funnelscope-flame.vercel.app"><strong>View Live Demo »</strong></a>
    <br />
    <br />
    <a href="#getting-started">Getting Started</a>
    &middot;
    <a href="#usage">SQL &amp; Funnel Walkthrough</a>
    &middot;
    <a href="#roadmap">Roadmap</a>
  </p>
</div>

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
      </ul>
    </li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

<!-- ABOUT THE PROJECT -->
## About The Project

[![FunnelScope Interactive Walkthrough](./funnelscope-preview.gif)](https://funnelscope-flame.vercel.app)

> **Live App:** [funnelscope-flame.vercel.app](https://funnelscope-flame.vercel.app) &middot; **Full 1080p Video:** [funnelscope-promo.mp4](./funnelscope-promo.mp4)

**FunnelScope** ([funnelscope-flame.vercel.app](https://funnelscope-flame.vercel.app)) demonstrates self-serve product analytics: querying raw product events in SQL, locating the steepest funnel drop-off, and turning the finding into statistically-powered A/B test proposals—all inside the browser with zero SDK setup.

### Key Findings (30-Day Open E-Commerce Event Dataset, n = 10,000 Visitors)

| Funnel Step | Users | Share of Visitors | Step Conversion | Step Drop-off |
| :--- | ---: | ---: | ---: | ---: |
| **Visit** | 10,000 | 100.0% | 100.0% | 0.0% |
| **Sign up** | 4,600 | 46.0% | 46.0% | 54.0% |
| **Activate** | 1,700 | 17.0% | 37.0% | **-63.0%** |
| **Purchase** | 1,100 | 11.0% | 64.7% | 35.3% |

* **Highest-Leverage Bottleneck:** `Sign up → Activate` loses **63.0%** of signed-up users (2,900 accounts).
* **3 Queued A/B Tests:**
  1. *Guided 3-step first-value checklist* (+20% MDE, n = 1,410/arm, ~19 days)
  2. *Pre-populated sample workspace on signup* (+15% MDE, n = 2,470/arm, ~33 days)
  3. *Defer email verification until first action* (+12% MDE, n = 3,820/arm, ~50 days)

### Core Capabilities

* **Live In-Browser SQLite WASM Workbench (`sql.js`):** Edit and run real SQL queries against `product_events` (17,400 rows) with clickable schema column pills and presets (`30-Day Funnel CTE`, `By Acquisition Channel`, `By Device Type`, `Time-to-Activate Buckets`).
* **Flexible CSV Column & Event Mapper:** Upload any Stripe, Mixpanel, GA4, or Postgres CSV and map columns/events client-side—your data never leaves your browser.
* **Side-by-Side Segment Comparison & PLG Benchmarks:** Overlay any two segments (e.g., `Desktop` vs. `Mobile`) with step-level delta badges and industry median markers.
* **80%-Power Sample Size & AOV Revenue Estimator:** Simulate activation lift on the funnel bars and calculate monthly revenue recovery at any Average Order Value (AOV).
* **1-Click PM Experiment Brief Export:** Copy a Notion/Jira-ready Markdown brief or export the funnel table as CSV.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

* [![React][React-shield]][React-url]
* [![TypeScript][TypeScript-shield]][TypeScript-url]
* [![Vite][Vite-shield]][Vite-url]
* [![SQLite][SQLite-shield]][SQLite-url]
* [![Python][Python-shield]][Python-url]
* [![Vercel][Vercel-shield]][Vercel-url]

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- GETTING STARTED -->
## Getting Started

Run FunnelScope locally to inspect the SQLite data pipeline, run the self-check suite, or customize the dashboard.

### Prerequisites

* **Node.js** >= 20 and **npm** >= 10
* **Python 3** (optional, to regenerate `data/funnelscope.db` and `src/data/funnelData.json`)

### Installation

1. Clone the repository and navigate to the project folder:
   ```sh
   cd funnelscope
   ```
2. Install npm dependencies:
   ```sh
   npm install
   ```
3. (Optional) Re-seed the SQLite database and recompute `src/data/funnelData.json`:
   ```sh
   python3 scripts/run_funnel_sql.py
   ```
4. Run the assert-based self-check (`sql.js` funnel & velocity verification):
   ```sh
   npm test
   ```
5. Start the local dev server or build for production:
   ```sh
   npm run dev
   npm run build
   ```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- USAGE EXAMPLES -->
## Usage

### Core Funnel CTE Query

```sql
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
  users,
  ROUND(100.0 * users / total_visitors, 1) AS share_of_visitors_pct,
  ROUND(100.0 * (prev_step_users - users) / prev_step_users, 1) AS step_dropoff_pct
FROM with_prev
ORDER BY step_order;
```

### Project Artifacts & Strategy Docs

* [docs/PM_DISCOVERY_AND_ICP.md](docs/PM_DISCOVERY_AND_ICP.md) — SEO naming, ICP, ideation, and reusable SQL prompt
* [docs/PM_MARKET_RESEARCH.md](docs/PM_MARKET_RESEARCH.md) — Competitor gap matrix, customer journey map, and behavioral segments
* [founder/board.md](founder/board.md) — 3-lens board review (Offers, Monopoly, Product)
* [founder/competitors.md](founder/competitors.md) — Public competitor & review synthesis
* [founder/offer.md](founder/offer.md) — Value Equation & Grand Slam Offer stack
* [founder/panel/results.md](founder/panel/results.md) — 100-buyer simulated consumer panel results

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ROADMAP -->
## Roadmap

Informed by the `/founder-board` review and `/founder-consumer` 100-buyer panel:

- [x] Browser-local `sql.js` SQLite WASM workbench & editable queries
- [x] Flexible CSV Column & Event Mapper modal
- [x] PLG Benchmark overlay, side-by-side segment comparison & 30-day daily sparkline
- [x] 80%-power sample-size & AOV revenue estimator + 1-click Markdown PM brief
- [ ] Saved CSV mapping presets & snapshot-over-snapshot before/after experiment tracking
- [ ] Advanced-mode toggle (hide raw SQL by default for non-technical PMs)
- [ ] Pay-per-audit / consultant workflow tuned for Fractional Growth Consultants

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTRIBUTING -->
## Contributing

Contributions are welcome. Fork the repo, create a feature branch (`git checkout -b feature/amazing-feature`), commit your changes, and open a Pull Request. Please ensure `npm test` and `npm run build` pass before submitting.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- LICENSE -->
## License

Distributed under the MIT License.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ACKNOWLEDGMENTS -->
## Acknowledgments

* [Best-README-Template](https://github.com/othneildrew/Best-README-Template)
* [sql.js (SQLite compiled to WebAssembly)](https://sql.js.org/)
* [Lucide Icons](https://lucide.dev/)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
[React-shield]: https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[React-url]: https://react.dev/
[TypeScript-shield]: https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://www.typescriptlang.org/
[Vite-shield]: https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white
[Vite-url]: https://vite.dev/
[SQLite-shield]: https://img.shields.io/badge/SQLite_WASM-sql.js-003B57?style=for-the-badge&logo=sqlite&logoColor=white
[SQLite-url]: https://sql.js.org/
[Python-shield]: https://img.shields.io/badge/Python-3-3776AB?style=for-the-badge&logo=python&logoColor=white
[Python-url]: https://www.python.org/
[Vercel-shield]: https://img.shields.io/badge/Hosted_on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white
[Vercel-url]: https://funnelscope-flame.vercel.app
