import html from "../radar.html";
const version = "2.3.0";
const page = html
  .replaceAll("__FLIGHTHOME_BUILD__", version)
  .replace(
    "include the observer coordinates",
    "exclude observer and map coordinates",
  );
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (
      u.hostname !== "localhost" &&
      u.hostname !== "127.0.0.1" &&
      (u.hostname !== "flighthome.hiddenbytes.dev" ||
        !req.headers.get("Cf-Access-Jwt-Assertion"))
    )
      return new Response(null, { status: 403 });
    if (
      req.method === "POST" &&
      req.headers.has("Origin") &&
      new URL(req.headers.get("Origin")).hostname !== u.hostname
    )
      return new Response(null, { status: 403 });
    const r =
      req.method === "GET" && ["/", "/index.html"].includes(u.pathname)
        ? new Response(page, {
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
export class Sky {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
  async fetch(req) {
    if (new URL(req.url).pathname === "/health")
      return Response.json({ status: "ok", version, commit: null });
    return new Response(null, { status: 404 });
  }
}
