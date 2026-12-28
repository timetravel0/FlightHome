# FlightHome v2.1 — multi-provider feed + UI polish

## Autonomy prompt for GPT Astra 6.3 (Codex), written 28 Dec 2026

Work in `timetravel0/FlightHome` on branch `redesign/reel-ui`, continuing from
v2.0.0 (head `2437a43` when this prompt was written; verify the live head
first and continue from whatever it is, never regressing it). Read
`docs/redesign-reel-ui/REPORT.md` and `docs/claude-prompt-redesign-reel-ui.md`
before starting. This prompt supersedes `docs/claude-prompt-multi-provider.md`;
delete that file in your first commit so only one prompt is live.

### Autonomy contract

- Fewest possible stops. Every decision below is pre-answered; where a detail
  is not covered, choose the option that keeps the product usable soonest,
  write the choice in `docs/PROGRESS.md`, and keep going.
- `docs/PROGRESS.md` is your resumable state: update it at every milestone
  with what is done, what evidence proved it, what remains, and every
  decision you took that this prompt did not pre-answer. If you are
  interrupted, the next run resumes from that file, not from memory.
- Commit per milestone on `redesign/reel-ui`, clean messages, never
  `[skip ci]` (public repo, Render-deployed; the token has bitten before).
- Do not merge to `main`, do not open a PR, do not change repo visibility,
  the Render plan or disk. Promotion is Daniele's decision after his iPhone
  test; v2.0.0 has not had that test yet, and neither will v2.1.0 until he
  says so. Final status is **ready for Daniele's iPhone test**, never "live"
  or "done".
- Stop only for: (1) a provider's terms prohibit the planned use or the M0
  coverage gate fails; (2) a step needs Daniele's account, key, money or
  login; (3) a destructive or visibility-changing action; (4) evidence that
  contradicts this prompt's premises. Everything else: decide, document,
  continue.
- Scope-cut order if time runs short, cut from the top: terminal-mode bug,
  OpenSky cache bug, desktop-only polish, Home Sky cosmetic touches. Never
  cut: the budget guard, provider attribution, failover honesty, iPhone
  viewport evidence, or the request-rate maths.

## Residuals first

1. **Polling quota (why this round exists).** adsb.lol allows 500
   requests/day per address without a key. Render polls every 30 seconds
   around the clock: 2,880/day, quota dead after ~4 hours, map/history/search
   stale for the rest of the day. Local 15-second default burns ~480 in two
   hours. Flight search spends from the same quota, up to four lookups per
   query (`search_plan`/`search_aircraft` in `app.py`).
2. **UI defects observed in the v2.0.0 evidence screenshots** (Anacleto's
   inspection, 28 Dec; Daniele has not judged v2.0.0 on iPhone yet, so treat
   these as defects to verify by using the app, not as his verdict):
   - Hero countdown reads `0:06` with no unit; next-pass pills repeat the
     ambiguous format. A first-time viewer cannot tell minutes from seconds.
   - Map labels clip at viewport edges; over the London stack, aircraft icons
     and labels crowd into illegibility in places.
   - Flight view titles itself with the callsign (`BAW35`) when the user
     typed the ticket number (`BA35`); the number they asked for should lead.
   - Bottom sheets and the tab bar partially cover the OpenStreetMap
     attribution and, in some states, the YOU marker and the followed
     aircraft. Attribution must stay fully visible; the subject of the screen
     must not hide under chrome.
   - No designed UI yet for: stale data, fallback provider active, budget
     exhausted, slow unwatched polling. These states arrive with this round
     and must be designed, in plain language, not raw errors.
3. OpenSky track cache uses an undefined `first_seen`; tracks fail once
   credentials are set.
4. Terminal mode `show()` uses `shutil` without importing it.

Approved and not to be undone: the six-lever design system from v2.0.0
(hierarchy, 8pt grid, four-size type scale, full-screen live map as hero,
layered glass, ambient light by solar elevation), no distance rings
(Daniele: "gli anelli sono rumore"), readable aircraft labels (Daniele:
"si leggono"), flight-number search opening the reel-style view with
time-to-arrival as hero and closest-pass pill (Daniele approved). This round
polishes that UI and fixes its defect classes; it does not redesign it, and
it adds no stock or generated imagery.

## Decision already taken by Daniele (28 Dec 2026)

Multi-provider with **adsb.fi primary** for polling, adsb.lol as fallback and
search reserve, OpenSky unchanged for tracks. Do not re-litigate; do verify
against reality at M0.

Provider facts as checked 28 Dec 2026 (re-verify at M0, terms change):

- **adsb.fi open data** (`https://opendata.adsb.fi/api/`, docs at
  github.com/adsbfi/opendata): public endpoints, no key, 1 request/second,
  no declared daily cap, personal non-commercial use, attribution required,
  as-is. Radius endpoint `/v3/lat/{lat}/lon/{lon}/dist/{nm}`, max 250 NM,
  readsb/`ac`-compatible payloads.
- **adsb.lol**: 500/day per IP without key, 1,000/day free adhoc key,
  7,200/day feeders, ODbL, 429 with `Retry-After` over quota.
- **airplanes.live** requires approval/paid plans: do not use.
- No evading any provider's limits: no rotation tricks, no IP games. Each
  provider is paced and budgeted on its own terms.

## Design, pre-answered

### Feed

