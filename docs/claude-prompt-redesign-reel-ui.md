# FlightHome redesign prompt — reel-style UI (approved mockup, 28 Dec 2026)

You are working in the public repository `timetravel0/FlightHome` (default branch
`main`, audited at `63f43ca`, 6 Nov 2026, no open PRs at audit time). Verify the
current `main` head, branches and open PRs before you start; parallel agents move
repositories and this prompt may be stale. Read `README.md`, `PRODUCT_ROADMAP.md`,
`app.py` and `radar.html` in full before changing anything.

## Why

Daniele flagged an Instagram reel by @zeeuiux (26 Dec 2026) that turns a flat
flight-tracker UI into a polished one with six levers, and approved an interactive
iPhone mockup translating those levers to FlightHome. His exact feedback on the
mockup, which is ground truth for this work:

- Aircraft labels on the map are readable: keep that label treatment.
- "gli anelli sono rumore" — distance rings are noise: do not add range rings.
- "Vorrei anche poter indicare il numero di un volo e vedere come nel reel la
  posizione e la mappa. Con una grafica accattivante" — entering a flight number
  must open a reel-style view: position on the map, attractive graphics.
- He approved the resulting hierarchy: time-to-arrival as the hero number, with
  closest-pass-to-observer as a highlighted pill and a dashed line from the
  aircraft to YOU on the map.

## Residuals and audit facts first

Close or explicitly carry these before building over them:

1. Current UI (`radar.html`) is all-monospace with at least ten font sizes,
   down to 7–8px on iPhone; spacing is arbitrary (5/7/9/11/18px); panels are
   mostly opaque; the YOUR SKY closest-pass information is buried in 12px prose.
   On a phone the interface shrinks instead of prioritising.
2. Live flight search already exists (adsb.lol, by callsign/registration/ICAO)
   but is a small header field. This redesign surfaces it; do not rebuild it.
3. Known product constraints from the roadmap/README that must survive:
   observed data, indicative routes and predictions stay distinct; source and
   freshness of position data stay visible; CPA is a linear estimate and must
   be labelled as such; observer coordinates are excluded from sharing unless
   explicitly opted in; browser GPS on a shared deployment changes the observer
   for everyone (documented Render constraint — do not worsen it, and do not
   silently "fix" it in this UI pass).
4. No visible version badge exists today. Add one (see M6) so Daniele can prove
   on his iPhone which build he is judging. A merge is not live until the badge
   he sees matches.

## The six levers, translated to FlightHome

1. **Visual hierarchy.** One hero number per screen. Flight view: estimated
   time to arrival, huge. Sky view: time to closest pass, huge. Everything
   else is subordinate. No screen where every datum has equal weight.
2. **8-point grid.** All spacing, padding and radii are multiples of 8 (4 only
   for optical micro-adjustments, declared in a comment).
3. **Type scale.** Four sizes total for UI text (plus the hero numeral).
   Sans-serif for interface, monospace only for callsigns and telemetry values.
   Nothing below 11px anywhere, including iPhone layouts; touch targets at
   least 44px.
4. **Full-bleed hero.** The hero is the live map itself, edge to edge — never
   stock photography, never generated imagery of aircraft. Onboard view keeps
   the existing MapLibre 3D camera. Immersion comes from real data.
5. **Layered glass.** Sidebar, detail panel, search and status become glass
   sheets floating over the map (translucent, backdrop blur, hairline borders),
   one consistent material system, legible over bright and dark tiles alike.
6. **Ambient light.** Map tone follows the observer's local time
   (day / sunset / night), replacing the fixed cyan tile filter. Manual
   override in settings; default automatic. Labels and glass stay readable in
   all three.

## Approved mockup decisions to implement

- **Sky (home):** opens on "which aircraft passes near me, and when" — hero
  countdown to closest pass, flight identity, glass telemetry chips, next
  passes list ordered by closest-pass time.
- **Map:** full-screen live map, glass search bar on top, aircraft markers with
  readable callsign + ETA labels (approved treatment), YOU marker, no distance
  rings, bottom glass sheet listing incoming passes ordered by closest pass,
  not by distance.
