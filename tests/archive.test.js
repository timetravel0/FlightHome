import { DatabaseSync } from "node:sqlite";
import { Archive } from "../src/archive.js";
import test from "node:test";
import assert from "node:assert/strict";
import golden from "./golden.json" with { type: "json" };
test("SQLite archive against Python Home Sky, replay, redaction, retention", async () => {
  const db = new DatabaseSync(":memory:");
  let a = new Archive({
    transactionSync: (f) => f(),
    sql: {
      exec(q, ...args) {
        let stmt = db.prepare(q),
          rows = stmt.all(...args);
        rows.toArray = () => rows;
        return rows;
      },
    },
  });
  let v = { lat: 0, lon: 0, radius: 100 };
  for (let t of [100, 160, 460])
    a.save(
      [
        {
          hex: "abc123",
          lat: 0.1,
          lon: 0.2,
          alt_baro: 11000,
          track: 90,
          t: "B738",
          seen_pos: 4,
        },
      ],
      v,
      v,
      {},
      t,
    );
  let get = (key, q = "days=1") =>
    a.handle("/history/" + key, new URLSearchParams(q), 500);
  for (let name of ["summary", "business"])
    assert.deepEqual(await get(name).json(), golden[name]);
  assert.equal((await get("replay", "at=150").json()).scan.captured_at, 160);
  for (let key of ["export", "sessions-export"]) {
    let records = await get(key, "format=json").json();
    assert.equal(records.length, key === "export" ? 3 : 2);
    assert.doesNotMatch(
      await get(key).text(),
      /observer_lat|observer_lon|view_lat|view_lon/,
    );
  }
  a.prune(31 * 86400);
  assert.equal(await get("replay").json(), null);
});
