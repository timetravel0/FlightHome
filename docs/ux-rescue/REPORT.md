# UX rescue on iPhone — v2.4.0 (30 December 2026)

Status: **ready for Daniele's iPhone judgement**, with the hosted feed still
broken (first residual). Everything below is Chromium evidence, not iPhone proof.

## Residuals, first

1. **The hosted feed delivers no aircraft.** Cloudflare subrequest analytics
   for the Worker, 30 December, 07:00 UTC hour (read-only query): adsb.fi
   answered 403 three times of three, adsb.lol 429 three times of three. It was
   not first-sample warm-up. From the build sandbox adsb.fi answered 200 with
   the same User-Agent, so the likely cause (not proven) is that adsb.fi refuses
   Cloudflare egress and adsb.lol's per-IP daily limit is consumed on shared
   Cloudflare addresses. v2.4.0 says so in plain words; it does **not** fix it.
   A fix changes where or from whom data comes: owner decision.
2. Nothing tried on a physical iPhone. Safe-area insets were emulated
   (47 px top, 34 px bottom).
3. Onboard 3D Exit, feed behaviour over a full day and free-plan quota with two
   tabs remain unproven.
4. The Python app does not report per-provider HTTP status; it shows the generic
   "providers did not answer" line.
5. At 200% text, long header phrases take a second row and short screens show
   only the first row of a list. Lists scroll.
6. Daniele's screen was not tested with a Turin observer; captures use central
   London, which has dense traffic.

## What was wrong and what changed

| Defect | Cause | Now |
|---|---|---|
| Tab bar cut, attribution over it | A script set the tab bar offset from the credit strip height and ignored the safe area, so the strip covered the bar | Tab bar placed by CSS above the safe area; credit is a small corner chip stacked above it |
| Two huge empty panels | Fixed sheet heights, hero with a placeholder dash (the "white bar"), opaque scrim down to the hero | Panels sized by content; waiting/empty hero is two lines; lists hidden when empty; scrim only behind the header |
| "Feed · Retry 0 s waiting" | Provider name, countdown and age in one two-line pill | One phrase: Live, Waiting for first sample, Stale, Retrying, Feed down, Backup, Offline, with age |
| No hierarchy | Equal weight header, primary action far from the thumb | Small title and version, icon for Settings, coral Follow / Use my location above the list |
| Oversized YOU | 24 px label and large dot | 16 px label, 14 px dot |
| Home Sky stacked empty cards | Cards shown in every state | Loading, empty and error show one line; recap and replay follow the period selector |

Backend: `/data` gains `problems` (HTTP status of each failing provider), used
for the wording in Sky and Settings.

The map credit links are 24 px high (the 44 px rule still applies to commands).

## Evidence

Live London traffic through the Python app; states (waiting, down, stale,
retrying, empty, errors, search outcomes) by altering responses in the browser.
24 states × 320/390/768/1280 px × light/dark: no automatic findings for tab bar
position, credit overlap, horizontal scroll, covered or under-44px commands or
header wrapping. Contact sheets were also read by eye.

[Before, 390](before-390.jpg) · After: [320](after-320.jpg), [390](after-390.jpg),
[768](after-768.jpg), [1280](after-1280.jpg)

Keyboard walk at 1280 px reached every visible command (the three export
buttons sit in a closed disclosure); Settings returns focus. Reduced motion,
text at 130% and 200%, 390×664, 375×548 and 844×390 were also captured.

`node --test` 7/7 (it failed before this round on a stale version assertion),
Python 24/24, `tools/ui_audit.py` 0, `wrangler deploy --dry-run` passed.
