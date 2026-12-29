const round = (x) => +x.toFixed(1);
const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
const top = (m) =>
  [...m]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([label, value]) => ({ label, value }));
const labels = (keys, values) =>
  keys.map((label, i) => ({ label, value: values[i] || 0 }));
function group(map, key, label, obs, planned) {
  if (!key) return;
  const g = map.get(key) || { key, label, value: 0, obs: 0, plan: 0, n: 0 };
  g.value++;
  g.obs += obs;
  if (planned != null) {
    g.plan += planned;
    g.n++;
  }
  map.set(key, g);
}
export function reports(frames, days) {
  let times = [],
    areas = new Set(),
    hexes = new Set(),
    types = new Map(),
    calls = new Map(),
    daily = new Map(),
    sessions = new Map(),
    operators = new Map(),
    models = new Map(),
    routes = new Map();
  let n = 0,
    mlat = 0,
    stale = 0,
    fresh = 0,
    route = 0,
    company = 0,
    model = 0,
    radius = 0,
    total = 0,
    segments = 0,
    planned = 0,
    plans = 0,
    count = 0;
  let hours = Array(24).fill(0),
    bands = Array(6).fill(0),
    directions = Array(8).fill(0);
  function finish(s) {
    count++;
    const delta = s.km - s.first;
    if (s.points > 1) {
      total += delta;
      segments++;
    }
    if (s.plan != null) {
      planned += s.plan;
      plans++;
    }
    if (s.a && s.b)
      group(
        routes,
        s.a + "-" + s.b,
        (s.from || s.a) + " → " + (s.to || s.b),
        s.km,
        s.plan,
      );
    group(operators, s.key, s.name || s.key, 0);
    group(models, s.model?.toLowerCase().trim(), s.model, 0);
  }
  for (let [m, rows] of frames) {
    const t = m.captured_at,
      date = new Date(t * 1000),
      h = date.getUTCHours(),
      day = date.toISOString().slice(0, 10);
    times.push(t);
    radius += m.radius_km;
    areas.add(m.view_lat.toFixed(1) + "/" + m.view_lon.toFixed(1));
    for (const [id, s] of sessions)
      if (t - s.time > 180) {
        finish(s);
        sessions.delete(id);
      }
    if (!rows.length) continue;
    if (!daily.has(day)) daily.set(day, Array(24).fill(0));
    daily.get(day)[h] += rows.length;
    hours[h] += rows.length;
    for (const [
      hex,
      call,
      type,
      heading,
      alt,
      src,
      age,
      a,
      b,
      from,
      to,
      key,
      name,
      mod,
      id,
      km,
      plan,
    ] of rows) {
      n++;
      hexes.add(hex);
      inc(types, type || "ND");
      inc(calls, call || hex);
      if (heading != null)
        directions[Math.floor((((heading % 360) + 382.5) % 360) / 45)]++;
      if (alt != null && alt >= -1000)
        bands[
          [3000, 10000, 20000, 30000, 40000, Infinity].findIndex((x) => x > alt)
        ]++;
      if (src === "MLAT") mlat++;
      if (age != null) age > 30 ? stale++ : fresh++;
      if (a && b) route++;
      if (key) company++;
      if (mod || type) model++;
      const s = sessions.get(id) || { points: 0, first: km };
      Object.assign(s, { km, time: t, points: s.points + 1 });
      for (let [k, v] of Object.entries({
        a,
        b,
        from,
        to,
        key,
        name,
        model: mod,
        plan,
      }))
        if (v != null) s[k] = v;
      sessions.set(id, s);
    }
  }
  for (let s of sessions.values()) finish(s);
  let peaks = [];
  if (daily.size >= 3) {
    let entries = [...daily],
      [day, current] = entries.pop();
    current.forEach((v, h) => {
      const base =
        entries.reduce((x, [, counts]) => x + counts[h], 0) / entries.length;
      if (v >= Math.max(20, base * 2.5) && v - base >= 15)
        peaks.push({ day, hour: h, current: v, baseline: Math.round(base) });
    });
    peaks.sort((a, b) => b.current - b.baseline - a.current + a.baseline);
  }
  const common = {
    days,
    scan_count: times.length,
    first_scan: times[0] ?? null,
    last_scan: times.at(-1) ?? null,
    observation_count: n,
  };
  const by_hour = labels(
    hours.map((_, i) => String(i).padStart(2, "0") + ":00"),
    hours,
  );
  const summary = {
    ...common,
    aircraft_count: hexes.size,
    by_hour,
    types: top(types),
    callsigns: top(calls),
    directions: labels("N NE E SE S SW W NW".split(" "), directions),
    unusual_peaks: peaks.slice(0, 3),
    altitude_bands: labels(
      [
        "< 3.000 ft",
        "3–10.000 ft",
        "10–20.000 ft",
        "20–30.000 ft",
        "30–40.000 ft",
        "> 40.000 ft",
      ],
      bands,
    ),
  };
  let gaps = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b),
    l = gaps.length,
    elapsed = common.last_scan - common.first_scan,
    long = gaps.filter((x) => x > 180).length;
  const coverage = elapsed
    ? round((100 * gaps.reduce((v, x) => v + (x <= 180 ? x : 0), 0)) / elapsed)
    : times.length
      ? 100
      : 0;
  const pct = (x) => (n ? round((100 * x) / n) : 0),
    score = Math.round(
      (coverage + pct(route) + pct(company) + pct(model) + pct(fresh)) / 5,
    );
  const best = (m) =>
    [...m.values()].sort((a, b) => b.value - a.value).slice(0, 8);
  const groups = (m) =>
    best(m).map(({ key, label, value }) => ({ key, label, value }));
  const business = {
    ...common,
    flight_sessions: count,
    unique_aircraft: hexes.size,
    track_points: n,
    unique_observations_aircraft: hexes.size,
    observed_distance_km: round(total),
    monitoring_elapsed_seconds: elapsed,
    median_scan_interval_seconds: l
      ? Math.round(
          (gaps[Math.floor(l / 2)] + gaps[Math.floor((l - 1) / 2)]) / 2,
        )
      : null,
    p90_scan_interval_seconds: gaps[Math.floor(l * 0.9)] ?? null,
    long_gaps: long,
    coverage_pct: coverage,
    mean_query_radius_km: times.length ? round(radius / times.length) : null,
    observed_areas: areas.size,
    legacy_area_fallback_scans: 0,
    mlat_observations: mlat,
    stale_position_observations: stale,
    busiest_hour: n ? by_hour[hours.indexOf(Math.max(...hours))] : null,
    mean_observed_distance_km: segments ? round(total / segments) : null,
    mean_planned_route_km: plans ? round(planned / plans) : null,
    route_coverage_pct: pct(route),
    company_coverage_pct: pct(company),
    model_coverage_pct: pct(model),
    fresh_position_pct: pct(fresh),
    quality_score: score,
    quality_grade:
      score >= 80 && coverage >= 90 && !long
        ? "Good"
        : score >= 55 && coverage >= 70
          ? "Fair"
          : "Limited",
    comparison_ready: days >= 7 && elapsed >= 432000 && coverage >= 70 && !long,
    companies: groups(operators),
    models: groups(models),
    routes: best(routes).map((g) => ({
      label: g.label,
      value: g.value,
      mean_observed_km: round(g.obs / g.value),
      mean_planned_km: g.n ? round(g.plan / g.n) : null,
    })),
    comparison: { current_sessions: count },
  };
  return { summary, business };
}