- **Flight search:** prominent flight-number entry (accept IATA and ICAO forms,
  e.g. BA249 and BAW249, plus registration/ICAO as today). Result opens the
  reel-style flight view over the map: route codes with arc and progress,
  hero time-to-arrival, closest-pass pill, dashed line aircraft→YOU, glass
  telemetry grid (altitude, speed, heading, distance from observer, position,
  source/freshness), alert toggle, share with location excluded by default.
  Not-found and no-current-position states are designed, not error text.
- **Home Sky:** one big number, hourly activity, sample quality/coverage,
  top routes, share recap — same data as today, readable hierarchy.
- Tab bar navigation on iPhone (Sky / Map / Flight / Home Sky) with text
  labels, never icon-only.

## Milestones and gates

Work milestone by milestone. Each gate needs evidence, not assertions:
before/after screenshots at iPhone viewport from the same state, plus a short
played/used walkthrough note. Chromium screenshots are not evidence for iPhone
touch or Safari behaviour; say plainly what only Daniele's iPhone can prove.

- **M0 — Baseline.** Screenshot the current UI (desktop + iPhone viewport,
  sky/map/detail/history), record current font sizes/spacing inventory, confirm
  search, CPA, alerts, onboard view and history all work. Gate: baseline set
  saved and listed.
- **M1 — Design system.** CSS variables for the 8pt grid, four-size type scale,
  glass material, ambient palettes. No layout change yet. Gate: inventory shows
  zero font sizes outside the scale and zero spacing outside the grid in the
  new system; old screens still functional.
- **M2 — Sky + Map.** New home and full-screen map per mockup; markers/labels
  keep approved readability; no rings; bottom glass sheet. Gate: screenshots
  vs baseline, marker label legibility at iPhone width, map pan/zoom and
  10fps marker updates unregressed (measure, do not assume).
- **M3 — Flight search + reel-style flight view.** Flight-number entry with
  IATA/ICAO aliasing, hero view as specified, designed empty/not-found states.
  Gate: search a real live flight end to end, screenshot each state, CPA pill
  and dashed line correct against the underlying data, freshness/source shown.
- **M4 — Home Sky + share.** History/BI hierarchy, share recap and sky snapshot
  restyled in the same system, location opt-in unchanged. Gate: screenshots,
  exported PNG inspected, coordinates absent by default verified in the export.
- **M5 — Ambient light + polish.** Day/sunset/night automatic by observer local
  time with override; sweep every surface for the same component (buttons,
  pills, sheets, labels) so no old-style instance survives; accessibility pass
  (contrast over tiles, focus states, reduced motion). Gate: three ambient
  screenshots of the same screen, sweep list with zero leftovers.
- **M6 — Version, docs, final gate.** Visible version badge in the UI, README
  and roadmap updated to describe the new interface honestly (planned vs
  shipped), full walkthrough of every screen and state. Gate: version named,
  residuals declared, Daniele's iPhone judgement explicitly still to come —
  never claim done on a merge or a green suite alone.

## Hard constraints

- No stock or generated aircraft imagery; no fake data presented as live.
  Sample/demo data, if any, is labelled as such on screen.
- Do not change data sources, polling intervals, rate-limit handling, SQLite
  schema or history retention in this pass. UI and presentation only, plus the
  search aliasing in M3.
- Privacy: no observer coordinates in shares/exports by default; no new
  external services, no API keys, no spend. Free/keyless services only, as today.
- Performance is measured on the target class (iPhone Safari), not
  pre-degraded: backdrop blur and glass must not drop marker updates below the
  current 10fps behaviour; if a surface cannot afford blur, say so with
  numbers and use a translucent solid there.
- Keep the previous UI recoverable (branch or clearly revertible commits);
  promote to `main` only per Daniele's instruction. Commit messages clean and
  descriptive. This repository is public; site visibility and repository
  visibility are separate decisions and neither changes in this work.
- Stop and ask Daniele only for: account/dashboard steps, spending, visibility
  changes, deletions. Everything else, decide from this brief and declare it.

## Definition of done

Implemented per milestone, tested, screenshots before/after at iPhone viewport,
used end to end with real live data, residuals declared, version badge visible,
README/roadmap truthful — and Daniele has judged it on his iPhone. Until that
judgement, the correct status is "ready for Daniele's iPhone test", with the
exact version he should see.
