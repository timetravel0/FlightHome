import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plan, Feed, usage } from "../src/feed.js";
import { cpa } from "../src/flights.js";
import golden from "./golden.json" with { type: "json" };
test("Python aliases and CPA", () => {
  for (let [q, a] of Object.entries(golden.plan)) assert.deepEqual(plan(q), a);
  const vector = cpa(
    { lat: 0, lon: 0 },
    { lat: 0.1, lon: 0.02, gs: 200, track: 180, baro_rate: -500 },
    10000,
  );
  vector.forEach((x, i) =>
    assert.ok(Math.abs(x - golden.pass_vector[i]) < 1e-9),
  );
});
test("UTC reserve persists through recreation before dispatch", async () => {
  assert.deepEqual(usage({ reset: 86400, backup: 350 }, 0), golden.budget);
  const s = {
    ...usage({}, Date.now()),
    backup: 350,
    primaryState: { retry: Date.now() / 1000 + 60, reason: "down" },
  };
  let stored;
  const f = new Feed(
    s,
    () => (stored = structuredClone(s)),
    () => {
      assert.equal(stored.backup, 351);
      return Response.json({ ac: [{ hex: "abc123" }] });
    },
  );
  await assert.rejects(f.run({}), { reason: "reserve" });
  await f.run("BA246");
  assert.equal(usage(stored, stored.reset * 1000).backup, 0);
  stored.backup = 400;
  await assert.rejects(new Feed(stored, () => {}).run("BA246"), {
    reason: "budget",
  });
});
test("failure opens breaker and never merges", async () => {
  let s = {},
    calls = [];
  let f = new Feed(
    s,
    () => {},
    (url) => {
      calls.push(url);
      return calls.length === 1
        ? new Response(null, { status: 429, headers: { "Retry-After": "650" } })
        : Response.json({ ac: [{ hex: "ABC123" }] });
    },
  );
  let a = await f.run({ radius: 100 });
  assert.equal(a.provider, "adsb.lol");
  assert.deepEqual(a.rows, [{ hex: "abc123" }]);
  assert.ok(s.primaryState.retry > Date.now() / 1000 + 640);
});
test("shipped radar arrival and wrong route", () => {
  const html = readFileSync("radar.html", "utf8");
  const body = html.slice(
    html.indexOf("function arrivalEstimate"),
    html.indexOf("\n    }", html.indexOf("function arrivalEstimate")) + 6,
  );
  const functions = html
    .split("\n")
    .filter((l) =>
      /^    (function (distance|bearingBetween|aircraftFamily)\(|const (angleGap|num|cruiseKt)=)/.test(
        l,
      ),
    );
  let estimate = Function(
    "const RAD=Math.PI/180;" +
      functions.join("\n") +
      "\n" +
      body +
      ";return arrivalEstimate",
  )();
  let p = {
    speed_kt: 450,
    route_airports: [
      { lat: 0, lon: 0 },
      { lat: 0, lon: 8 },
    ],
  };
  let a = estimate(p, { lat: 0, lon: 4 });
  assert.ok(
    Math.abs(a.hours - ((a.left - 80) / 450 + 80 / 220) / 1.852) < 1e-9,
  );
  assert.ok(estimate(p, { lat: 10, lon: 4 }).doubt);
});
test("four actual dispatches even when aliases fail over", async () => {
  const calls = [];
  const f = new Feed(
    {},
    () => {},
    (url) => {
      calls.push({ url, at: Date.now() });
      return calls.length === 1
        ? new Response(null, { status: 503 })
        : Response.json({ ac: [] });
    },
  );
  let result = await f.run("BA123");
  assert.equal(calls.length, 4);
  assert.equal(result.fallback, true);
  assert.deepEqual(result.tried, ["BAW123", "SHT123", "CFE123"]);
  for (let i = 2; i < 4; i++) assert.ok(calls[i].at - calls[i - 1].at >= 1050);
});
test("keyed primary: FlyItalyADSB in km, key never sent to the backup", async () => {
  const calls = [];
  const s = { primaryState: { retry: Date.now() / 1000 + 300, errors: 4 } };
  const f = new Feed(
    s,
    () => {},
    (url, headers) => {
      calls.push({ url, headers });
      return url.includes("flyitalyadsb") && url.includes("/lat/")
        ? new Response(null, { status: 429 })
        : Response.json({ ac: [{ hex: "ABC123" }] });
    },
    "test-key",
  );
  assert.equal((await f.run("4CA7B5")).provider, "FlyItalyADSB");
  assert.equal(calls[0].url, "https://api.flyitalyadsb.com/v2/icao/4CA7B5,");
  assert.deepEqual(calls[0].headers, { "X-Api-Key": "test-key" });
  assert.equal((await f.run({ lat: 1, lon: 2, radius: 100 })).provider, "adsb.lol");
  assert.equal(calls[1].url, "https://api.flyitalyadsb.com/v2/lat/1/lon/2/dist/100");
  assert.equal(calls[2].url, "https://api.adsb.lol/v2/lat/1/lon/2/dist/54");
  assert.equal(calls[2].headers, undefined);
});
