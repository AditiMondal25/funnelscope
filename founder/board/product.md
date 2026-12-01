# Product lens
Score: 6 | Vote: FUND IF

## What is strong
- **Starts from a sharp customer moment:** The Product lens likes that this begins with a concrete five-minute experience—dropping an event CSV and walking away with a funnel diagnosis and experiment brief—rather than asking users to instrument an SDK or wait on a data team.
- **Eliminates the biggest onboarding seam:** Running `sql.js` WASM locally in the browser means user data never leaves the machine, bypassing security reviews, warehouse credentials, and setup friction.
- **Closes the loop on a single job:** Connecting raw event data to drop-off diagnosis, benchmark context, sample-size math, and a ready-to-share Markdown brief gives the user a complete outcome in one session.

## What would kill it (the top 3, most dangerous first)
1. **The CSV-mapping seam breaks in the first five minutes:** The entire promise rests on dropping in *any* product-event CSV and getting an instant answer. Real exports have messy timestamps, inconsistent user IDs, and large row counts that can stall a browser tab; if the Column & Event Mapper feels tedious or chokes on real data, the magic dies before minute two.
2. **Feature sprawl instead of one brilliant thing:** The pitch bundles editable SQL, funnel conversion, daily activation trends, segment comparison, PLG benchmarks, power calculations, AOV revenue projections, and Markdown export. Trying to be both a SQL IDE and a no-code PM workbench risks compromising simplicity and craft for everyone.
3. **A dead-end handoff after export:** The experience stops at a static Markdown file. Once the user pastes that brief into Jira or hands it to an engineering team using PostHog or Amplitude, FunnelScope has no natural second visit and risks becoming a one-off utility.

## The questions I would ask the founder
- If you had to cut half the features to make one thing extraordinary, what is the *one* thing FunnelScope does—is it the instant funnel diagnosis, the editable SQL workbench, or the experiment brief?
- Who is the primary user in the interface: a PM who wants answers without touching SQL, or a growth analyst who wants a local SQL IDE?
- What happens in the first five minutes when someone drops a messy 500k-row CSV from Segment, Amplitude, or Stripe—where does the mapper or browser performance break?
- Why does a user come back next week after exporting their first Markdown brief?

## If FUND IF: the conditions
- **Simplify the default path:** Hide raw SQL editing and secondary widgets behind an advanced toggle so the core CSV-to-experiment-brief flow feels effortless and requires one clear sentence to explain.
- **Prove the five-minute seam on real data:** Watch at least 10 target PMs or founders drop their own messy CSVs into the live app and reach a valid experiment brief in under five minutes without manual hand-holding or browser crashes.
- **Establish a repeat-use loop:** Identify and validate why a team returns weekly or monthly (such as saved mapping presets and snapshot-over-snapshot comparisons) rather than churning after one export.
