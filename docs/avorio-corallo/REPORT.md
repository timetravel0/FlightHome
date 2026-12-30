# Avorio e Corallo — FlightHome v2.2.0

Branch `design/avorio-corallo` from main `02132df`, 29 December 2026, since
merged into `main` and verified there (see Verification).
Visual language only: flows, data, functions and repository conventions
are unchanged (Sky/Map/Flight/Home Sky, flight search, settings,
provider/budget UI, attributions always visible, no distance rings,
readable labels, approved reel hierarchy). The kit's `avorio.css` is
embedded and adapted inside `radar.html` (single-file stack, no external
dependencies): `--ac-*` tokens from `tokens.json`, `data-contrast="high"`
so the primary action is the full coral `#B93522` (light, white text,
5.84:1) / `#FF947B` (dark, `#28120B` text, 8.27:1).

**Version note:** this round is v2.2.0 (badge, Settings, `/health`).
`docs/codex-prompt-cloudflare-worker.md` also targeted v2.2.0 for the
Worker port; that prompt must be renumbered (v2.3.0) before it runs.

## Hierarchy per screen

| Screen | Most important datum | Next action (one, coral, thumb reach) | Secondary commands |
|---|---|---|---|
| Sky | Time to closest pass, in the green-gradient hero | Follow (or Use my location when unlocated) | Next passes list, Settings, feed status |
| Map | Incoming passes over the live map | Find (flight search) | My sky, zoom (desktop), Incoming list |
| Flight | Estimated time to arrival, green-gradient hero, ticket number first | Find (search) / Exit in onboard | Onboard view, Share, Refresh, pass alerts, all flight data |
| Home Sky | Aircraft count for the period, green-gradient hero | Create recap | Period selector, replay, exports, totals |
| Settings | Feed source, freshness and budget | Done | Appearance, Map light, location, alerts |
| Share | The picture preview | Share picture | Include location (off by default), Save PNG |

No destructive action exists in the interface; exports (which include
observer coordinates) stay separated inside their own disclosure with the
warning text unchanged.

## Decisions

- **Appearance vs Map light are separate choices.** Appearance
  (System/Light/Dark, persisted in `localStorage` as `fh-appearance`,
  default System) drives panels and text via `data-mode`. The existing
  ambient map light (Auto/Day/Sunset/Night by solar elevation) now drives
  only the map (tiles, sky, aircraft and lines); it no longer recolours the UI. Settings says so
  in plain words.
- The green gradient `#234843 → #132F2D` is reserved for the dominant
  summary: Sky countdown hero, Flight arrival hero, Home Sky count hero,
  and the share picture background. Hero text is white, secondary hero
  text `#C7DCD6`.
- Coral marks the one primary action and selections (`#FFEBE3` light /
  `#49312B` dark); near/selected aircraft and the YOU marker take the
  coral accent, replacing airport yellow. Coral never means error: stale
  and warning states keep their own colour plus text.
- Type: system font, tabular numerals, titles 24-28px, text 16px, notes
  14px, action 17px. Spacing multiples of 4px; panels radius 20px with
  light shadows (glass blur retired); grouped lists with hairline
  separators; primary action at least 54px, radius 18px; controls 44px;
  transitions 60-170ms; reduced motion respected; focus ring
  `#066FBB`/`#8ECFFF`.
- Desktop: content column beside the map as before; Home Sky spreads to
  two columns at 900px and above. No horizontal scrolling by construction
  (fluid grids, `minmax(0,1fr)`, clipped labels).
- `tools/ui_audit.py` updated to enforce the new system: Avorio type
  scale, spacing multiples of 4, kit radii.

## Verification • 29 December 2026, on `main`

The first pass was static only. This one ran the app and replaces it.

**Setup.** `app.py --mappa` around central London, 04:47 to about 05:39 UTC,
15 s polling, own SQLite archive. Positions, routes, tiles and searches were
live. Chromium through Playwright; WebKit for a phone check. A second server
without a location covered the empty states and "Use my location" with a
simulated position at JFK.

**Commands and results**

