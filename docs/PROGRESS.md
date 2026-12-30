# FlightHome 2.1 • redesign/reel-ui

Starting tree ff122a4, 28 December 2026. Keep main, deployment, visibility and plan unchanged. No PR. Resume at the first unverified milestone.

## M0 • 28 December 2026

- [adsb.fi](https://github.com/adsbfi/opendata) permits personal non-commercial use with credit and homepage link. No resale or licensing, as-is, 1 public request/s, no daily ceiling stated, invalid requests count. Keep this a personal installation.
- [adsb.lol](https://www.adsb.lol/docs/open-data/api) ODbL 1.0, per IP 500/day without key (also confirmed via headers), adhoc 1,000, feeder 7,200 and 2 GB. HTTP 429 carries Retry-After. Their bucket and our UTC accounting are separate. Respect the longer wait.
- Parallel GETs at README London centre, 54 NM, 17:17:43/44 UTC. Both 200 with ac. fi v3 returned 114 vs lol v2 105 (108.6%, gate ≥70%). Nonblank trimmed distinct callsigns 111 vs 103, intersection 102. fi v2 callsign/BAW468, registration/G-TTNY and hex/4080e3 each returned the same aircraft. Use fi for searches.
- Chromium replay (same London response, 63 airborne including unknown routes, time rebased, local archive). [390×844](v21/before-390.jpg) and [320×568](v21/before-320.jpg), reading across Sky, Map, expanded, BA875, share, onboard opening, Home Sky, replay, day/night settings. Confirmed ambiguous countdown and pills, BAW875 title, London pileups and 8/7 clipped labels respectively. OSM visible on resting Map but lost on expansion, overlaps telemetry on small Sky. Expanded sheet hides YOU, flight label clipped. Extra findings include negative extrapolated altitude, stale status losing age on failure, blur threshold 8.5 instead of 10. Next M1.

## M1

providers.py isolates paths and readsb validation. Trimmed tests/fi.json and tests/lol.json are the same BAW875 observation from the M0 sources, aircraft position only. 11 unittest cases pass including removing registration/type. Next M2.

## M2

13 tests pass. Timeouts, HTTP 500, 429 (90 s Retry-After), malformed JSON, invalid shapes, recovery and independent exponential delays covered. FLIGHTHOME_PRIMARY=off on the real server at 17:22 UTC returned 9 flights within the London 25 km query, /data provider adsb.lol, fallback true. Source badge marks backup. Each lookup attempt including failover counts towards four. Next M3.

## M3

16 tests pass. UTC SQLite reservations before dispatch, shared visible-page heartbeat, startup idle until watched, 120 s grace, 300 s idle and 10 s floor. Chose a fixed 400 even with optional credentials, no key handling required. Tests spend 350 poll attempts, reject another after reopening, spend 50 single-lookup searches and verify reset. A ticket may spend several attempts. [Chromium day/night settings and source](v21/usage.jpg) use controlled counters and the M0 replay, not production totals. The negative altitude is in the source (-250 ft pressure altitude), so retain the observation. Next M4.

## M4

Reviewed contact sheets in docs/v21. Ticket alias BA875 leads with BAW875 secondary. Explicit min/s, fixed attribution strip, shorter sheet detents and reframing, actual label widths and priority collision checks. At short heights chips move out of the Sky summary, telemetry remains in Flight. Switched to canonical OSM raster host after partial tiles. Chromium 63 aircraft, 11.8–12.0 updates/s in final core run, zero clipped or overlapping visible labels and zero controls under 44px on Sky, Map, expanded, Flight and detail at both sizes. Two consecutive windows below 10 disable blur. ui_audit clean, 17 tests including contrast. Controlled scenarios are replay evidence only. Onboard loaded at 390 but software WebGL stalled on exit once. Escape worked in the short walkthrough, 320 capture is loading. Next M5.

## M5

[Candidate report](v21/REPORT.md) with request arithmetic, comparisons, 3-minute phone script and live BA373 evidence. Health, badge and Settings 2.1.0. Great-circle check within 0.05 km and 0.26 s on both fixes. Checked the new YOU offset in an induced close pass at both sizes. Flight and area ages now distinguished. 17 tests and static audit pass. Next M6, separate regression fixes.

## M6a

Reproduced NameError first_seen with mocked OpenSky responses. Cache key now uses startTime or earliest valid waypoint, falling back to fetch time on empty tracks. Both paths tested, second lookup served from SQLite with no additional upstream calls. Next terminal regression.

## M6b

A real nonempty terminal rendering failed with NameError shutil. Restored the import. Full unittest discovery passes 19 tests, including map and table output, and tools/ui_audit.py reports zero exceptions. No milestone cut. Ready for Daniele’s iPhone test on v2.1.0. No PR, merge, deployment or visibility change.

## Avorio e Corallo • 29 December 2026

Branch `design/avorio-corallo` from main `02132df`. Visual language only:
flows, data and functions unchanged. Kit tokens embedded in `radar.html`
(`--ac-*`, `data-contrast="high"`), green gradient reserved for each
screen's dominant summary, coral primary action, Appearance
(System/Light/Dark, persisted) separate from Map light. Version v2.2.0;
note the Cloudflare prompt also targeted v2.2.0 and must be renumbered.
Evidence and residuals: `docs/avorio-corallo/REPORT.md`. Ready for
Daniele's iPhone test; no merge, PR or deployment.

## Avorio e Corallo, verification on main • 29 December 2026

Ran the app with live London traffic and checked Sky, Map, Flight, Home Sky
and Settings at 320, 390, 768 and 1280px in both themes: 256 captures, no
automatic findings left. Also keyboard, enlarged text, WebKit, and empty,
loading, success and error states. Fixed by class: map marks, status colours,
clipping and overlap, keyboard focus, enlarged text, repeated search, state
wording. 24 tests pass (5 new on the live colour tokens), `tools/ui_audit.py`
reports zero exceptions. Version unchanged at 2.2.0.

Next: Daniele's iPhone test, then renumber the Cloudflare prompt. Evidence and
residuals: [report](avorio-corallo/REPORT.md).

## Worker v2.3.0 M0 • 29 December 2026

Base main f9b152d includes v2.2 Appearance. Keep Python + Render intact.
Checked https://developers.cloudflare.com/workers/platform/limits/ and
https://developers.cloudflare.com/durable-objects/{platform/limits,platform/pricing,api/alarms}/
Free Worker 100k/day, 10ms CPU, 50 subrequests, six simultaneous connections.
DO 100k/day including alarms, 13000 GB-s/day, 30s default CPU per request/alarm,
one outstanding alarm per object, at least once. SQLite 5M reads and 100k writes/day,
1 GB/object, 5 GB/account. One continuous viewer ≤86400 data calls plus 2880 alarms
(288 idle), 10800 GB-s even if resident. Two continuous tabs exceed Free.
v21 reported 63 airborne, 45 displayed, no CPU measurement. At 60s history
90720 observations/day before session writes and indexes. Batch compressed
scans with observations, derive sessions from ordered points, coalesce heartbeat
writes, keep /data as precomputed text. Public London probe 13/32 and 148/205
airborne with positions at 54 and 250 NM. Repeating normalized gzip-sized
samples 43200 times projects ~53/419 MB before metadata, not a peak guarantee.
Measure CPU locally later. Bound cold HexDB work per invocation.

Inventory app.py Handler 708–877: / and /index.html shared radar (arrival,
slowdown, route checks, credits, themes), /health build, /data watch,
GET /view and POST /location shared center, /search four attempts. Feed
963–1074 + usage.feed_usage UTC reserve, cadence, breaker. prepare_flights
1241 and map_feed_loop 1377 CPA, filtering and wide cap. save_history 291
scans, observations, flight_sessions (180s split), app_migrations only for
legacy backfill. /history/{summary,business,replay,track,export,sessions-export}
411–706 and Handler, external_tracks /track/full 887. Redact export centers
including view proxy and correct Worker-only export warning. Next M1.

### M1
Wrangler 4.177 dry-run passed. Local /health 200 version 2.3.0, SQLite
migration v1. radar.html bundled as Text for build substitution. dev.host
pinned to loopback so Wrangler doesn't simulate production Access locally.
Chromium 390×844 worker/start.jpg shows initial shell only (Leaflet CDN
unreachable in first browser pass). Use proxy for M4. Next feed.

### M2
node --test 4/4. Python-derived aliases, budget and CPA. Arrival is in
radar.html, so exercise its actual JS against independent slowdown maths.
Wrangler dev alarm, public London example, six displayed adsb.fi flights.
BA246 → BAW246 first try, usage 2 primary 0 backup. Direct workerd egress
failed in this sandbox. A disposable copy used a loopback curl relay for
live HTTPS to providers and HexDB (no stub data, no relay in deployment).
Cold enrichment bounded to 44 per invocation, cache 500, five concurrent,
so routes can appear progressively. Next SQLite archive and DO tests.

### M3
Six tests pass including Python-generated summary/business equality, SQLite
redaction and pruning, Miniflare alarm fallback and persisted counter across
runtime restart. Live local dev produced 22 archived aircraft, reports,
replay and both CSV files. OpenSky optional, no credentials used. Scans
store compressed observation tuples with session ids and running totals,
one active session checkpoint and cached 5-minute external tracks.
First prototype projected 1.41 GB at constant 148 airborne, so eliminated
duplicate session and metrics blobs. Same raw 54/250 NM samples now project
75/563 MB over 30 fully watched days excluding enrichment and SQLite
overhead. This is a stress projection, not a bound. History uses UTC.
Very dense continuous use and full-month computation still need monitoring.
Next Chromium walk.

### M4
Chromium, 390×844 and 320×690. Inspected [live 390](worker/live-390.jpg)
and [live 320](worker/live-320.jpg) against [v2.1](v21/after-390.jpg).
Retained v2.2 ivory/coral, Settings Light/Dark, Sky, Map, Home Sky, replay,
Flight BA246, expandable lists, share previews, onboard loading and 3D.
Last three tiles include deliberately blocked MapLibre for tilted fallback,
successful Exit and weekly share. Full 3D rendered but Playwright Exit clicks
timed out at 40s on software GL on both sizes. Verify on device.
[States 390](worker/states-390.jpg) and [320](worker/states-320.jpg) use
controlled responses over live samples for choice, no position, busy, failed,
missing, backup, reserve, stale, empty, unconfigured and offline. Synthetic
stale timestamp intentionally extreme. Static audit 0, Python 24/24.
Worker-only UI now moves map parameters into a header to avoid URL logs,
retaining GET compatibility. Added fail-closed JOSE verification of Access
issuer, audience, expiry and email presence in addition to the edge policy.
Runtime needs team issuer URL and app AUD identifiers. Node 6/6, including
local badge and protected-host denial. Next dashboard handover.

### M5 • 29 December 2026
[Dashboard handover, quotas, rollback and three-minute test](cloudflare.md).
Production branch main is still Python, so test the private candidate first.
Added a runtime pause switch to stop scheduled provider traffic on rollback.
Rechecked real provider dispatch spacing after persistence and four attempts
including fallback. Final node --test 7/7, Python 24/24, UI audit zero,
npx wrangler deploy --dry-run 208.09 KiB (62.04 KiB gzip). Local dev after
JWT changes returned 25 displayed adsb.fi flights, six saved scans, 161
observations and 39 aircraft. Both CSV routes, summary, business and replay
returned 200. Wrangler local dev needed a temporary loopback interface
shim for sandbox OS restrictions. No production egress or account checks.
No endpoint cut. Remaining differences include progressive cold enrichment,
UTC reports, windowed session point counts and ordering of ties. Access and
OpenSky account paths, sustained Free usage and physical Safari remain
unverified. Full 3D Exit is a specific phone test gate. No merge, PR, deploy,
visibility change or Cloudflare provisioning. Once connected, protected
and deployed, v2.3.0 is ready for Daniele's iPhone test.

## UX rescue v2.4.0 • 30 December 2026

On `main`, prompt `opus-prompt-ux-rescue.md`. Safe-area tab bar, content-sized
panels, one-phrase feed state, smaller YOU, compact Home Sky.
[Report, residuals and contact sheets](ux-rescue/REPORT.md).

Open, needs Daniele: the hosted feed is refused (adsb.fi 403, adsb.lol 429 from
Cloudflare). Choose a data route before expecting aircraft on the hosted app.
Then Daniele's iPhone judgement.

## v2.5.0 - a feed that accepts Cloudflare (30 December 2026)

adsb.fi (403) and adsb.lol (429) refuse the Worker. With the secret
`FLYITALYADSB_API_KEY` the Worker polls FlyItalyADSB first (`/v2`, radius in
km, `X-Api-Key`, lookups in list form) and keeps adsb.lol as backup under the
same budget. Without the secret behaviour is unchanged. Daniele chose this on
30 December. Coverage over his area still to be judged on the live app.

## v2.6.0 - three tabs, one card, Italian (30 December 2026)

Daniele found the screen confusing and approved: Sky and Map merged into
Cielo; one small card (tap to follow) that is always the first of one
time-ordered list, closed by default; interface in Italian. Server report
labels and the terminal program stay as they were.

## v2.7.0 - poll only when open, centred on you (30 December 2026)

Asked by Daniele. The page locates itself each time it comes to the screen
and polls only while visible; the Worker stops its alarm 45 s after the last
visible page, so the archive now records only while the app is open. Position
changes under 500 m keep the current sample. The Python program still samples
on its own.
