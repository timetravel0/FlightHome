# Reel-style redesign: evidence and residuals

[Next version • v2.1.0 multi-provider report](../v21/REPORT.md)

Version **2.0.0**, branch `redesign/reel-ui`, 28 December 2026. Status: **ready for Daniele's iPhone test**. Brief: [claude-prompt-redesign-reel-ui.md](../claude-prompt-redesign-reel-ui.md).

## How it was tested

Real adsb.lol and HexDB responses recorded over London were replayed, so before and after start from the same sample. The observer is the README example location. The seven-day archive behind the Home Sky pictures is synthetic (real aircraft, invented times) and exists only in the test setup; nothing synthetic ships. Browsers: Chromium at 390 × 844, 390 × 664, 320 × 568, 844 × 390, 820 × 1180 and 1440 × 900, and desktop WebKit 26.6 at iPhone size.

**Neither browser proves iPhone behaviour.** Touch feel, Safari toolbars, real frame rate with blur, outdoor readability and saving or sharing the PNG need the phone.

## Gates

| Milestone | Evidence |
| --- | --- |
| M0 Baseline | `before-*`. On iPhone width: 10 font sizes in the page (7 to 22px), spacing of 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 18 and 20px. Search, closest pass and history worked. The onboard 3D view did not: see findings. |
| M1 Design system | `tools/ui_audit.py`: 0 values outside the scale. Old screens unchanged at that commit. |
| M2 Sky and Map | `after-iphone-sky-*`, `after-iphone-map-*`. Labels 12px bold, 0 overlaps among 34. Touch pan, pinch and tap work. Update rates below. |
| M3 Flight | `after-iphone-flight-*`. Live search of `BA505` found `BAW505`, LIS to LHR (`live-ba505-first-pass`). Closest pass checked against an independent second-by-second projection: within 0.2 km and 2 s. |
| M4 Home Sky and sharing | `after-iphone-home-*`, `after-iphone-recap`, `export-*`. Every string drawn into the PNG was captured: no observer coordinates by default, none in file metadata, present only after opting in. |
| M5 Light and accessibility | Same screens in `-day`, `-sunset`, `-night`. Worst text contrast 4.8:1, computed over pure black and pure white tiles. Rendered sweep: 0 sizes or gaps outside the system, 0 old components. Focus visible, reduced motion respected, targets at least 44px. |
| M6 Version and docs | Badge `v2.0.0` under the name and in Settings, with the commit on Render; also in `/health`. |

### Marker updates per second, 63 aircraft

| Browser | Before | After |
| --- | --- | --- |
| Chromium | 10.4 | 10.0 |
| Chromium, CPU slowed 4× | 10.4 | 10.0 |
| WebKit, no GPU | 8.9 to 9.6 | 9.7 to 9.9; 7.4 in an earlier run with blur, 10.1 once blur turned off |

The old figure includes one extra update per second from redrawing every icon each second, which the new code avoids. Because blur is the main cost, it turns off by itself after two slow 3-second windows. Settings › Live feed shows the measured rate on the device in use.

## Findings

- **Onboard 3D never started here before this work.** MapLibre 5.6.2 returned an undefined `roll`, the camera move threw, and the CSS fallback appeared. Fixed.
- **The first live arrival estimate was wrong**: "5 min" to Heathrow with a closest pass at 6:47. The estimate now slows the last 80 km, and the pill says when the flight lands before passing.
- **Routes on file can be wrong.** `THY7AH` was filed IST to WAW while over London. FlightHome now withholds the arrival estimate and says why.

## Decisions taken from the brief

- "Near you" means a predicted pass within 10 km. At 25 km almost every aircraft over London was highlighted.
- Map label minutes are time to the closest pass, not to landing.
- Aircraft colour now means relevance to you; shape still shows the family.
- Sunrise uses the sunset palette. The sun's height at the observer decides, not the clock.
- Without system notifications, as in Safari on iPhone, alerts appear inside the page.

## Residuals

1. Daniele's iPhone judgement.
2. adsb.lol answered with a limit of 500 requests a day per address. The Render blueprint polls every 30 seconds, 2,880 a day. Intervals were out of scope, so nothing changed.
3. Short-haul callsigns such as `SHT13Y` cannot be matched to ticket numbers with free data. The not-found screen suggests the registration.
4. OpenSky tracks: `fetch_opensky_track` uses an undefined `first_seen` when saving its cache, so tracks fail once credentials are set. The interface falls back to local samples. Not fixed: outside this brief.
5. Terminal mode: `show()` uses `shutil` without importing it and stops at the first list. Also outside this brief.
6. Browser location still changes the observer for everyone on a shared deployment. The interface now says so before asking.
7. The arrival estimate ignores wind, routing and holding.

## iPhone test, about 3 minutes

1. Check that the badge reads `v2.0.0`.
2. Sky: is the countdown the first thing you see? Scroll the list, tap **Follow**.
3. Map: pan and pinch. Are the labels readable? In Settings › Live feed, note updates per second and whether blur is on.
4. Flight: search a flight in the air now by its ticket number, then one that does not exist.
5. Open **Onboard view**, exit, then **Share** and save the picture.
6. Settings › Map light: try Day, Sunset and Night, outdoors if possible.
