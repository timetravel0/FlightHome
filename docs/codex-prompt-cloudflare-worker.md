# FlightHome v2.3 — Cloudflare Worker + Durable Object port

## Autonomy prompt for GPT Astra 6.3 (Codex), written 29 Dec 2026

Work in `timetravel0/FlightHome`. Create branch `cloudflare/worker-do` from
current `main` (v2.1.0, `fa819a4` when this prompt was written; the Avorio e
Corallo theme took v2.2.0 on branch `design/avorio-corallo` — if that branch
has been merged when you start, parity includes the theme and its Appearance
choice; verify the live head first and continue from whatever it is, never
regressing it).
Read `docs/PROGRESS.md`, `docs/v21/REPORT.md` and the README before starting.

### Why

FlightHome is a Python server (`app.py`: HTTP server, polling thread, SQLite
history) with a Render blueprint. Daniele has decided (29 Dec 2026) to move
it to Cloudflare as a **Worker + Durable Object**, **private behind
Cloudflare Access for his email only**, at `flighthome.hiddenbytes.dev`,
like his Home3D and Planner. A standard Worker runs JavaScript, so this is a
behaviour-parity port of the backend, not a config file. `radar.html` and
the v2.1.0 UI carry over; this round changes where the code runs, not what
the product does.

### Autonomy contract

- Fewest possible stops. Decisions below are pre-answered; where a detail is
  not covered, choose the option that keeps the product usable soonest,
  record it in `docs/PROGRESS.md`, and keep going.
- `docs/PROGRESS.md` stays the resumable state: update it every milestone
  with evidence, remaining work, and decisions this prompt did not
  pre-answer.
- Commit per milestone on `cloudflare/worker-do`, clean messages, never
  `[skip ci]` — Workers Builds honours that token and silently skips
  deploys, which has bitten this owner's other repos.
- Do not merge to `main`, do not open a PR, do not deploy, do not create the
  Worker, the custom domain or the Access application, and do not change
  repo visibility. Those are Daniele's dashboard steps, prepared exactly by
  you in M5. Promotion is his decision after his iPhone test; final status
  is **ready for Daniele's iPhone test**, never "live" or "done".
- No account, key, secret or spend may be created or assumed by you. If the
  free plan cannot run this within its limits, stop and report the measured
  numbers and the paid cost; do not silently design for a paid plan.
- Stop only for: (1) free-plan limits make parity impossible (report
  measurements); (2) a step needs Daniele's account, login, secret or
  money; (3) destructive or visibility-changing actions; (4) evidence
  contradicting this prompt. Everything else: decide, document, continue.
- Scope-cut order if time runs short, cut from the top: OpenSky full tracks,
  sessions export, replay, desktop-only polish. Never cut: provider budget
  guard, attribution, Access-ready closed-by-default config, parity tests,
  iPhone-viewport evidence.

## Parity contract — what must not change

Endpoints, same paths and response shapes as `app.py` today: `/health`,
`/data`, `/view`, `/search`, `/` (the UI), `/history/summary`,
`/history/business`, `/history/replay`, `/history/track`, `/track/full`,
`/history/export`, `/history/sessions-export`, `POST /location`.

Behaviour, as shipped in v2.1.0:

- adsb.fi primary for area polls and flight search; adsb.lol fallback only
  on failure, labelled as fallback, never merged into one snapshot.
- adsb.lol budget: hard 400 requests/day, last 50 reserved for explicit
  searches, charged before dispatch, persisted across restarts, resets
  00:00 UTC. Provider spacing at least 1.05 s; `Retry-After` honoured;
  per-provider backoff and circuit breaker.
- Adaptive polling: watched 30 s (the Render interval), unwatched over two
  minutes 300 s, never faster than 10 s. One poll serves all viewers.
- CPA closest-pass maths, arrival estimate with last-80-km slowdown,
  wrong-route withholding, ticket-number IATA/ICAO search with the
  four-lookup cap, HexDB route/aircraft enrichment with caching.
- History: scans, observations, flight sessions, external tracks; 30-day
  retention; Home Sky summary/business/replay; CSV/JSON exports with no
  observer coordinates by default.
- UI: the v2.1.0 screens, states, design system, attribution and source/
  quota line, unchanged in look and wording except the version badge,
  which becomes **v2.3.0** in badge, Settings and `/health`.
- Privacy: no observer coordinates in the repo, fixtures, logs or exports.
  Coordinates arrive only as Worker secrets set by Daniele
  (`FLIGHTHOME_LAT`, `FLIGHTHOME_LON`, optional `OPENSKY_CLIENT_ID` /
  `OPENSKY_CLIENT_SECRET`), or from browser GPS at runtime as today.

