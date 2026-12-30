# FlightHome — UX rescue on iPhone (Opus prompt)

Work in the public repo `timetravel0/FlightHome`, **directly on `main`**
(Daniele's standing instruction: "Io voglio lavorare su main"). Commit with
clean messages, never `[skip ci]`: Workers Builds deploys from `main` and
honours that token by silently skipping the deploy. Read `docs/PROGRESS.md`,
`docs/cloudflare.md` and `docs/avorio-corallo/REPORT.md` first, and verify
the live head before touching anything — other agents also merge here.

## Why this prompt exists — residuals first

FlightHome went live private behind Cloudflare Access on 29–30 Dec 2026
(Worker + Durable Object, v2.3.2, `flighthome.hiddenbytes.dev`). Daniele's
first signed-in iPhone screenshot (30 Dec, 07:28) got his verdict verbatim:

> "La UX di questa app è orribile"

The screenshot is the specification. Defects visible in it, all to fix as
classes, not one by one:

1. **Tab bar cut off at the bottom.** Sky / Map / Flight / Home Sky are half
   outside the viewport; the attribution row (adsb.fi · adsb.lol ·
   © OpenStreetMap) overlaps the tab bar. Safe-area insets are ignored.
2. **Two huge empty panels eat the screen.** The hero says "Waiting for the
   first sample" with a meaningless white bar; below, "Next passes" repeats
   the same waiting message in another giant empty card. The map — the
   product — is reduced to a strip between them.
3. **Feed status pill is broken.** "Feed · Retry 0 s waiting" wraps badly and
   says three things at once, none clearly. Worse: the feed was in retry, so
   no data was arriving. Diagnose whether that was first-sample warm-up or a
   real feed failure, and make the state honest either way.
4. **No hierarchy.** Title, version badge, Settings and feed state all carry
   the same weight at the top. Until a sample arrives there is no dominant
   datum, and the empty space reads as broken, not as waiting.
5. **YOU marker label is oversized** relative to the map and covers place
   names around it.

## What must not be undone

- **Avorio e Corallo visual language** (Daniele's kit, in the Knowledge
  Graph): ivory `#F7F5EF` / dark `#0D1717`, green gradient
  `#234843 → #132F2D` reserved to the dominant summary, coral `#B93522`
  (dark `#FF947B`) for the one primary action, `data-contrast="high"`,
  light/dark Appearance choice separate from map ambient light, system font,
  tabular figures, panels radius 20, controls 44px, primary action ≥54px,
  transitions 60–170ms, reduced motion, visible focus. Fix the layout
  inside this system; do not replace it.
- **Approved product decisions**: readable aircraft labels, no distance
  rings, flight-number search with time-to-arrival as hero and closest pass
  as the highlighted pill, adsb.fi primary / adsb.lol fallback under budget,
  adaptive polling, observed vs indicative vs predicted kept distinct,
  source and freshness visible, observer coordinates never in URLs, exports
  or sharing by default, Access JWT verified fail-closed in the Worker with
  the named-reason 403 (v2.3.1/v2.3.2 — keep it).
- Python app stays as local route/reference; Worker is the hosted runtime.
  No new services, keys, accounts or spend. No visibility/Access changes.

## The fix, screen by screen

Judge by using, not by counting: run the app with real live data (local
Worker dev or Python) and walk every screen at iPhone viewport before and
after. Chromium is evidence, not iPhone proof — label it as such.

1. **Chrome (all screens).** Tab bar fully inside the safe area
   (`env(safe-area-inset-bottom)`), attribution row never overlapping it —
   move attribution into the map corner or Settings if space demands, but
   keep adsb.fi/adsb.lol/OpenStreetMap credit visible somewhere on the map
   screens. Header on one line: title + version small, feed state as one
   short honest phrase (e.g. "Live · 12 s ago", "Waiting for first sample",
   "Feed retrying"), Settings reachable. Nothing wraps mid-phrase.
2. **Sky.** The map is the protagonist: full-bleed, panels compact and sized
   by content. Hero card shows the dominant datum (countdown to closest
   pass) when data exists; while waiting it collapses to a small honest
   state ("Reading your sky — first sample within ~30 s") with a real
   progress affordance or none, never a decorative bar. "Next passes" list
   appears only when there are passes, or as one compact empty line — never
   a second giant empty card repeating the hero's message. One coral primary
   action, thumb-reachable.
3. **Map.** Same chrome rules; aircraft labels readable and decluttered,
   never clipped at edges; YOU marker legible without covering the town
   names around it.
4. **Flight.** Search entry obvious; result keeps the approved hierarchy
   (time-to-arrival hero, closest-pass pill, route arc, dashed line to YOU);
   loading / not found / not airborne / multiple / rate-limit states compact
   and designed, not empty panels.
5. **Home Sky.** One big number hero, recap/snapshot/replay reachable without
   the screen becoming a stack of empty cards; empty history is one honest
   line.
6. **Settings.** Appearance System/Light/Dark, source + quota, version badge
   — grouped list, thin separators, destructive actions separated.
7. **Feed honesty.** Whatever the retry cause was, the UI must distinguish
   first-sample warm-up, live, stale, retrying and provider-down in plain
   words with age of last sample. If the Worker feed itself is failing
   (alarm, provider, budget), fix the cause, not just the label.

## Gates

- Screenshots + contact sheet at 320 / 390 / 768 / 1280 px, light and dark,
  every screen, including waiting/empty/loading/error states; inspect the
  sheet yourself before claiming improvement — no cut-off tab bar, no
  overlapping attribution, no giant empty panels in any frame.
- Keyboard walk, enlarged text, reduced motion; every command reachable,
  no horizontal scroll.
- Test suite green (`node --test`, Python tests, `tools/ui_audit.py` zero
  problems) or failures declared with evidence.
- Version bump to **v2.4.0** in badge, Settings and `/health`; update
  `docs/PROGRESS.md` and the Avorio report with what changed and residuals.
- Final status is **ready for Daniele's iPhone judgement** — his screenshot
  started this, his phone closes it. Do not claim live quality from
  Chromium. Declare residuals first in your report: anything unproven on a
  real device (Exit onboard 3D included), feed behaviour over a full day,
  free-plan quota with two tabs.

## Autonomy contract

Work milestone by milestone without stopping, except for: a decision that
changes product behaviour or visibility, anything needing an account, key or
money, destructive operations, or evidence contradicting this prompt. Keep
`docs/PROGRESS.md` resumable. If scope must shrink, cut in this order:
desktop polish → Home Sky cosmetics → Map label micro-tuning. Never cut:
safe-area/tab-bar fix, empty-panel collapse, feed honesty, contact-sheet
evidence, version bump.
