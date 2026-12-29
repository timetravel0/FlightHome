import { gzipSync, gunzipSync } from "node:zlib";
import { distance, flight, valid } from "./flights.js";
import { reports } from "./reports.js";
const pack = (x) => gzipSync(JSON.stringify(x)),
  unpack = (x) => JSON.parse(gunzipSync(new Uint8Array(x)).toString());
const day = 86400;
const fields =
  "hex callsign registration aircraft_type lat lon altitude_ft speed_kt heading_deg vertical_rate_fpm squawk position_source position_age_s origin destination route_airports_json airline_code company origin_code destination_code operator_key aircraft_model manufacturer planned_route_km session_distance_km session_id".split(
    " ",
  );
const sessionFields =
  "session_id hex callsign first_seen last_seen origin destination route_airports_json airline_code company origin_code destination_code operator_key registration aircraft_type aircraft_model manufacturer planned_route_km observed_distance_km track_points max_altitude_ft min_altitude_ft average_speed_kt speed_samples last_lat last_lon".split(
    " ",
  );
const pick = (keys, o) =>
  Object.fromEntries(keys.map((k) => [k, o[k] ?? null]));
const code = (a) => a?.iata || a?.icao || null;
export function record(p, f, active, t, id) {
  const stops = f.route_airports;
  let row = pick(fields, {
    ...f,
    registration: f.registration || null,
    callsign: p.flight || null,
    airline_code: p.flight?.slice(0, 3) || null,
    origin: f.origin === "N/A" ? null : f.origin,
    destination: f.destination === "N/A" ? null : f.destination,
    origin_code: code(stops[0]),
    destination_code: code(stops.at(-1)),
    aircraft_model:
      f.model === "Type unavailable" ||
      (f.model === p.t && !p.desc && f.origin === "N/A")
        ? null
        : f.model,
    route_airports_json: stops.length ? JSON.stringify(stops) : null,
  });
  let s = active.get(p.hex);
  if (
    !s ||
    t - s.last_seen > 180 ||
    (row.callsign && s.callsign && row.callsign !== s.callsign)
  ) {
    s = {
      session_id: id,
      first_seen: t,
      track_points: 0,
      speed_samples: 0,
      sum: 0,
      observed_distance_km: 0,
    };
    active.set(p.hex, s);
  } else
    s.observed_distance_km += distance({ lat: s.last_lat, lon: s.last_lon }, p);
  for (let k of sessionFields) if (row[k] != null) s[k] = row[k];
  s.last_seen = t;
  s.last_lat = p.lat;
  s.last_lon = p.lon;
  s.track_points++;
  if (row.altitude_ft != null) {
    s.max_altitude_ft = Math.max(
      s.max_altitude_ft ?? -Infinity,
      row.altitude_ft,
    );
    s.min_altitude_ft = Math.min(
      s.min_altitude_ft ?? Infinity,
      row.altitude_ft,
    );
  }
  if (p.gs != null) {
    s.sum += p.gs;
    s.speed_samples++;
    s.average_speed_kt = +(s.sum / s.speed_samples).toFixed(1);
  }
  row.session_id = s.session_id;
  row.session_distance_km = s.observed_distance_km;
  return row;
}
export class Archive {
  constructor(db) {
    this.db = db;
    this.sql = db.sql.exec.bind(db.sql);
    this.sql(
      "CREATE TABLE IF NOT EXISTS scans(t INTEGER PRIMARY KEY, meta TEXT, observations BLOB)",
    );
    this.sql(
      "CREATE TABLE IF NOT EXISTS flight_sessions(id INTEGER PRIMARY KEY, t INTEGER, active BLOB)",
    );
    this.sql(
      "CREATE TABLE IF NOT EXISTS external_tracks(hex TEXT PRIMARY KEY,t INTEGER,points BLOB)",
    );
  }
  prune(t) {
    this.sql("DELETE FROM flight_sessions WHERE t<?",t-180)
    this.sql("DELETE FROM scans WHERE t<?", t - 30 * day);
    this.sql("DELETE FROM external_tracks WHERE t<?", t - 300);
  }
  save(rows, o, v, cache, t) {
    this.prune(t);
    let prev = this.sql(
      "SELECT t,active FROM flight_sessions WHERE id=1",
    ).toArray()[0];
    if (prev && t - prev.t < 60) return;
    let active = new Map(
      prev && t - prev.t <= 180
        ? unpack(prev.active)
            .filter((s) => t - s.last_seen <= 180)
            .map((s) => [s.hex, s])
        : [],
    );
    const meta = {
      id: t,
      captured_at: t,
      observer_lat: o.lat,
      observer_lon: o.lon,
      view_lat: v.lat,
      view_lon: v.lon,
      view_center_source: "recorded",
      query_radius_km: v.radius,
      radius_km: v.radius,
    };
    const obs = [];
    for (let p of new Map(rows.map((p) => [p.hex, p])).values()) {
      if (!valid(p) || p.alt_baro === "ground") continue;
      let r = record(
        p,
        flight(p, o, v, cache),
        active,
        t,
        t * 10000 + obs.length,
      );
      const raw = pick(
        "hex flight r t desc ownOp type lat lon alt_baro alt_geom gs track baro_rate geom_rate seen seen_pos mlat squawk category emergency messages"
          .split(" ")
          .filter((k) => p[k] != null),
        p,
      );

      const session = active.get(p.hex);
      obs.push([
        raw,
        r.registration,
        r.route_airports_json,
        r.company,
        r.aircraft_model,
        r.manufacturer,
        r.session_distance_km,
        r.session_id,
        session.first_seen,
        session.track_points,
        session.max_altitude_ft,
        session.min_altitude_ft,
        session.average_speed_kt,
        session.speed_samples,
        r.origin,
        r.destination,
        r.aircraft_type,
      ]);
    }
    const packed = pack(obs),
      state = pack([...active.values()]);
    this.db.transactionSync(() => {
      this.sql(
        "INSERT INTO scans VALUES(?,?,?)",
        t,
        JSON.stringify(meta),
        packed,
      );
      this.sql(
        "INSERT OR REPLACE INTO flight_sessions VALUES(1,?,?)",
        t,
        state,
      );
    });
    this.cached = null;
  }
  *frames(start, end, column) {
    for (let row of this.sql(
      "SELECT t,meta,observations FROM scans WHERE t BETWEEN ? AND ? ORDER BY t",
      start,
      end,
    )) {
      const meta = JSON.parse(row.meta);
      yield [
        meta,
        unpack(row.observations).map(
          ([
            p,
            registration,
            route_airports_json,
            company,
            aircraft_model,
            manufacturer,
            session_distance_km,
            session_id,
            first_seen,
            track_points,
            max_altitude_ft,
            min_altitude_ft,
            average_speed_kt,
            speed_samples,
            origin,
            destination,
            aircraft_type,
          ]) => {
            const stops = JSON.parse(route_airports_json || "[]"),
              points = stops.filter(valid);
            const planned_route_km =
              points.length < 2
                ? null
                : points
                    .slice(1)
                    .reduce((s, a, i) => s + distance(points[i], a), 0);
            const r = {
              hex: p.hex,
              callsign: p.flight || null,
              registration,
              aircraft_type,
              lat: p.lat,
              lon: p.lon,
              altitude_ft: p.alt_baro ?? p.alt_geom ?? null,
              speed_kt: p.gs ?? null,
              heading_deg: p.track ?? null,
              vertical_rate_fpm: p.baro_rate ?? p.geom_rate ?? null,
              squawk: p.squawk ?? null,
              position_source:
                p.type === "mlat" || p.mlat?.includes("lat") ? "MLAT" : "ADS-B",
              position_age_s: p.seen_pos ?? p.seen ?? null,
              origin,
              destination,
              route_airports_json,
              airline_code: p.flight?.slice(0, 3) || null,
              company,
              origin_code: code(stops[0]),
              destination_code: code(stops.at(-1)),
              operator_key:
                company
                  ?.toLowerCase()
                  .replace(/[^a-z0-9]+/g, " ")
                  .trim() || null,
              aircraft_model,
              manufacturer,
              planned_route_km,
              session_distance_km,
              session_id,
            };
            if (column === "metrics")
              return [
                r.hex,
                r.callsign,
                r.aircraft_type,
                r.heading_deg,
                r.altitude_ft,
                r.position_source,
                r.position_age_s,
                r.origin_code,
                r.destination_code,
                r.origin,
                r.destination,
                r.operator_key,
                r.company,
                r.aircraft_model,
                r.session_id,
                r.session_distance_km,
                r.planned_route_km,
              ];
            if (column === "flight_sessions")
              return {
                ...r,
                first_seen,
                last_seen: row.t,
                track_points,
                max_altitude_ft,
                min_altitude_ft,
                average_speed_kt,
                speed_samples,
                last_lat: p.lat,
                last_lon: p.lon,
                observed_distance_km: session_distance_km,
              };
            return { ...r, raw_json: JSON.stringify(p) };
          },
        ),
      ];
    }
  }
  *exportRows(start, end, sessions, last) {
    for (let [m, rows] of this.frames(
      start,
      end,
      sessions ? "flight_sessions" : "observations",
    )) {
      for (let r of rows.sort((a, b) => a.hex.localeCompare(b.hex))) {
        if (sessions) {
          if (
            r.last_seen === m.captured_at &&
            last.get(r.session_id) === r.last_seen
          )
            yield pick(sessionFields, r);
        } else
          yield {
            captured_at: m.captured_at,
            view_center_source: "recorded",
            query_radius_km: m.radius_km,
            radius_km: m.radius_km,
            ...r,
          };
      }
    }
  }
  handle(path, q, t) {
    const days = Math.max(1, Math.min(365, Number(q.get("days") ?? 7))),
      start = t - days * day;
    if (!Number.isInteger(days)) return new Response(null, { status: 400 });
    if (path === "/history/replay") {
      const at = Number(q.get("at") ?? t);
      if (!Number.isFinite(at)) return new Response(null, { status: 400 });
      const nearest = this.sql(
        "SELECT t FROM scans ORDER BY abs(t-?) LIMIT 1",
        at,
      ).toArray()[0];
      if (!nearest) return Response.json(null);
      const [scan, rows] = this.frames(
        nearest.t,
        nearest.t,
        "observations",
      ).next().value;
      return Response.json({
        scan,
        aircraft: rows
          .map((r) => pick(fields, r))
          .sort((a, b) => a.hex.localeCompare(b.hex)),
      });
    }
    if (path === "/history/track") {
      const hex = q.get("hex")?.toLowerCase(),
        points = [];
      const a = Number(q.get("from") ?? t - 3600),
        b = Number(q.get("to") ?? t);
      if (!Number.isFinite(a + b)) return new Response(null, { status: 400 });
      for (let [m, rows] of this.frames(a, b, "observations"))
        for (let r of rows)
          if (r.hex === hex)
            points.push({
              captured_at: m.captured_at,
              lat: r.lat,
              lon: r.lon,
              altitude_ft: r.altitude_ft,
            });
      return Response.json(points);
    }
    if (["/history/summary", "/history/business"].includes(path)) {
      if (this.cached?.days !== days || t - this.cached.at >= 30)
        this.cached = {
          days,
          at: t,
          ...reports(this.frames(start, t, "metrics"), days),
        };
      return Response.json(this.cached[path.split("/")[2]]);
    }
    if (["/history/export", "/history/sessions-export"].includes(path)) {
      const sessions = path.includes("sessions"),
        fmt = q.get("format") || "csv";
      if (!["csv", "json"].includes(fmt))
        return new Response(null, { status: 400 });
      let last = new Map();
      if (sessions)
        for (let [m, rows] of this.frames(start, t, "metrics"))
          for (let row of rows) last.set(row[14], m.captured_at);
      const iter = this.exportRows(start, t, sessions, last),
        encoder = new TextEncoder(),
        json = fmt === "json";
      let first = true;
      const cols = sessions
        ? sessionFields
        : [
            "captured_at",
            "view_center_source",
            "query_radius_km",
            "radius_km",
            ...fields,
            "raw_json",
          ];
      return new Response(
        new ReadableStream({
          start(c) {
            c.enqueue(
              encoder.encode(json ? "[" : "\ufeff" + cols.join(",") + "\r\n"),
            );
          },
          pull(c) {
            let chunk = "";
            while (chunk.length < 32768) {
              let { done, value } = iter.next();
              if (done) {
                c.enqueue(encoder.encode(chunk + (json ? "]" : "")));
                c.close();
                return;
              }
              chunk += json
                ? (first ? "" : ",") + JSON.stringify(value)
                : cols
                    .map(
                      (k) =>
                        '"' +
                        String(value[k] ?? "").replaceAll('"', '""') +
                        '"',
                    )
                    .join(",") + "\r\n";
              first = false;
            }
            c.enqueue(encoder.encode(chunk));
          },
        }),
        {
          headers: {
            "Content-Type": json
              ? "application/json"
              : "text/csv;charset=utf-8",
            "Content-Disposition":
              "attachment; filename=flighthome-" +
              (sessions ? "flights" : "history") +
              "-" +
              days +
              "d." +
              fmt,
          },
        },
      );
    }
    return new Response(null, { status: 404 });
  }
}