| Check | Result |
|---|---|
| `python3 -m unittest discover -s tests` | 24 pass (19 before, 5 new in `tests/test_design.py`) |
| `python3 tools/ui_audit.py` | 0 outside the system |
| 13 screens x 4 widths x 2 themes | 104 captures, 0 findings |
| 19 states x 4 widths x 2 themes | 152 captures, 0 findings |
| Header, 9 widths x 4 views x 5 statuses | 180 cases on one line |
| WebKit 390px, Sky/Map/Flight/Home Sky, both themes | 0 findings, no script errors |

"Findings" come from a script run in each captured page: horizontal overflow,
targets under 44px, covered controls, overlapping panels, cut text and text
contrast under 4.5:1. The contact sheets were also read by eye, which is how
most of the colour defects below were found.

**Contact sheets** (light and dark side by side)

- Screens: [320](after-320.jpg), [390](after-390.jpg), [768](after-768.jpg), [1280](after-1280.jpg)
- States: [320](states-320.jpg), [390](states-390.jpg), [768](states-768.jpg), [1280](states-1280.jpg)
- [Panels in one theme over the map in another light](mixed-light-390.jpg)
- [Enlarged text and short viewports](enlarged-text.jpg)
- Before the fixes: [320](before-320.jpg), [1280](before-1280.jpg)

**Live and simulated states.** Live: feed success, not-found search, found
search, empty archive, no location, and adsb.fi failing over to adsb.lol and
back, which happened on its own at startup. Simulated by altering the
response in the browser: delays, 429, 502, on the ground, several matches, no
passes, backup allowance used, offline, archive error.

**Keyboard** (1280px, and the sheet at 390px). Every control on the four tabs
is reached in order with a visible ring. Settings and Share open, close with
Escape and return focus. Search, follow, onboard view and replay work without
a pointer.

**Enlarged text.** Text scaled to 130% and 200% at 390px, 150% at 320px and
200% at 1280px, plus 640x400 and 320x256 viewports (200% and 400% zoom).
Controls stay reachable; when summary and list do not fit, the view scrolls.

## Defects found and fixed

| Class | What was wrong |
|---|---|
| Map marks | Aircraft-to-you line white on the day map and in the legend; lines, aircraft and header unreadable when panel theme and map light differ |
| Status colour | Stale, offline and no-location shown with a green dot and neutral text; ordinary chart bars dark on dark; toast merged with the hero; browser colour ignored Appearance |
| Clipping and overlap | Desktop replay hid the map behind an empty 920px panel; Recenter covered the Flight summary at 320px; operators, types and route destinations cut; altitude and unit split; Settings links under 44px |
| Keyboard focus | Lost at every new sample, and after search, follow and replay; Escape did not close an expanded sheet |
| Enlarged text | Credits over the tabs, header over the summary, panels past the right edge at 400% zoom |
| Search | The old query stayed in the field, so typing appended to it and the second search failed |
| State wording | Asked for a location before the server answered; "Stale" before the first sample; no retry after an archive error; a blur setting that no longer exists |

## Residuals

- **Daniele's iPhone test of v2.2.0 is still needed**: outdoor contrast, thumb
  reach, safe areas, share sheet and onboard view on a real device. WebKit on
  Linux is not Safari on iOS.
- At 320x568 the map strip on Sky and Flight is about 25px, so YOU shows as a
  dot without caption and Recenter steps aside. Expanding the sheet or the Map
  tab gives the full view.
- At 320x256 (400% zoom) the content area is about 110px high: usable by
  scrolling, not comfortable.
- Text enlargement was simulated by scaling computed sizes, not with the
  text-size setting of a phone. No screen reader was run.
- Traffic was light (roughly 2 to 20 aircraft in the area). Dense daytime
  traffic was not checked again in this round.
- The archive was under an hour old, so 7 and 30 day charts were only seen
  with two hours of data. OpenSky tracks had no credentials; local samples
  were used.
- System notifications and the native share sheet were not exercised.
- `docs/codex-prompt-cloudflare-worker.md` still targets v2.2.0 and must be
  renumbered before it runs.

The version stays 2.2.0. Status: **ready for Daniele's iPhone test**.

## v2.4.0 • 30 December 2026

Same visual language; layout fixed for iPhone. The credit strip became a corner
chip, sheets size to content, the green hero floats over the map without the
opaque scrim, Settings is an icon. Details and residuals:
[UX rescue](../ux-rescue/REPORT.md).
