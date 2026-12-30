# FlightHome v2.3.0 • private Cloudflare trial

The candidate is on `cloudflare/worker-do`. No Worker, Access application,
DNS change, deployment or main promotion was performed. Keep Render available.
Only Daniele should perform the following account operations.

## Protect first

1. Confirm the correct Cloudflare account controls hiddenbytes.dev. Check
   Workers & Pages usage, existing DNS and routes. Stop if the hostname or
   Worker name is already in use or the dashboard requests a paid plan.
2. In Cloudflare One → Access controls → Applications → Add an application →
   Self-hosted and private, name it FlightHome. Add public hostname
   `flighthome.hiddenbytes.dev`, no path (cover every path). Use your
   configured identity provider or email one-time PIN. Add one **Allow**
   policy, Include → Emails → your one exact address. No Everyone, domain-wide
   allow, Bypass, service token or overlapping path bypass. Save. Check the
   policy tester with your address and another address. Keep this protection
   in place through rollback. No tunnel or public preview is needed.
3. In that application's details copy its Application Audience (AUD) tag.
   In Cloudflare One settings find the team domain. The issuer has the form
   `https://TEAM.cloudflareaccess.com` with no trailing slash. These are
   identifiers, not signing keys. The edge policy selects the person.
   The Worker additionally validates the signed assertion, expiry, issuer,
   audience and presence of an email. It denies hosted requests until configured.

## Test the candidate before promoting main

The existing main is Python-only. Pointing Builds at it today would not test
this port. Use the protected hostname for the trial. There is no preview URL.

4. Workers & Pages → Create application → import a Git repository → GitHub.
   Authorize access to timetravel0/FlightHome only. Select that repository.
   Name the Worker `flighthome`. Set root directory `/`, leave Build command
   empty, use `npx wrangler deploy` as Deploy command, disable non-production
   branch builds and previews. Use Node 24. For the **trial only** select
   `cloudflare/worker-do` as the deploy branch. If the creation wizard
   only offers main, instead check out that branch locally, run `npm install`,
   `npx wrangler login`, verify the account with `npx wrangler whoami` and
   run `npx wrangler deploy` from the repository root. Connect Git through
   Settings → Build after promotion in step 8. Never deploy Python main as
   the trial. Never grant access to all repositories just to proceed.
5. Review the first deployment. The configuration binds SKY to SQLite
   class Sky, migration v1, and declares the custom domain. Check Settings →
   Domains & Routes. Only the protected hostname should serve the Worker.
   Keep workers.dev and Preview URLs disabled. Do not create a second
   route or manually create another Durable Object. Before adding location,
   verify the redirect in step 7.
6. Worker → Settings → Variables and Secrets → Add → Secret. Use runtime
   secrets for these values so future Builds preserve them. Save and deploy
   the updated version. Do not use Build variables or put values in Git.

   | Name | Value |
   | --- | --- |
   | ACCESS_TEAM_DOMAIN | Full team issuer URL from step 3 |
   | ACCESS_AUD | Application AUD from step 3 |
   | FLIGHTHOME_LAT | Latitude in decimal degrees |
   | FLIGHTHOME_LON | Longitude in decimal degrees |
   | FLYITALYADSB_API_KEY | Free key from flyitalyadsb.com. Makes it the primary feed; without it adsb.fi, which refuses Workers |
  | OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET | Optional pair for full tracks only |

   Omit both location values for GPS-only operation. A browser location
   persists in the shared object and overrides configured coordinates.
   Do not enable request-body or header logging. Map tiles and ADS-B area
   calls necessarily disclose the queried area to external providers.
   The private API contains map and location data. CSV/JSON archives omit
   observer and view coordinates. Aircraft positions remain in the archive.
7. From a signed-out private session open the root and /health. Both should
   redirect to Access. Check the first response without following redirects.

   ```sh
   curl -sS -D - -o /dev/null https://flighthome.hiddenbytes.dev/health
   curl -sS -D - -o /dev/null https://flighthome.hiddenbytes.dev/data
   ```

   Expect a 302 to the team Access login. A signed-out 200 is a failed gate.
   If there is no Access redirect, detach the domain and correct the policy
   before continuing. After signing in with the allowed email, /health must
   return status ok, version 2.3.0, commit null. A signed-in 403 usually
   means an incorrect issuer or AUD. Open the UI to start the alarm.
   Confirm v2.3.0 under the name and in Settings. At narrow widths use
   Settings. Test another email in a separate session for denial.
8. Only after the phone test and your promotion decision, merge the candidate
   into main. In Settings → Build connect Git if necessary, set **production
   branch main**, root `/`, deploy command `npx wrangler deploy`, no separate
   build command and no preview builds. Check the deployed SHA and repeat
   step 7. Avoid commit messages that suppress CI.

## Three minutes in Safari

- 0:00–0:30 Sign in, check the version in Settings, the fresh source and
  both counters. Switch Appearance Light → Dark → System.
