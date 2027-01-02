# FlightHome

FlightHome is a personal ADS-B flight observatory. It shows aircraft near a chosen location, estimates which aircraft may pass closest, and records locally collected observations for later review. It is designed to explain the sky around you rather than reproduce a global flight-tracking service.

On Cloudflare, live positions come from FlyItalyADSB when its key is set (see "Feed limits" below); the Python app uses [adsb.fi](https://adsb.fi/), with [adsb.lol](https://www.adsb.lol/) as backup in both. Route and aircraft metadata are enriched with [HexDB](https://hexdb.io/) when available. No API keys or third-party Python packages are required for the basic Python app.

## Choose a runtime

- **Cloudflare v2.7.0** is live as a private Worker + SQLite Durable Object at
  https://flighthome.hiddenbytes.dev, behind Cloudflare Access (sign-in page
  verified 2 Jan 2027; the repository itself is public, the site is not).
  Start with the [Access, deployment, rollback and iPhone guide](docs/cloudflare.md).
  Set up Access before the custom domain. Use one live tab. History expires
  after 30 days and exports omit observer and view coordinates.
- **Python v2.7.0** remains the local, terminal and Render route. The Python
  setup and history details below apply to that separate database. Its
  exports can include your location. No history is copied between runtimes.

### Worker development

Use Node 24 in the repository root. Run `npm install`, `node --test`,
`npx wrangler deploy --dry-run` and `npx wrangler dev --ip 127.0.0.1`.
Open the loopback HTTP address only. Local development skips Access on
loopback. Use browser GPS or set FLIGHTHOME_LAT and FLIGHTHOME_LON in
an ignored .dev.vars file. Never commit that file or expose the dev server.
Regenerate Python parity data with
`TZ=UTC PYTHONPATH=. python3 tests/worker_golden.py`.
The shared radar HTML contains the original arrival logic. Worker tests
exercise that function directly. Python supplies CPA, search, budget and
Home Sky reference results.

## Python requirements

- Python 3.9 or later
- Internet access for ADS-B and metadata feeds, map tiles, and browser libraries
- A modern browser for the interactive map

The Python application uses the standard library. The browser map loads Leaflet, Leaflet Rotate, and OpenStreetMap tiles. Onboard View can additionally load MapLibre GL JS and OpenFreeMap vector tiles for a dark 3D perspective with extruded OpenStreetMap buildings; these services require no API key or billing account.

## Quick start

```bash
python3 app.py --mappa
```

The map is served locally at `127.0.0.1`; the app prints the selected port and opens the page in your browser. To use the terminal view without a browser:

```bash
python3 app.py --lat 51.5072 --lon -0.1276
```

## Deploy on Render

The repository includes a `render.yaml` Blueprint for a single web service with a persistent disk mounted at `/var/data`. Connect the GitHub repository in Render and create the Blueprint. The service binds to Render's `PORT`, listens on `0.0.0.0`, and does not attempt to open a browser. `/health` is used for health checks. The starter plan is required by the included persistent disk configuration.

Location is optional at deployment time. Without coordinates, the service starts and a visitor can provide a browser GPS location. This location is global to the single service: the most recent visitor setting GPS changes the observer for every open browser, so this mode is suitable for a private/personal deployment. Do not treat it as private per-user location in a public multi-user deployment. For a shared installation with a fixed observer, set `FLIGHTHOME_LAT` and `FLIGHTHOME_LON` together in the Render environment. Treat this as a shared location visible to all visitors. Set `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET` as Render secrets if OpenSky track history is needed.

SQLite history is written to `/var/data/flighthome.sqlite3` by the Blueprint. Do not remove the disk if the history must survive deployments and restarts. SQLite is suitable for this single-process service; a multi-instance deployment requires moving history and shared live state to a network database and coordinating the ADS-B polling worker. Render's ephemeral filesystem without a persistent disk loses local history on restart.

The map starts without a preset location. Select **Use my location** in the browser or provide `--lat` and `--lon`; terminal mode requires both coordinates:

