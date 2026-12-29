# Avorio e Corallo — FlightHome v2.2.0

Branch `design/avorio-corallo` from main `02132df`, 29 December 2026.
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
  only map tiles and sky; it no longer recolours the UI. Settings says so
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

## Verification

Static verification only in this pass — no browser was available in the
working environment, so no screenshots were taken and the app and test
suite were not executed here. What was checked, by reading and measuring
the code:

- Design-system audit rules (type scale, spacing multiples of 4, kit
  radii) applied to the final CSS: zero problems.
- Contrast ratios computed for every text/background pair in both themes:
  light ink/ivory 13.43, muted/ivory 5.04, muted/white 5.49,
  white/coral 5.84, coral/selection 5.07, white/hero gradient 10.10-14.26,
  hero-muted/hero 9.94; dark ink/background 17.52, muted/surface 8.78,
  action text 8.27, accent/selection 5.56. All at or above 4.8:1.
- Breakpoint structure for 320/390/768/1280px inspected in code: fluid
  layout, small-height and small-width rules retained from v2.1.0, desktop
  column at 900px, Home Sky two columns; enlarged-text reachability rests
  on the same fluid grids and 44px targets, unproven on a device.
- Keyboard: native buttons/inputs/selects, `aria-pressed` segmented
  controls, visible `:focus-visible` ring in both themes; dialogs keep
  their existing behaviour.
- States: empty, loading, success and error states are the v2.1.0 designed
  states, recoloured by token remapping only; no state logic changed.

## Still to verify

- Daniele's iPhone test of v2.2.0 in both themes: hero legibility over
  the map, label readability, thumb reach of the coral action, onboard
  Exit, share picture, outdoor contrast.
- Screenshots at 320/390/768/1280px in light and dark, keyboard walk and
  enlarged-text pass on a real browser/device.
- Existing test suite and `tools/ui_audit.py` run in a normal checkout
  (not executed in this pass).
- Renumber the Cloudflare Worker prompt from v2.2.0 before launching it.

Status: **ready for Daniele's iPhone test** on v2.2.0. No merge, no PR,
no deployment.