- Provider abstraction for "aircraft near a point" and, if M0 verifies
  compatible adsb.fi endpoints, callsign/reg/hex lookup. Normalise at the
  boundary; CPA, history, snapshot and UI stay provider-agnostic except the
  snapshot records which provider answered.
- Poll adsb.fi; fall back to adsb.lol only on failure (timeout, 5xx, 429,
  malformed), circuit breaker retrying the primary at most once a minute,
  automatic return on recovery. Fallback data is labelled as fallback in the
  snapshot and UI; never merge two providers into one snapshot.
- adsb.lol budget guard: hard self-imposed 400 requests/day, last 50
  reserved for explicit user searches, counter persisted in the existing
  SQLite DB (restart must not reset it), resets 00:00 UTC. Optional
  `ADSB_LOL_API_KEY` env var may raise the budget; no key/account/spend may
  be created by you.
- Adaptive polling via viewer heartbeat: watched = configured interval
  (`--intervallo`; 30s Render, 15s local), unwatched over two minutes =
  one poll per 300s so history keeps a coarse thread (state the trade-off in
  the report). One server poll serves all viewers. Never poll any provider
  faster than once per 10 seconds, whatever the configuration.
- Descriptive `User-Agent` naming FlightHome and the repo; honour
  `Retry-After`; per-provider exponential backoff (generalise the existing
  429 logic, do not delete it); attribution for adsb.fi, adsb.lol and
  OpenStreetMap visible in UI and README; each provider's terms summarised
  in the README with the date checked.
- Search prefers adsb.fi if M0 verifies its lookups live, else stays on
  adsb.lol under the reserve. Four-lookup cap and IATA/ICAO aliasing stay;
  rate-limited search keeps a designed state.

### UI

- Fix defect **classes**, in one sweep, not instance by instance: time
  formatting with explicit units everywhere a duration appears; label
  declutter with priority to closest/relevant aircraft and edge clamping so
  no label is cut; ticket number primary, callsign secondary in the flight
  view; attribution and screen subject never under sheets/tab bar (adjust
  sheet detents, map padding or attribution placement, your choice,
  documented).
- New states designed in the existing glass system, plain words, one clear
  next action where one exists: data stale (with age), fallback provider
  active, adsb.lol budget exhausted (polling vs search reserve distinguished),
  slow unwatched mode, provider down with retry time. Source line shows
  provider + freshness; Settings shows today's request counts per provider,
  budget used/remaining, current poll interval and why.
- Keep the gates v2.0.0 set: four-size type scale and 8pt grid enforced by
  `tools/ui_audit.py` (extend it if new components escape it), contrast at
  least 4.8:1 in day/sunset/night, touch targets at least 44px, reduced
  motion respected, blur auto-off if marker updates drop under 10/s.
- Judge by using, not counting: run the app on real live data, walk every
  screen and state end to end at iPhone viewport (390×844 and one smaller),
  screenshot before/after pairs, inspect a contact sheet of every state
  before declaring the UI milestone done. Chromium/WebKit evidence is
  labelled as such; it never claims iPhone behaviour.

## Milestones and gates

- **M0 — Verify + baseline.** Re-read both providers' official terms/limits
  live; record today's wording. Coverage check: same minute, same centre
  and radius over London, aircraft counts and callsign overlap, adsb.fi vs
  adsb.lol. **Stop and report** if terms prohibit this use, the endpoint
  shape differs materially, or adsb.fi returns under 70% of adsb.lol's
  aircraft. In parallel, baseline the UI: use v2.0.0 end to end, confirm or
  refute each UI defect above with screenshots, list any further defect
  classes you find. Delete the superseded prompt file in this commit.
- **M1 — Provider abstraction + fixtures.** Trimmed real payloads from both
  providers as fixtures (no observer coordinates); tests prove identical
  internal shape, including missing registration/type.
- **M2 — adsb.fi primary + failover.** Tests simulate timeout, 500, 429,
  malformed JSON; one live run with primary forced off by configuration
  shows honest fallback labelling.
- **M3 — Adaptive polling + budget guard + source/quota UI.** Fake-clock
  tests: watched/unwatched intervals, budget exhaustion, reserve protection,
  UTC reset, restart persistence. Settings/source UI screenshotted day and
  night at iPhone viewport.
- **M4 — UI defect-class sweep.** The classes above fixed everywhere they
  occur, before/after screenshot pairs, contact sheet inspected, ui_audit
  clean, marker update rate re-measured with 60+ aircraft.
- **M5 — Live end-to-end + report + v2.1.0.** Real data, real ticket-number
  search, closest-pass sanity as in the v2.0.0 report. Update
  `docs/redesign-reel-ui/REPORT.md` or a linked successor: coverage numbers,
  request-rate maths before/after (watched, unwatched, worst-case fallback
  day) per provider against stated limits, UI before/after, residuals
  declared. Version **v2.1.0** in badge, Settings and `/health`.
- **M6 — Residual bugs** (first to be cut): OpenSky `first_seen` and terminal
  `shutil`, separate commits, test fails before and passes after each.

## Definition of done

adsb.fi serving the poll within its stated limits with coverage numbers
reported; adsb.lol provably inside budget even on a full fallback day;
adaptive polling and quota visible and plain-spoken in the UI; UI defect
classes fixed with before/after evidence and no regression to the approved
hierarchy, labels or search; v2.1.0 badge in place; residuals declared,
including anything cut. Final word: **ready for Daniele's iPhone test**,
with the exact version and a three-minute test script like the v2.0.0
report's.
