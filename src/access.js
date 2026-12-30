import { createRemoteJWKSet, jwtVerify } from "jose";
let keys, issuer;
// Returns { ok, reason } so a refusal can say which check failed without
// exposing any secret value. authorized() keeps the boolean contract.
export async function authorization(req, env) {
  const { hostname, protocol } = new URL(req.url);
  if (protocol === "http:" && ["localhost", "127.0.0.1"].includes(hostname))
    return { ok: true };
  const token = req.headers.get("Cf-Access-Jwt-Assertion");
  const { ACCESS_TEAM_DOMAIN: domain, ACCESS_AUD: audience } = env;
  if (hostname !== "flighthome.hiddenbytes.dev")
    return { ok: false, reason: "unexpected hostname" };
  if (!token) return { ok: false, reason: "no Access token on the request" };
  if (!audience)
    return { ok: false, reason: "ACCESS_AUD secret is missing at runtime" };
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(domain || ""))
    return {
      ok: false,
      reason:
        "ACCESS_TEAM_DOMAIN secret is missing or malformed at runtime " +
        "(expected https://<team>.cloudflareaccess.com, no trailing slash)",
    };
  try {
    if (domain !== issuer) {
      keys = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", domain));
      issuer = domain;
    }
    const { payload } = await jwtVerify(token, keys, {
      issuer: domain,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "email"],
    });
    return payload.email
      ? { ok: true }
      : { ok: false, reason: "Access token carries no email claim" };
  } catch (e) {
    return {
      ok: false,
      reason:
        "Access token verification failed (" +
        (e && e.code ? e.code : "unknown") +
        "); ACCESS_AUD probably does not match this Access application",
    };
  }
}
export async function authorized(req, env) {
  return (await authorization(req, env)).ok;
}
