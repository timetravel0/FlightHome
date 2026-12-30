import { buildSync } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
test("alarm charges fallback once across restart", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sky-"));
  const contents = buildSync({
    entryPoints: ["src/index.js"],
    format: "esm",
    bundle: true,
    write: false,
    loader: { ".html": "text" },
    external: ["node:*"],
  }).outputFiles[0].text;
  const open = () =>
    new Miniflare({
      ...convertV4MiniflareOptions({
        name: "flight",
        modules: [{ type: "ESModule", path: "index.js", contents }],
        compatibilityDate: "2026-12-17",
        compatibilityFlags: ["nodejs_compat"],
        durableObjects: { SKY: { className: "Sky", useSQLite: true } },
        bindings: { FLIGHTHOME_LAT: "0", FLIGHTHOME_LON: "0" },
        outboundService: (req) =>
          req.url.includes("adsb.fi")
            ? new Response(null, { status: 503 })
            : Response.json({ ac: [] }),
      }),
      resourcePersistencePath: dir,
    });
  let mf = open();
  const read = async () =>
    (await mf.dispatchFetch("http://localhost/data?watch=1")).json();
  try {
    assert.equal(
      (await mf.dispatchFetch("https://flighthome.hiddenbytes.dev/health"))
        .status,
      403,
    );
    const page = await (await mf.dispatchFetch("http://localhost/")).text();
    assert.ok(page.includes("X-Map-View"));
    assert.ok(!page.includes("/view?lat="));
    assert.ok(page.includes("v2.7.0"));
    await read();
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 100));
      if ((await read()).updated) break;
    }
    assert.equal((await read()).fallback, true);
    assert.deepEqual((await read()).problems, { primary: { status: 503 } });
    await mf.dispose();
    mf = open();
    const data = await read();
    assert.equal(data.usage.backup, 1);
    assert.equal(data.provider, "adsb.lol");
    const view = await mf.dispatchFetch("http://localhost/view", {
      headers: { "X-Map-View": "radius=700" },
    });
    assert.equal((await view.json()).radius, 463);
    assert.equal(
      (
        await mf.dispatchFetch("http://localhost/location", {
          method: "POST",
          body: "{}",
        })
      ).status,
      400,
    );
  } finally {
    await mf.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("with the key the page credits the provider in use", async () => {
  const contents = buildSync({
    entryPoints: ["src/index.js"],
    format: "esm",
    bundle: true,
    write: false,
    loader: { ".html": "text" },
    external: ["node:*"],
  }).outputFiles[0].text;
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      name: "flight",
      modules: [{ type: "ESModule", path: "index.js", contents }],
      compatibilityDate: "2026-12-17",
      compatibilityFlags: ["nodejs_compat"],
      durableObjects: { SKY: { className: "Sky", useSQLite: true } },
      bindings: { FLYITALYADSB_API_KEY: "test-key" },
    }),
  );
  try {
    const page = await (await mf.dispatchFetch("http://localhost/")).text();
    assert.ok(!page.includes('href="https://adsb.fi/"'));
    assert.equal(page.split('href="https://flyitalyadsb.com/"').length, 3);
    assert.ok(!page.includes("test-key"));
    const data = await (await mf.dispatchFetch("http://localhost/data")).json();
    assert.equal(data.primary_name, "FlyItalyADSB");
  } finally {
    await mf.dispose();
  }
});
test("nothing is polled unless the app is on screen", async () => {
  const contents = buildSync({
    entryPoints: ["src/index.js"],
    format: "esm",
    bundle: true,
    write: false,
    loader: { ".html": "text" },
    external: ["node:*"],
  }).outputFiles[0].text;
  let calls = 0;
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      name: "flight",
      modules: [{ type: "ESModule", path: "index.js", contents }],
      compatibilityDate: "2026-12-17",
      compatibilityFlags: ["nodejs_compat"],
      durableObjects: { SKY: { className: "Sky", useSQLite: true } },
      bindings: { FLIGHTHOME_LAT: "0", FLIGHTHOME_LON: "0" },
      outboundService: () => (calls++, Response.json({ ac: [] })),
    }),
  );
  const wait = () => new Promise((r) => setTimeout(r, 600));
  try {
    await mf.dispatchFetch("http://localhost/data");
    await wait();
    assert.equal(calls, 0);
    await mf.dispatchFetch("http://localhost/data?watch=1");
    await wait();
    assert.equal(calls, 1);
  } finally {
    await mf.dispose();
  }
});