The Python app stays in the repo untouched as the local/terminal route and
the parity reference; `render.yaml` stays until Daniele decides cutover.
README documents both routes and says which is which.

## Architecture, pre-answered

- Plain JavaScript modules under `src/` (no build step beyond Wrangler),
  `wrangler.jsonc` at repo root: Worker name `flighthome`,
  `main: src/index.js`, current compatibility date, custom domain
  `flighthome.hiddenbytes.dev` declared as a route, **`workers_dev: false`
  and preview URLs disabled** so there is no public window before Access
  exists.
- One Durable Object class (SQLite-backed storage) owns all mutable state:
  observer/view, latest snapshot, provider health and budget counters,
  history tables. Its **alarm** replaces the Python polling thread:
  watched/unwatched intervals as above, viewer presence from `/data`
  heartbeat timestamps, snapshot precomputed in the alarm so `/data` serves
  stored JSON with minimal per-request work.
- `radar.html` served as a static asset (or embedded, your choice,
  documented) with the same security headers spirit as the Python server;
  API routes handled by the Worker/DO.
- Tests with `node --test`: unit parity for CPA/arrival/search-plan/budget
  using golden fixtures generated from the current Python code on fixed
  inputs (commit the generator or the fixtures with provenance), provider
  failover with mocked fetch, DO alarm/budget persistence via Miniflare if
  available in the environment. `npx wrangler deploy --dry-run` must pass;
  `wrangler dev` local end-to-end against real adsb.fi is the live proof
  available to you — you cannot deploy, so say exactly that in the report.

## Milestones and gates

- **M0 — Limits spike + parity inventory.** Verify current Cloudflare free
  plan limits that bind this design (Worker requests/day, CPU time per
  request and per alarm, Durable Object SQLite storage/rows, alarm
  frequency, subrequests) from official docs, dated in PROGRESS. Estimate
  FlightHome's daily load watched/unwatched and per-request CPU from the
  v2.1.0 numbers; design so `/data` is a stored-JSON read. **Stop and
  report** if parity needs a paid plan, with measurements. Inventory every
  endpoint, table and behaviour above against `app.py` so nothing is
  silently dropped; anything you propose dropping goes through the cut
  order, declared.
- **M1 — Skeleton.** `wrangler.jsonc` (closed by default as above), Worker
  serving the UI and `/health` with v2.3.0, DO class with migration,
  dry-run deploy green, local dev screenshot at iPhone viewport.
- **M2 — Feed.** Providers, budget guard, spacing/backoff/circuit breaker,
  alarm polling with adaptive intervals, `/data`, `/view`, `POST /location`,
  `/search` with ticket aliasing. Mocked-failover and budget tests green;
  live local run: real area poll and a real ticket-number search, source
  line honest.
- **M3 — History.** DO SQLite tables, retention, Home Sky summary/business/
  replay, exports without coordinates by default, HexDB enrichment cache,
  OpenSky tracks behind optional secrets (first cut candidate). Parity
  fixtures for summary maths.
- **M4 — UI parity walk.** Every screen and designed state end to end at
  390×844 and one smaller size against local dev with real data;
  before/after against v2.1.0 evidence, contact sheet inspected,
  `tools/ui_audit.py` still clean or its JS successor equivalent. Chromium
  evidence labelled as such, never claimed as iPhone behaviour.
- **M5 — Handover.** `docs/cloudflare.md` with Daniele's exact dashboard
  steps in order: connect the Git repo in Workers Builds (production branch
  `main`, root `/`, deploy command `npx wrangler deploy`), create the Access
  application for `flighthome.hiddenbytes.dev` with a policy for his email
  only **before** the domain serves anything public, set the secrets, then
  verify signed-out requests get the Access redirect and the badge reads
  v2.3.0. Include the request/CPU maths against free-plan limits, what
  happens at each limit, and the rollback (Render blueprint untouched).
  Update README and `docs/PROGRESS.md`; report residuals and a three-minute
  iPhone test script.

## Definition of done

Worker + Durable Object port at behaviour parity with v2.1.0, proven by
golden-fixture tests and a live local run; closed-by-default config so
nothing is public before Access; exact dashboard steps written for Daniele;
free-plan maths measured, not assumed; Python route intact as fallback;
residuals declared, including anything cut. Final word: **ready for
Daniele's iPhone test** once he has connected, protected and deployed it —
with the exact version, v2.3.0.
