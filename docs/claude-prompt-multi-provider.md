# FlightHome multi-provider feed — autonomy prompt for Claude

Work in `timetravel0/FlightHome` on branch `redesign/reel-ui`, continuing from
v2.0.0 (head `2437a43` when this prompt was written; verify the live head first
and continue from whatever it is, never regressing it). Read
`docs/redesign-reel-ui/REPORT.md` before starting: its residuals are your
starting point, not background reading.

## Residuals first

1. **The polling quota problem (the reason for this prompt).** adsb.lol allows
   500 requests/day per address without a key. The Render blueprint polls every
   30 seconds around the clock: 2,880/day. The quota dies after roughly four
   hours and the map, history and flight search stop updating for the rest of
   the day. Locally the 15-second default burns about 480 requests in two
   hours. Flight search also spends from the same quota, up to four lookups
   per query (`search_plan`/`search_aircraft` in `app.py`).
2. OpenSky track cache: `fetch_opensky_track` uses an undefined `first_seen`
   when saving its cache, so tracks fail once credentials are set.
3. Terminal mode: `show()` uses `shutil` without importing it and stops at
   the first list.

## Decision already taken by Daniele (28 Dec 2026)

Multi-provider, with **adsb.fi as the primary polling source**, adsb.lol as
fallback and search reserve, OpenSky unchanged for tracks. Do not re-litigate
this; do verify it against reality at M0 and stop if reality contradicts it.

Provider facts as checked 28 Dec 2026 (re-verify at M0, terms change):

- **adsb.fi open data** (`https://opendata.adsb.fi/api/`, docs at
  github.com/adsbfi/opendata): public endpoints, no key, rate limit
  1 request/second, no declared daily cap, personal non-commercial use only,
  attribution required, provided as-is. Radius search endpoint shape
  `/v3/lat/{lat}/lon/{lon}/dist/{nm}`, max 250 NM; responses compatible with
  the ADS-B Exchange v2 / readsb format FlightHome already parses (`ac` list).
- **adsb.lol**: 500 requests/day per IP without a key, 1,000/day with a free
  adhoc key, 7,200/day for feeders. ODbL. Over quota returns 429 with
  `Retry-After`.
- **airplanes.live** now requires prior approval / paid plans: do not use it.
- No provider is to be used to evade another's limits. Rotation tricks, IP
  games and quota circumvention are out. Each provider is paced and budgeted
  on its own terms.

## Design, pre-answered

- **Provider abstraction.** One internal interface for "aircraft near a point"
  and, if adsb.fi's verified endpoints support it, "look up callsign /
  registration / hex". Normalise payload differences at the boundary; the rest
  of `app.py` (CPA, history, snapshot, UI) must not care which provider
  answered, except that the snapshot records which one did.
- **Primary/fallback.** Poll adsb.fi. Fall back to adsb.lol only when adsb.fi
  fails (timeout, 5xx, 429, malformed payload), with a circuit breaker: after
  a failure, do not retry the primary more often than once a minute, and
  return to it automatically when it recovers. A fallback answer is labelled
  as such in the snapshot and UI source line; never present fallback data as
  primary, and never merge two providers' aircraft into one snapshot.
- **adsb.lol budget guard.** Self-imposed hard budget, default 400
  requests/day (below the 500 limit, leaving margin), of which the last 50
  are reserved for explicit user flight searches. The counter persists in the
  existing SQLite database so a restart does not reset it, resets at 00:00
  UTC, and is visible in Settings (used / budget / remaining, per provider
  request counts for the day). When the polling share is exhausted, polling
  fallback stops and the UI says so plainly; search may still spend its
  reserve. An optional `ADSB_LOL_API_KEY` env var may raise the budget if
  Daniele ever gets a key, but no key, account or spend is required by this
  work and none may be created.
- **Adaptive polling.** The page already talks to the server; add a viewer
  heartbeat. While at least one viewer is present, poll at the configured
  interval (`--intervallo`, 30s on Render, 15s local default). With no viewer
  for over two minutes, slow to one poll every 300 seconds so history keeps a
  coarse thread without burning quota; history sampling follows the poll, and
  the report must state this trade-off plainly. One server-side poll serves
  all viewers (already true; keep it true). Never poll any provider faster
  than once per 10 seconds regardless of viewer count or configuration.
- **Good-citizen behaviour.** Descriptive `User-Agent` naming FlightHome and
  the repo, honour `Retry-After`, exponential backoff per provider (existing
  429 logic generalises, it does not get deleted), attribution for adsb.fi,
  adsb.lol and OpenStreetMap visible in the UI and README, terms of each
  provider summarised in the README with the date checked.
- **Search.** Prefer adsb.fi lookups if M0 verifies compatible
  callsign/reg/hex endpoints live; otherwise keep search on adsb.lol under
  the budget reserve. Either way the four-lookup cap and the IATA/ICAO alias
  behaviour from v2.0.0 stay, and a rate-limited search keeps its designed
  state instead of a raw error.

## Milestones and gates

- **M0 — Verify before building.** Re-read adsb.fi's official docs/terms and
  adsb.lol's limits live; record what they say today. Then measure coverage:
  same minute, same centre and radius over London, count aircraft from
  adsb.fi and adsb.lol and compare callsign overlap. **Stop and report
  instead of switching** if adsb.fi's terms prohibit this use, its endpoint
  shape differs materially from the above, or it returns under 70% of
  adsb.lol's aircraft in that comparison. Report the numbers either way.
- **M1 — Provider abstraction + fixtures.** Record real sample payloads from
  both providers (trimmed, no observer coordinates) as test fixtures; unit
  tests prove both normalise to the same internal shape, including missing
  registration/type fields.
- **M2 — adsb.fi primary, adsb.lol fallback.** Failover proven by tests with
  simulated timeout, 500, 429 and malformed JSON, plus one live run where
  the primary is forced off by configuration and the UI source line shows
  the fallback honestly.
- **M3 — Adaptive polling, budget guard, source/quota UI.** Fake-clock tests
  for watched/unwatched intervals, budget exhaustion, reserve protection and
  UTC reset; Settings shows provider, freshness and today's counts. Screenshot
  at iPhone viewport, day and night.
- **M4 — Live end-to-end + report.** Real data, real flight-number search,
  closest-pass sanity as in the v2.0.0 report. Update
  `docs/redesign-reel-ui/REPORT.md` (or a successor report it links to) with
  the request-rate maths before/after: watched, unwatched and worst-case
  fallback day, per provider, against each provider's stated limit. Bump the
  version to **v2.1.0** everywhere the badge and `/health` read it from.
- **M5 — Residual bugs.** Fix the OpenSky `first_seen` cache bug and the
  terminal-mode `shutil` import, each with a test that fails before and
  passes after. Keep these commits separate from the provider work.

Commit per milestone on `redesign/reel-ui`, clean messages, no `[skip ci]`
(this repo is public and Render-deployed; the token has bitten before).
Do not merge to `main`, do not open a PR, do not change repo visibility or
the Render blueprint's plan/disk: promotion is Daniele's decision after his
iPhone test. If a step needs his account, his key or his money, stop and
name it instead of working around it.

## Definition of done

adsb.fi serving the poll within its stated limits, adsb.lol provably inside
its budget even on a full fallback day, adaptive intervals and quota visible
in the UI, coverage numbers reported, v2.1.0 badge in place, residuals 2 and
3 fixed with tests, and the final status stated as **ready for Daniele's
iPhone test** — not live, not done — until he has seen v2.1.0 on his phone.