- 0:30–1:00 Compare Sky and Map. Pinch, pan, expand Incoming and collapse.
  Check YOU, marker contrast and all credits.
- 1:00–1:45 Search an airborne ticket. Verify ticket, callsign, arrival or
  reason withheld, closest pass and expanded details. Share with location off.
- 1:45–2:20 Enter Onboard and tap Exit after terrain loads. Check responsiveness
  on real hardware. Try an unknown flight and retry.
- 2:20–3:00 Open Home Sky and replay. Check a CSV for omitted observer and
  view fields. Reopen Settings for quota and cadence. Sign out and recheck Access.

## Free capacity and failure modes • 29 December 2026

Account quotas include other projects. Check available headroom before use.

| Dimension | Estimate and action |
| --- | --- |
| Worker | 100,000 requests/day. One always-open tab at 1 Hz uses up to 86,400 plus navigation, search and reports. Hidden tabs still request data. Close duplicate tabs. Exhaustion returns error 1027 until UTC reset. |
| Durable Object | 100,000 requests/day including alarms. One continuous viewer is 86,400 reads plus 2,880 alarms a day. A closed or hidden UI polls nothing: the alarm stops 45 s after the last visible page. Continuous residency at 0.125 GB costs 10,800 of 13,000 GB-s/day. Exhaustion interrupts object service. |
| CPU | Worker 10 ms per request. DO default 30 s per request or alarm. Overruns can abort the invocation. Network waiting is separate. Local Node CPU per stored JSON response was 0.36 ms for 21,892 characters over 10,000 iterations. Archive inserts averaged 3.9/23.9 ms for 13/148 airborne, 100 scans each. These measure components, excluding edge JWT verification and provider I/O. Check real CPU and errors under Metrics after deployment. |
| Subrequests | 50 per Free invocation, six simultaneous connections. Up to four feed attempts plus 44 HexDB requests, five concurrent enrichments. Cold metadata fills over subsequent polls. Missing routes hide map entries. Search can display unknown routes. |
| SQLite | 5M row reads and 100k writes/day, 1 GB/object, 5 GB/account. One compressed row per successful history sample, at most 2,880/day, none while the app is closed. At steady state two archive writes plus one eviction per sample, roughly six other writes per normal alarm and ≤2,880 persisted viewer checkpoints give roughly 24,480 writes before extra requests, retries, indexes and storage bookkeeping. A 30-day report reads up to 43,200 scans, a sessions download up to twice that. Repeated long reports can exhaust reads or CPU. At a daily limit operations may fail until UTC reset. Full storage prevents writes until space is freed. Monitor storage and reduce the map radius early. |
| Provider | FlyItalyADSB first when its key is set (300,000 requests a month), otherwise adsb.fi. Failures back off and permit a labelled adsb.lol fallback. The shared backup stops polls at 350 total uses and searches at 400, resets 00:00 UTC. Failed dispatches count. Primary probes continue. Do not operate two installations as a way to extend provider quotas. |

Six local live scans contained 161 observations of 39 aircraft. Mean compressed
payload plus metadata was 4,897 bytes, around 212 MB for 43,200 such scans.
The 250 NM raw stress sample projected 582 MB including SQLite pages before
HexDB enrichment. Sustained dense operation can exceed 1 GB. This is a
personal single-viewer estimate, not a guarantee for every map extent.
Inspect Metrics after a representative day, including existing account usage.
No automatic paid upgrade is part of this design.

## Rollback and limitations

Set runtime secret FLIGHTHOME_PAUSED to 1 and deploy the new settings.
The next alarm returns without rescheduling and data routes return 503.
Check that the counters stop. Disable automatic builds, detach the custom
domain if needed and leave Access enabled. Use the original Render URL and
unchanged render.yaml with its existing disk, or run the Python app locally.
Do not delete the object or assume the histories synchronize. Remove the pause
setting and reopen the app to resume. For a bad update after the initial
deployment, choose a compatible earlier version under Deployments → Rollback.
Do not roll back across incompatible storage migrations.

Local tests used a loopback HTTPS relay to reach real feeds from sandboxed
Wrangler. No deployed Access session, real OpenSky credentials or physical
iPhone was tested. Full 3D Exit timed out in software Chromium. Tilted fallback
Exit succeeded. See [progress and screenshots](PROGRESS.md). Reports use UTC.
Sessions spanning a report boundary count in-window points. Export order
and tied rankings may differ from Python. No old SQLite import is performed.

## Official references

[Workers limits](https://developers.cloudflare.com/workers/platform/limits/) ·
[Object limits](https://developers.cloudflare.com/durable-objects/platform/limits/) ·
[Object pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) ·
[Alarms](https://developers.cloudflare.com/durable-objects/api/alarms/) ·
[Access setup](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) ·
[JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) ·
[Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) ·
[Runtime secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
