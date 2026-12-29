import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
test("alarm charges fallback once across restart", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sky-"));
  const open = () =>
    new Miniflare({
      ...convertV4MiniflareOptions({
        name: "flight",
        modules: [
          ...[
            "index",
            "archive",
            "reports",
            "tracks",
            "feed",
            "flights",
            "codes",
          ].map((name) => ({ type: "ESModule", path: "src/" + name + ".js" })),
          { type: "Text", path: "radar.html" },
        ],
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
    await read();
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 100));
      if ((await read()).updated) break;
    }
    assert.equal((await read()).fallback, true);
    await mf.dispose();
    mf = open();
    const data = await read();
    assert.equal(data.usage.backup, 1);
    assert.equal(data.provider, "adsb.lol");
  } finally {
    await mf.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});