```bash
python3 app.py --lat 45.4642 --lon 9.1900 --mappa
```

## Command-line options

| Option | Default | Description |
| --- | --- | --- |
| `--lat`, `--lon` | None | Observer latitude and longitude; provide both together. Required for terminal mode. |
| `--raggio` | `100` km | Initial map extent in kilometres; live search radius follows the visible map. |
| `--intervallo` | `15` seconds | Delay between ADS-B feed requests. Set to `0` for a one-shot terminal query; the map requires a positive interval. |
| `--mappa` | Off | Open the interactive browser map. |
| `--porta` | Automatic | Local HTTP port for the map; `0` selects a free port. |
| `--database` | `flighthome.sqlite3` | SQLite history file path. |
| `--storico-intervallo` | `60` seconds | How often to save an observation sample. |
| `--giorni-storico` | Deprecated | Accepted for backward compatibility and ignored; history is retained indefinitely. |

Example with a wider radius and a faster feed interval:

```bash
python3 app.py --lat 45.4642 --lon 9.1900 --raggio 150 --intervallo 10 --mappa
```

## The interface

The interface is in Italian. FlightHome opens on a full-screen live map with three tabs: **Cielo**, **Cerca** and **Archivio**. Cielo shows one small card for the next pass and a time-ordered list, closed by default. Panels follow the Avorio e Corallo visual language (ivory background, white or dark-green surfaces, a dark-green gradient reserved for the dominant summary on each screen, coral for the one primary action) over the live map; on wide screens they form one column on the left, and Home Sky spreads over two columns. Tap a sheet's title to expand or collapse it. The build you are looking at is under the name, for example `v2.7.0`, followed on Render by the deployed commit; `/health` reports the same values.

- **Sky** answers "which aircraft passes near me, and when". The large number counts down to the closest pass predicted within 10 km. If nothing is due that close, it shows the best pass farther out and says so. The list below is ordered by pass time.
- **Map** shows aircraft with their callsign and the minutes to their closest pass. Crowded markers and labels yield to the selected flight and approaching aircraft. Zoom in or use the list to find the others. Silhouettes show the aircraft family; coral marks you, aircraft predicted within 10 km and the flight you follow. There are no distance rings.
- **Flight** follows one aircraft, from a tap on the map, a row in a list or a search.
- **Home Sky** summarises the local archive and replays it on the map.

Live ADS-B queries follow the map centre and visible extent. Passes stay relative to the observer: when you look elsewhere, Sky keeps the last sample that covered your location and shows its age. The public request is capped at 250 nautical miles (about 463 km). Above a 120 km radius, FlightHome shows the 120 flights nearest to the map centre.

The status next to the name shows the age of the latest ADS-B sample, or that the feed is limited, stale or offline. **Settings** has today’s provider counts, backup allowance, polling interval and reason, the map legend, location, alerts and the map light.

### Follow a flight by number

A matching ticket number leads the result, followed by the broadcast callsign. Type `BA249`, `BAW249`, a registration such as `G-ZBJJ` or an ICAO address. Aircraft broadcast ICAO callsigns, so FlightHome translates about 120 IATA prefixes with a built-in table, trying up to three callsign prefixes where a group shares one code. Many short-haul flights use a callsign unrelated to the ticket number (`SHT13Y`, `EZY47QX`); no free source maps those, so search by registration instead.

The flight view shows, in order:

1. **Estimated time to arrival.** A straight line to the destination on file at the current speed, with a cruise speed assumed while climbing and a slower final 80 km. Winds, routing and holding are not modelled. The estimate is withheld, with the reason, when the route on file does not fit the aircraft's position or direction.
2. **Closest pass to you**, or that the aircraft is moving away, or lands first. A dashed line joins the aircraft and **YOU**.
3. Altitude, speed, heading, distance, position, and the source and age of the data. Everything else is under **All flight data**.

A solid line is the observed track; a dotted line is the indicative route on file. A flight outside the live area is not polled separately: **Refresh position** asks the feed again.

### Map light

