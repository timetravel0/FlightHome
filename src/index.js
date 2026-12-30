import { authorization } from "./access.js";
import { Archive } from "./archive.js";
import { track } from "./tracks.js";
import html from "../radar.html";
const version = "2.7.0";
// Keep map centres out of request URLs in the hosted UI. Legacy GETs remain valid.
const page = html
  .replace(
    /fetch\(`\/view\?[^`]+`,\{cache:'no-store'\}\)/,
    "fetch('/view',{cache:'no-store',headers:{'X-Map-View':new URLSearchParams({lat:c.lat.toFixed(5),lon:c.lng.toFixed(5),radius:km.toFixed(1)}).toString()}})",
  )
  .replaceAll("__FLIGHTHOME_BUILD__", version)
  .replace(
    "includono le coordinate dell'osservatore",
    "non includono le coordinate dell'osservatore né della mappa",
  );
// Same page with the credits of the provider actually in use (CC BY-SA 4.0).
const keyedPage = page
  .replace(
    '<a href="https://adsb.fi/" target="_blank" rel="noopener">adsb.fi</a>',
    '<a href="https://flyitalyadsb.com/" target="_blank" rel="noopener">FlyItalyADSB</a>',
  )
  .replace(
    'Posizioni: <a href="https://adsb.fi/">adsb.fi</a>',
    'Posizioni: <a href="https://flyitalyadsb.com/">FlyItalyADSB</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>)',
  );
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const auth = await authorization(req, env);
    if (!auth.ok)
      return new Response(
        "FlightHome: Access check failed inside the Worker: " +
          auth.reason +
          ". Secrets live in Settings > Variables and Secrets " +
          "(runtime, not build variables); save and deploy after changing them.",
        { status: 403, headers: { "Content-Type": "text/plain;charset=utf-8" } },
      );
    if (
      req.method === "POST" &&
      req.headers.has("Origin") &&
      new URL(req.headers.get("Origin")).hostname !== u.hostname
    )
      return new Response("FlightHome: cross-origin request refused.", {
        status: 403,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
      });
    const r =
      req.method === "GET" && ["/", "/index.html"].includes(u.pathname)
        ? new Response(env.FLYITALYADSB_API_KEY ? keyedPage : page, {
            headers: { "Content-Type": "text/html;charset=utf-8" },
          })
        : await env.SKY.getByName("home").fetch(req);
    const out = new Response(r.body, r);
    for (const [k, v] of Object.entries({
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Permissions-Policy": "geolocation=(self)",
    }))
      out.headers.set(k, v);
    return out;
  },
};
import { Feed, usage, problems, primaryName } from "./feed.js";
import { valid, distance, enrich, flight } from "./flights.js";
import { IATA_TO_ICAO } from "./codes.js";
const now = () => Math.floor(Date.now() / 1000),
  json = Response.json.bind(Response);
const bad = () => new Response(null, { status: 400 });
export class Sky {
  constructor(ctx, env) {
    this.db = ctx.storage;
    this.archive = new Archive(this.db);
    this.kv = this.db.kv;
    this.env = env;
    let o = {
      lat: Number(env.FLIGHTHOME_LAT),
      lon: Number(env.FLIGHTHOME_LON),
    };
    this.o = this.kv.get("gps") ?? (valid(o) ? o : null);
    this.v = this.kv.get("view") ?? { ...this.o, radius: 100 };
    this.snapshot = this.kv.get("snapshot") ?? this.empty();
    if (
      this.snapshot.location_configured !== !!this.o ||
      (this.o &&
        (this.snapshot.lat !== this.o.lat || this.snapshot.lon !== this.o.lon))
    ) {
      this.v = { ...this.o, radius: 100 };
      this.kv.put("view", this.v);
      this.publish(this.empty());
    }
    this.text = JSON.stringify(this.snapshot);
    this.stats = this.kv.get("usage") ?? {};
    this.feed = new Feed(
      this.stats,
      () => {
        this.kv.put("usage", this.stats);
        return this.db.sync();
      },
      undefined,
      env.FLYITALYADSB_API_KEY,
    );
    this.seen = this.kv.get("seen") || 0;
    this.last = this.kv.get("last") || 0;
    this.cache = this.kv.get("metadata") || {};
  }
  empty() {
    const { lat, lon } = this.o || { lat: 0, lon: 0 };
    return {
      lat,
      lon,
      view_lat: lat,
      view_lon: lon,
      radius: this.v.radius,
      requested_radius: this.v.radius,
      location_configured: !!this.o,
      flights: [],
      updated: null,
      position_snapshot_at: null,
    };
  }
  publish(s) {
    this.snapshot = s;
    this.text = JSON.stringify(s);
    this.kv.put("snapshot", s);
  }
  // The providers are asked only while somebody has the app on screen.
  watched() {
    return now() - this.seen < 45;
  }
  async schedule() {
    if (this.env.FLIGHTHOME_PAUSED === "1") return;
    if (!this.o || !this.watched()) return;
    const due = Math.max(Date.now() + 50, (this.last + 30) * 1000);
    const alarm = await this.db.getAlarm();
    if (!alarm || alarm > due) await this.db.setAlarm(due);
  }
  async prepare(rows, o, v) {
    let candidates = rows.filter(
      (p) =>
        valid(p) &&
        p.alt_baro !== "ground" &&
        Number.isFinite(p.alt_baro ?? p.alt_geom),
    );
    if (v?.radius > 120)
      candidates = candidates
        .sort((a, b) => distance(v, a) - distance(v, b))
        .slice(0, 240);
    await enrich(candidates, this.cache);
    this.cache = Object.fromEntries(
      Object.entries(this.cache)
        .filter(([, x]) => x.until > Date.now())
        .slice(-500),
    );
    this.kv.put("metadata", this.cache);
    return candidates
      .map((p) => flight(p, o, v, this.cache))
      .filter((f) => !v || (f.origin !== "N/A" && f.destination !== "N/A"));
  }
  async alarm() {
    if (this.env.FLIGHTHOME_PAUSED === "1") return;
    let v = this.v,
      o = this.o;
    if (!o || !this.watched()) return;
    if (now() - this.last < 10) return this.schedule();
    this.last = now();
    this.archive.prune(this.last);
    this.kv.put("last", this.last);
    try {
      let { rows, provider, fallback } = await this.feed.run(v),
        position_snapshot_at = now();
      let list = await this.prepare(rows, o, v);
      if (this.v !== v || o !== this.o) return;
      const limited = v.radius > 120 && list.length > 120;
      this.publish({
        ...this.empty(),
        view_lat: v.lat,
        view_lon: v.lon,
        provider,
        fallback,
        position_snapshot_at,
        updated: now(),
        result_count: list.length,
        limited,
        flights: limited ? list.slice(0, 120) : list,
        error: null,
        retry_at: null,
      });
      try {
        this.archive.save(rows, o, v, this.cache, now());
      } catch {
        console.error("FlightHome archive write failed");
      }
    } catch (e) {
      this.publish({
        ...this.snapshot,
        error: e.reason || "down",
        retry_at: e.retry || now() + 30,
      });
    } finally {
      await this.schedule();
    }
  }
  async fetch(req) {
    const { pathname: path, searchParams: q } = new URL(req.url);
    if (req.method !== (path === "/location" ? "POST" : "GET"))
      return new Response(null, { status: 405 });
    if (path === "/health")
      return json({ status: "ok", version, commit: null });
    if (this.env.FLIGHTHOME_PAUSED === "1")
      return new Response("Paused", { status: 503 });
    if (path === "/location") {
      const p = await req.json().catch(() => null);
      if (!p || !valid(p)) return bad();
      this.seen = now();
      this.kv.put("seen", this.seen);
      // GPS jitter must not wipe the sample on screen.
      if (this.o && distance(this.o, p) < 0.5) {
        await this.schedule();
        return json(this.o);
      }
      this.o = { lat: p.lat, lon: p.lon };
      this.kv.put("gps", this.o);
      this.v = { ...this.o, radius: this.v.radius };
      this.kv.put("view", this.v);
      this.publish(this.empty());
      await this.schedule();
      return json(this.o);
    }
    if (path === "/view") {
      const view = req.headers.has("X-Map-View")
        ? new URLSearchParams(req.headers.get("X-Map-View"))
        : q;
      let lat = +(view.get("lat") ?? this.v.lat),
        lon = +(view.get("lon") ?? this.v.lon),
        radius = +(view.get("radius") ?? this.v.radius);
      if (!valid({ lat, lon }) || !Number.isFinite(radius) || radius <= 0)
        return bad();
      radius = Math.min(463, Math.max(5, radius));
      if (
        lat !== this.v.lat ||
        lon !== this.v.lon ||
        radius !== this.v.radius
      ) {
        this.v = { lat, lon, radius };
        this.kv.put("view", this.v);
        this.publish({
          ...this.snapshot,
          requested_radius: radius,
          requested_view_lat: lat,
          requested_view_lon: lon,
        });
      }
      return json(this.v);
    }
    if (path === "/data") {
      if (q.get("watch") === "1") {
        if (now() - (this.kv.get("seen") || 0) >= 30)
          this.kv.put("seen", now());
        this.seen = now();
      }
      await this.schedule();
      let extra = {
        poll_interval: 30,
        slow: false,
        primary_enabled: true,
        primary_name: primaryName(this.env.FLYITALYADSB_API_KEY),
        primary_retry: this.stats.primaryState?.retry || 0,
        usage: usage(this.stats, Date.now()),
        problems: problems(this.stats),
      };
      return new Response(
        this.text.slice(0, -1) + "," + JSON.stringify(extra).slice(1),
        { headers: { "Content-Type": "application/json" } },
      );
    }
    if (path === "/search") {
      let query = (q.get("q") || "").toUpperCase().replace(/\s/g, "");
      if (!/^[A-Z0-9-]{3,12}$/.test(query)) return bad();
      try {
        let { rows, tried, provider, fallback } = await this.feed.run(query),
          position_snapshot_at = now();
        let results = await this.prepare(rows, this.o || this.snapshot, null);
        return json({
          query,
          ticket:
            /^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(query) &&
            IATA_TO_ICAO[query.slice(0, 2)] &&
            tried.at(-1) !== query
              ? query
              : null,
          results,
          tried,
          provider,
          fallback,
          position_snapshot_at,
          matched_count: rows.length,
          searched_at: now(),
        });
      } catch (e) {
        return json(
          {
            query,
            results: [],
            error: e.reason || "down",
            retry_at: e.retry || now() + 30,
          },
          { status: e.reason && e.reason !== "down" ? 429 : 502 },
        );
      }
    }
    if (path === "/track/full")
      return track(
        this.archive.sql,
        this.env,
        (q.get("hex") || "").toLowerCase(),
        now(),
      );
    return this.archive.handle(path, q, now());
  }
}
