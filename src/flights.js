import { AIRLINE_ALIASES, AIRLINE_BY_ICAO, COUNTRY_NAMES } from "./codes.js";
import { get } from "./feed.js";
const rad = Math.PI / 180;
export function distance(a, b) {
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.min(
          1,
          Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
            Math.cos(a.lat * rad) *
              Math.cos(b.lat * rad) *
              Math.sin(((b.lon - a.lon) * rad) / 2) ** 2,
        ),
      ),
    )
  );
}
export function cpa(o, p, h) {
  if (!Number.isFinite(p.gs) || p.gs < 20 || !Number.isFinite(p.track))
    return [null, null, null];
  const x = (p.lon - o.lon) * 111.32 * Math.cos(o.lat * rad),
    y = (p.lat - o.lat) * 111.32,
    v = (p.gs * 1.852) / 60,
    dx = v * Math.sin(p.track * rad),
    dy = v * Math.cos(p.track * rad),
    t = -(x * dx + y * dy) / (dx * dx + dy * dy);
  return t < 0 || t > 15
    ? [null, null, null]
    : [
        t,
        Math.hypot(x + dx * t, y + dy * t),
        h + (p.baro_rate || p.geom_rate || 0) * t,
      ];
}
function label(a) {
  if (!a) return "N/A";
  let code = a.iata || a.icao,
    country = COUNTRY_NAMES[a.country_code] || a.country_code || a.country,
    name = a.name?.replace(
      /( International Airport| International| Airport)$/,
      "",
    );
  if (name?.length > 18) name = name.slice(0, 17).trim() + "…";
  return (
    [code && country ? code + " (" + country + ")" : code, name]
      .filter(Boolean)
      .join(" ") || "N/A"
  );
}
export const valid = (p) =>
  Number.isFinite(p.lat) &&
  Math.abs(p.lat) <= 90 &&
  Number.isFinite(p.lon) &&
  Math.abs(p.lon) <= 180;
export async function enrich(rows, cache) {
  const jobs = new Set();
  for (const p of rows) {
    if (p.flight) jobs.add("routes/" + encodeURIComponent(p.flight));
    jobs.add("aircraft/" + encodeURIComponent(p.hex));
  }
  const missing = [...jobs]
    .filter((k) => !(cache[k]?.until > Date.now()))
    .slice(0, 44);
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (missing.length) {
        const k = missing.shift();
        let data = null;
        try {
          const r = await get("https://hexdb.io/api/v2/" + k);
          if (r.ok) data = await r.json();
          else await r.body?.cancel();
        } catch {}
        cache[k] = { until: Date.now() + (data ? 86400000 : 300000), data };
      }
    }),
  );
}
export function flight(p, o, v, cache) {
  let callsign = p.flight || "N/A",
    airline_code = callsign.slice(0, 3).toUpperCase(),
    route = cache["routes/" + encodeURIComponent(callsign)]?.data,
    info = cache["aircraft/" + encodeURIComponent(p.hex)]?.data || {};
  let company =
    AIRLINE_BY_ICAO[airline_code] ||
    (p.ownOp || info.registered_owner || info.operator || "")
      .trim()
      .replace(/\s+/g, " ");
  company = AIRLINE_ALIASES[company.toLowerCase()] || company || null;
  let manufacturer = info.manufacturer ?? null,
    type = info.type || p.t || "Type unavailable";
  if (manufacturer && type !== p.t) type = manufacturer + " " + type;
  let stops = (
    route?.airports?.length
      ? route.airports
      : [route?.origin, route?.destination]
  )
    .filter(Boolean)
    .map((a) => ({
      label: label(a),
      iata: a.iata ?? null,
      icao: a.icao ?? null,
      lat: a.latitude ?? null,
      lon: a.longitude ?? null,
    }));
  let points = stops.filter(valid),
    altitude_ft = p.alt_baro ?? p.alt_geom ?? null;
  let [cpa_eta_min, cpa_distance_km, cpa_altitude_ft] = cpa(o, p, altitude_ft);
  return {
    hex: p.hex,
    lat: p.lat,
    lon: p.lon,
    distance_km: distance(o, p),
    callsign,
    type,
    view_distance_km: v ? distance(v, p) : null,
    registration: info.registration || p.r || "",
    altitude_ft,
    speed_kt: p.gs ?? null,
    heading_deg: p.track ?? null,
    origin: label(route?.origin),
    destination: label(route?.destination),
    route_airports: stops,
    airline_code,
    operator_key:
      company
        ?.toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim() || null,
    company,
    manufacturer,
    model: info.model || info.type || p.desc || type,
    aircraft_type: p.t ?? null,
    planned_route_km:
      points.length < 2
        ? null
        : points.slice(1).reduce((s, a, i) => s + distance(points[i], a), 0),
    route_source: "HexDB · indicative route",
    route_updated_at: route?.updated_at ?? null,
    cpa_eta_min,
    cpa_distance_km,
    cpa_altitude_ft,
    position_source:
      p.type === "mlat" || p.mlat?.includes("lat") ? "MLAT" : "ADS-B",
    position_age_s: p.seen_pos ?? p.seen ?? null,
    squawk: p.squawk ?? null,
    vertical_rate_fpm: p.baro_rate ?? p.geom_rate ?? null,
    category: p.category ?? null,
    emergency: p.emergency ?? null,
    last_seen_s: p.seen ?? null,
    messages: p.messages ?? null,
  };
}