**Settings › Appearance** chooses System, Light or Dark for panels and text, remembered on the device. Separately, the map light follows the sun at the observer's location: day, sunset (also used at sunrise) or night, and **Settings › Map light** pins one of them; it changes only the map (tiles, sky, aircraft and lines), never the panel theme. Settings shows the measured marker update rate.

### Onboard view

Follow a flight and choose **Onboard view** to look along its heading from its reported altitude, with your location marked **YOU** and a line to it. The view uses [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) with the [OpenFreeMap](https://openfreemap.org/) dark vector style and [Mapterhorn](https://mapterhorn.com/data-access/) terrain, and extrudes buildings where OpenStreetMap has heights. These services need no key or billing account and offer no availability guarantee. Position and altitude are feed estimates, not flight-grade data, and this is a vector map, not imagery. Without WebGL, FlightHome shows a tilted flat map instead.

### Flight tracks and estimates

Selecting an aircraft requests its track from the experimental OpenSky Tracks endpoint. If that is unavailable, FlightHome uses locally recorded samples. An airport sequence associated with a callsign is indicative and does not prove the actual path.

OpenSky access requires free OAuth client credentials. Set `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET` before starting FlightHome:

```bash
export OPENSKY_CLIENT_ID='your-client-id'
export OPENSKY_CLIENT_SECRET='your-client-secret'
python3 app.py --mappa
```

The closest point of approach (CPA) is estimated for up to 15 minutes from position, speed, heading and vertical rate. It is a linear projection: turns, altitude changes, stale samples and incomplete vectors make it inaccurate. No estimate is shown when speed or heading is missing. FlightHome does not detect aircraft noise.

## Persistent local history

Whenever FlightHome runs, with or without the browser map, it records ADS-B samples in `flighthome.sqlite3` beside `app.py` by default. SQLite keeps the data across restarts, and FlightHome does not automatically prune or expose an in-app delete action for history. The default sampling interval is 60 seconds and can be configured:

```bash
python3 app.py --mappa --storico-intervallo 30
python3 app.py --mappa --database ~/Documents/my-flight-history.sqlite3
```

History starts when the application is run; no earlier data is backfilled. Existing databases are migrated additively. New fields are populated only by future samples. The database remains on the computer and is excluded from version control.

**Home Sky** leads with the number of different aircraft observed in the last 24 hours, 7 days or 30 days, then hourly activity, sample quality and top routes. Totals, operators, models, altitudes, types, callsigns and directions are in expandable sections, with CSV and JSON exports. The quality score is the equal-weight mean of continuity, fresh positions, and route, operator and model coverage; it is a diagnostic summary, not a guarantee that the sample represents all traffic. Airports and known operators are normalized to stable codes during ingestion, and additive startup migrations backfill existing records.

**Create recap** draws a PNG of the last seven days, and **Share** in the flight view draws one of the followed aircraft, both in the browser. Pictures never contain the observer's coordinates unless **Include my location** is switched on for that picture; the switch is off every time. The CSV and JSON archive exports are complete data files and do include observer coordinates.

Observed distance is the sum of locally sampled position-to-position segments; it is not the aircraft's full-flight distance. Planned route distance is an orthodromic estimate between known airports. A session is split after more than three minutes without samples or when its callsign changes, so gaps are not treated as observed travel. Sample counts are repeated detections, not unique flights. Metadata may be missing or incomplete.

Monitoring continuity counts time between successful scans only when the interval is at most three minutes, divided by elapsed time between the first and last scan in the selected window. Longer intervals count as gaps. A position is considered fresh at 30 seconds or less. Period comparisons are marked preliminary until the window covers at least five days, continuity is at least 70%, and there are no gaps over three minutes. These thresholds are operational guardrails, not proof of statistical representativeness. Historical map centers that were never stored cannot be reconstructed; migrations retain the observer coordinates as an explicitly labelled area proxy.

Stop FlightHome with `Ctrl+C` before copying the SQLite database for a full backup; SQLite uses WAL mode. The database can be opened with standard SQLite tools.

## Alerts and location

**Pass alerts** (in Settings and in the flight view) warn when an aircraft is predicted within the chosen distance and time. They appear inside the page and, where the browser supports and allows it, as system notifications. The page must stay open, and each aircraft alerts at most once every 30 minutes. Safari on iPhone does not offer system notifications to ordinary web pages, so alerts there appear inside the page only.

**Use my location** asks the browser for permission and sends the coordinates to the FlightHome server, which uses them for its feed request.

## Feed limits and data freshness

One server poll serves all viewers. A visible page reads the local snapshot once a second. While watched, the area poll interval is 15 seconds locally or 30 on Render, configurable with `--intervallo` (minimum 10 seconds). Without a viewer for more than two minutes the map server samples every five minutes, so short passes can be missed. Movement estimates stop after 90 seconds and never enter history.

Checked 28 December 2026 for **personal, non-commercial use**.

- The Cloudflare Worker uses [FlyItalyADSB](https://flyitalyadsb.com/data/api/) as primary when the `FLYITALYADSB_API_KEY` secret is set, because adsb.fi refuses requests from Workers. Free key: 30 requests a minute, 300,000 a month, 500 km radius; data CC BY-SA 4.0 with credit. Checked 30 December 2026. The Python app keeps adsb.fi.
- [adsb.fi terms](https://github.com/adsbfi/opendata) require credit and a [homepage link](https://adsb.fi/). No licensing, resale or rental. As-is service, one public request per second, no daily cap published. Invalid requests count. Area polls and searches share a lock and spacing of at least 1.05 seconds between attempts.
- [adsb.lol](https://www.adsb.lol/docs/open-data/api) publishes under ODbL 1.0. Per IP without key 500/day, adhoc 1,000/day, feeders 7,200/day with a 2 GB cap. FlightHome uses no key and charges every attempt before sending. SQLite limits this installation to 400 per UTC day, with the last 50 for searches only. Each query uses at most four attempts across providers. Other installations sharing an IP can consume the upstream allowance independently.
- Timeout, invalid response, rate limit or server failure triggers labelled fallback. A valid empty answer stays empty. Retries back off independently up to five minutes, with at least a minute before retrying the primary. A longer upstream `Retry-After` takes precedence over the local schedule. Set `FLIGHTHOME_PRIMARY=off` only to test fallback. Remove it to resume normal operation.

Aircraft on the ground, aircraft without a numeric altitude, and flights without both recognized airports are omitted from the nearby-flight list. Aircraft proximity does not mean the aircraft is directly overhead: FlightHome reports horizontal distance and reported altitude. Coverage and metadata depend on the public feeds.

## Development

```bash
python3 -m unittest discover -s tests   # providers, quota, search and UI checks
python3 tools/ui_audit.py               # type sizes and spacing outside the system
```

The interface is `radar.html`: Avorio e Corallo tokens (`--ac-*`, high-contrast primary action) first, then layout, then behaviour. Spacing is a multiple of 4, text is 16px with 14px notes and 24-31px titles plus the hero number. [Avorio e Corallo report](docs/avorio-corallo/REPORT.md); [v2.1 report and phone test](docs/v21/REPORT.md). Evidence for the 2.0 redesign is in [docs/redesign-reel-ui](docs/redesign-reel-ui/REPORT.md).

## Data sources and acknowledgements

- [FlyItalyADSB](https://flyitalyadsb.com/) — primary live positions and search on Cloudflare (CC BY-SA 4.0)
- [adsb.fi](https://adsb.fi/) — primary live positions and search for the Python app
- [adsb.lol](https://www.adsb.lol/docs/open-data/api) — backup positions and search
- [HexDB](https://hexdb.io/) — aircraft and route metadata when available
- [OpenStreetMap](https://www.openstreetmap.org/copyright) — map tiles
- [Leaflet](https://leafletjs.com/) and [Leaflet Rotate](https://github.com/tomickigrzegorz/leaflet-rotate) — browser mapping

Press `Ctrl+C` to stop the application and local map server.
