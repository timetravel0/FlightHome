import { IATA_TO_ICAO } from "./codes.js";
export function plan(q) {
  let a = [],
    m = q.match(/^([A-Z][A-Z0-9]|\d[A-Z])0*([1-9]\d{0,3}[A-Z]?)$/);
  if (m)
    for (const prefix of IATA_TO_ICAO[m[1]] || [])
      a.push(["callsign", prefix + m[2]]);
  if (/^[A-F0-9]{6}$/.test(q)) a.push(["hex", q]);
  else if (q.includes("-")) a.push(["reg", q]);
  else if (!a.length) {
    a.push(["callsign", q]);
    let p = q.replace(/^([A-Z]{3})0+([1-9].*)$/, "$1$2");
    if (p !== q) a.push(["callsign", p]);
    else if (!/^[A-Z]{3}\d/.test(q)) a.push(["reg", q]);
  }
  return a.slice(0, 4);
}
// Which providers are failing right now, and with what HTTP status (0: no answer).
export function problems(s) {
  const of = (x) => (x?.errors ? { status: x.status || 0 } : undefined);
  return { primary: of(s.primaryState), backup: of(s.backupState) };
}
export function usage(s, now) {
  let reset = (Math.floor(now / 86400000) + 1) * 86400;
  let { primary = 0, backup = 0 } = s.reset === reset ? s : {};
  return {
    reset,
    primary,
    backup,
    limit: 400,
    remaining: 400 - backup,
    polls: Math.max(0, 350 - backup),
  };
}
function normalize(body) {
  const rows = body.ac ?? body.aircraft;
  return rows.map((p) => {
    if (!p.hex?.trim()) throw Error();
    for (const k of ["hex", "flight", "r", "t", "type", "desc", "ownOp"])
      if (p[k] != null) p[k] = p[k].trim();
    for (const k of [
      "gs",
      "track",
      "baro_rate",
      "geom_rate",
      "seen",
      "seen_pos",
      "lat",
      "lon",
      "alt_geom",
      "alt_baro",
    ])
      if (
        p[k] != null &&
        !Number.isFinite(p[k]) &&
        !(k === "alt_baro" && p[k] === "ground")
      )
        throw Error();
    p.hex = p.hex.toLowerCase();
    return p;
  });
}
export const get = (url, headers = {}) =>
  fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(7500),
    headers: {
      "User-Agent":
        "FlightHome/2.5.0 (+https://github.com/timetravel0/FlightHome)",
      ...headers,
    },
  });
// The primary is FlyItalyADSB when its key is set: adsb.fi refuses Cloudflare.
export const primaryName = (key) => (key ? "FlyItalyADSB" : "adsb.fi");
export class Feed {
  constructor(s, save, request = get, apiKey = "") {
    Object.assign(this, { s, save, request, apiKey });
    this.primary = primaryName(apiKey);
    // A back-off earned by one provider must not hold back its replacement.
    if ((s.primaryName || "adsb.fi") !== this.primary) {
      delete s.primaryState;
      s.primary = 0;
    }
    s.primaryName = this.primary;
    this.queue = Promise.resolve();
  }
  run(input) {
    let next = this.queue.then(() => this.lookup(input));
    this.queue = next.catch(() => {});
    return next;
  }
  async attempt(backup, suffix, search) {
    const key = backup ? "backup" : "primary",
      state = (this.s[key + "State"] ??= {});
    if (state.retry > Date.now() / 1000) throw state;
    let wait =
      Math.max(
        (state.last || 0) + 1050,
        search ? 0 : (state.poll || 0) + 10000,
      ) - Date.now();
    const due = Date.now() + wait;
    while (Date.now() < due)
      await new Promise((r) => setTimeout(r, due - Date.now()));
    const now = Date.now(),
      u = usage(this.s, now);
    if (backup && !(search ? u.remaining : u.polls))
      throw { reason: search ? "budget" : "reserve", retry: u.reset };
    Object.assign(this.s, u, { [key]: u[key] + 1 });
    state.last = now;
    if (!search) state.poll = now;
    await this.save();
    state.last = Date.now();
    if (!search) state.poll = state.last;
    let response;
    try {
      const keyed = !backup && this.apiKey;
      response = await this.request(
        (backup
          ? "https://api.adsb.lol"
          : keyed
            ? "https://api.flyitalyadsb.com"
            : "https://opendata.adsb.fi/api") + suffix,
        keyed ? { "X-Api-Key": this.apiKey } : undefined,
      );
      if (!response.ok && !(search && response.status === 404)) throw Error();
      let rows = response.ok ? normalize(await response.json()) : [];
      state.retry = state.errors = state.status = 0;
      return rows;
    } catch {
      const header = response?.headers.get("Retry-After");
      let delay = Math.max(
        backup ? 30 : 60,
        Math.min(300, 30 * 2 ** (state.errors || 0)),
        Number(header) || 0,
        (Number.isNaN(Number(header))
          ? (Date.parse(header) || 0) - Date.now()
          : 0) / 1000,
      );
      state.errors = (state.errors || 0) + 1;
      state.status = response?.status || 0;
      state.retry = Math.ceil(Date.now() / 1000 + delay);
      state.reason = response?.status === 429 ? "limited" : "down";
      throw state;
    } finally {
      await this.save();
    }
  }
  async lookup(input) {
    const search = typeof input === "string",
      tried = [];
    let backup =
        (search && this.s.primaryState?.retry > Date.now() / 1000) || false,
      count = 0,
      first;
    for (let [kind, id] of search ? plan(input) : [["area", null]]) {
      if (count === 4) break;
      if (search) tried.push(id);
      while (true) {
        count++;
        const keyed = !backup && this.apiKey;
        // FlyItalyADSB: "icao" not "hex", a trailing comma asks for the list
        // form ({ac: []}), and the radius is in km rather than NM.
        const suffix = search
          ? "/v2/" +
            (keyed
              ? (kind === "hex" ? "icao" : kind) + "/" + id + ","
              : (kind === "reg" && !backup ? "registration" : kind) + "/" + id)
          : "/v" +
            (backup || keyed ? 2 : 3) +
            "/lat/" +
            input.lat +
            "/lon/" +
            input.lon +
            "/dist/" +
            Math.ceil(keyed ? input.radius : input.radius / 1.852);
        try {
          const rows = await this.attempt(backup, suffix, search);
          if (
            !rows.length &&
            search &&
            count < 4 &&
            tried.length < plan(input).length
          )
            break;
          return {
            rows,
            tried,
            provider: backup ? "adsb.lol" : this.primary,
            fallback: backup,
          };
        } catch (e) {
          if (!e.reason) throw e;
          if (backup || count === 4)
            throw {
              reason: e.reason,
              retry: search
                ? e.retry
                : Math.min(first?.retry ?? Infinity, e.retry),
            };
          first = e;
          backup = true;
        }
      }
    }
  }
}
