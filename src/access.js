import { createRemoteJWKSet, jwtVerify } from "jose";
let keys, issuer;
export async function authorized(req, env) {
  const { hostname, protocol } = new URL(req.url);
  if (protocol === "http:" && ["localhost", "127.0.0.1"].includes(hostname))
    return true;
  const token = req.headers.get("Cf-Access-Jwt-Assertion");
  const { ACCESS_TEAM_DOMAIN: domain, ACCESS_AUD: audience } = env;
  if (
    hostname !== "flighthome.hiddenbytes.dev" ||
    !token ||
    !audience ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(domain)
  )
    return false;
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
    return !!payload.email;
  } catch {
    return false;
  }
}
