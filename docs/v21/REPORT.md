# FlightHome v2.1.0 • 28 December 2026

Branch `redesign/reel-ui`. The badge and Settings should say **v2.1.0**. Render also appends the commit when configured. Local /health returned 2.1.0. No change to main or deployment.

## London and feed limits

On 28 December at 17:17:43 and 17:17:44 UTC the two area requests at the public London example centre, 54 NM, returned 114 aircraft from [adsb.fi](https://adsb.fi/) and 105 from [adsb.lol](https://www.adsb.lol/). The count ratio was 108.6% against the 70% minimum. Of 111 and 103 unique nonempty callsigns, 102 were common (99.0% of the latter). This is one sample, including ground traffic. The fi callsign, registration and hex lookups returned BAW468. With fi explicitly disabled, a separate live server run returned nine filtered flights in a 25 km query, labelled adsb.lol and fallback true.

Area attempts per 86,400 seconds, excluding searches and assuming no wait for metadata or errors. The numbers describe steady modes. The first two minutes after the last viewer can still run at the watched rate.

| Mode | Previous lol | New fi | New lol |
|---|---:|---:|---:|
| Render watched, 30 s | 2,880 | 2,880 | 0 |
| Local watched, 15 s | 5,760 | 5,760 | 0 |
| Unwatched, 300 s | 2,880 Render or 5,760 local | 288 | 0 |
| Watched, full primary outage | 2,880 Render or 5,760 local | ≤1,440 failed probes | ≤350 |
| Idle, full primary outage | same continuous rates | ≤288 failed probes | ≤288 |

Before, 500 requests lasted about 4 h 10 min on Render or 2 h 05 min locally. The fastest allowed area interval is 10 s (8,640/day). fi has no published daily limit and all its requests serialize at ≥1.05 s spacing, below 1/s. During sustained failure its retry delay increases to 300 s. One search costs at most four requests including fallback. lol polls stop at 350 total uses. Searches can use the balance up to 400, leaving 100 below the keyless limit of 500 for a single installation. Searches made early reduce polling capacity. A pure backup day exhausts the poll allocation after about 2 h 55 min watched on Render or 87.5 min locally. After that, old positions are labelled and primary probes continue. No unlimited backup is promised.

SQLite charges unsuccessful requests too. The allowance is local to one database, resets at 00:00 UTC and does not override server Retry-After. Other deployments on the same IP are outside that accounting. Five-minute gaps miss brief passes and reduce archive resolution. [Checked terms](../../README.md#feed-limits-and-data-freshness).

## Browser evidence

Chromium with touch emulation and reduced motion. Rows read left to right. These are browser measurements only. Earlier milestone captures intentionally retain v2.0.0 until the version step.

| Size | Baseline | Candidate | Controlled states |
|---|---|---|---|
| 390 × 844 | [Before](before-390.jpg) | [After](after-390.jpg) | [States](states-390.jpg) |
| 320 × 568 | [Before](before-320.jpg) | [After](after-320.jpg) | [States](states-320.jpg) |

- Paired walkthroughs replay the same 63 airborne aircraft from the lol sample, including entries without known routes. Capture times were rebased. Provider badges and usage counts in replay are test inputs. Map tiles loaded unevenly before the host change. Archive totals reflect repeated local replays. Order is Sky, Map, expanded list, BA875, share, onboard, Home Sky, replay, day/night Settings.
- State sheets cover stale, backup, searches only, exhausted, down, idle, sunset, empty, missing, no position, choice, limited, search budget used, offline provider and weekly share. These are deliberately forced states. [Source and quota](usage.jpg) and [expanded flight](detail.jpg).
- Visible clipped Map labels fell from 8 and 7 to zero. Seven and six visible labels remained on the two Map sizes. No overlapping label rectangles or visible controls below 44 px in the final core walkthrough. Selected aircraft and YOU were checked inside the area between hero and sheet. At very small heights use Flight for telemetry. Dense traffic remains selectable through lists. Far away flights take priority over fitting both ends.
- Marker rate with 63 aircraft was about 10/s before and 11.8–12.0/s after in the final core pass. A previous capture dipped to 9.8/s while sharing. Blur switches off after two consecutive three-second readings below 10. Static audit passed. Text on glass and raised panels over black/white tested at minimum 4.91 day, 5.03 sunset, 4.81 night (rounded).

## Real end-to-end run

[Live Chromium walkthrough](live.jpg) on the v2.1.0 candidate, London, about 17:30 UTC. Sky, Map, ticket, expanded, Settings. Primary area response yielded 45 displayed flights after route filtering. Search BA373 returned BAW373 (TLS to LHR on file) on the first lookup. Settings showed three fi requests, zero lol. A cold HexDB cache can delay the map substantially. The live capture exposed two polish issues subsequently addressed. The header now distinguishes a newer flight fix from the area sample and YOU moves above its dot when the followed marker passes below it. See [controlled close pass](close.jpg).

| BAW373 sample | Linear app prediction | Independent great-circle scan, every second |
|---|---|---|
| Initial area | 241.82 s, 0.807 km | 242 s, 0.856 km |
| Ticket lookup | 196.75 s, 9.689 km | 197 s, 9.716 km |

Different fixes reflect a changing track. Both computations use each fix’s own ground vector. The search pill correctly warned that the predicted landing came first. These are estimates, never a promise of an overflight.

## Regression checks

Both NameErrors reproduced before their respective fixes. Mocked OpenSky tracks now persist under the track start or earliest usable sample, and a second call reads SQLite. A populated terminal map and table render after restoring the shutil import. 19 tests pass with `python -m unittest discover -s tests`, and `python tools/ui_audit.py` reports zero exceptions.

## Residuals and three-minute iPhone test

Physical Safari, touch, outdoor contrast, blur performance and PNG sharing need a device. In software Chromium the 390 px onboard view rendered, then one exit click timed out. The 320 px sheet captures loading. Short runs exited with Escape. Test the Exit button on the phone. Shared GPS still moves the observer for everyone. Ticket aliases cannot resolve all alphanumeric short-haul callsigns. Routes can be wrong, and wind, holding and turns affect predictions. No OpenSky account used.

1. **0:00–0:30** Confirm v2.1.0 in Settings. Check that Sky reads naturally in minutes and seconds and the source has an age.
2. **0:30–1:10** Pan and pinch Map, expand Incoming, then collapse. Check labels, YOU and all credits. Try daylight and night. Note the marker rate under Live feed.
3. **1:10–2:00** Search an airborne flight by ticket. Confirm number first, callsign second, arrival, pass pill and dashed line. Expand the sheet. Check the plane stays visible.
4. **2:00–2:35** Enter Onboard and tap Exit. Share a picture without location, then try a nonexistent flight.
5. **2:35–3:00** Open Home Sky and replay. Recheck Settings for both counters and the remaining allowance.

**Ready for Daniele’s iPhone test.**
