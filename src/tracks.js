export async function track(sql, env, hex, t) {
  if (!/^[a-f0-9]{6}$/.test(hex)) return new Response(null, { status: 400 });
  const { OPENSKY_CLIENT_ID: client_id, OPENSKY_CLIENT_SECRET: client_secret } =
    env;
  const result = (data) =>
    Response.json({ source: "OpenSky", points: [], ...data });
  if (!client_id || !client_secret)
    return result({ error: "OpenSky credentials are not configured" });
  let old = sql(
    "SELECT points FROM external_tracks WHERE hex=? AND t>?",
    hex,
    t - 300,
  ).toArray()[0];
  if (old) return result({ points: JSON.parse(old.points), cached: true });
  try {
    let token = await fetch(
      "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token",
      {
        method: "POST",
        redirect: "error",
        body: new URLSearchParams({
          client_id,
          client_secret,
          grant_type: "client_credentials",
        }),
      },
    );
    if (!token.ok) throw Error();
    let r = await fetch(
      "https://opensky-network.org/api/tracks/all?icao24=" + hex + "&time=0",
      {
        redirect: "error",
        headers: {
          Authorization: "Bearer " + (await token.json()).access_token,
        },
      },
    );
    if (!r.ok) throw Error();
    let points = ((await r.json()).path || [])
      .filter((w) => w.length >= 4 && w[1] != null && w[2] != null)
      .map(([captured_at, lat, lon, h]) => ({
        captured_at,
        lat,
        lon,
        altitude_ft: h == null ? null : Math.round(h * 3.28084),
      }));
    sql(
      "INSERT OR REPLACE INTO external_tracks VALUES(?,?,?)",
      hex,
      t,
      JSON.stringify(points),
    );
    return result({ points, cached: false });
  } catch {
    return result({ error: "Full track unavailable for this flight" });
  }
}
