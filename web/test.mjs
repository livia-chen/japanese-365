import test from "node:test";
import assert from "node:assert/strict";
import worker from "./dist/server/index.js";
import { database } from "./local.mjs";
import { schedule, normalize, questions } from "./logic.js";
const DB = database(),
  origin = "https://example.org";
const call = (data, user = "owner", from = origin, path = "/api") =>
  worker.fetch(
    new Request(origin + path, {
      headers: {
        origin: from,
        "Content-Type": "application/json",
        "oai-authenticated-user-id": user,
      },
      method: data ? "POST" : "GET",
      body: data && JSON.stringify(data),
    }),
    { DB },
  );
test("private routes and cross-origin refusal", async () => {
  for (let path of ["/", "/app.js", "/api", "/private/feedback/day-011.json"])
    assert.equal((await call(null, "", origin, path)).status, 401);
  assert.equal((await call({}, "owner", "https://elsewhere.org")).status, 403);
  const js = await (await call(null, "owner", origin, "/app.js")).text();
  assert(!js.includes("一类动词て形五组规律"));
});
test("validate lessons, ingest new day, upsert, restore and reject stale writes", async () => {
  const s = await (await call()).json();
  assert(s.lessons.length >= 11);
  assert.equal(s.feedback.find((x) => x.day === 11).quizResult, null);
  assert.equal(s.feedback.find((x) => x.day === 10).quizResult.correct, 4);
  const next = {
    ...s.lessons.at(-1),
    day: Math.max(...s.lessons.map((l) => l.day)) + 1,
    reading: "test",
  };
  const post = (value, revision = 0, key = "import", preview = false) =>
    call({ revision, key, preview, value, version: s.version, id: "1" });
  for (let bad of [
    [{}],
    [{ ...next, date: "2026-02-30" }],
    [next, next],
    [{ ...next, vocabulary: [{ pitch: -1 }] }],
  ])
    assert.equal((await post(bad)).status, 400);
  assert.equal(
    (await (await post([next], 0, "import", true)).json())[0].previous,
    null,
  );
  assert.equal((await post([next])).status, 200);
  assert.equal((await post([next])).status, 409);
  assert.equal(
    (await (await post([next], 1, "import", true)).json())[0].previous,
    next.title,
  );
  const copy = await (await post([{ ...next, title: "updated" }], 1)).json();
  assert.equal(Object.keys(copy.data.imports).length, 1);
  assert.equal(copy.data.imports[next.day].title, "updated");
  assert.equal((await post("note", 2, "notes")).status, 200);
  assert.equal((await (await call()).json()).data.notes[1], "note");
  assert.equal(
    (await (await call(null, "different")).json()).data.notes[1],
    undefined,
  );
  assert.equal((await post(s.data, 3, "restore")).status, 200);
  assert.deepEqual((await (await call()).json()).data, s.data);
});
test("spaced dates, generated practice and kana", () => {
  assert.equal(
    schedule({ date: "2026-12-31", reviews: ["2027-01-03"] }, [1, 3, 7]),
    "2027-01-07",
  );
  assert.equal(normalize("に／で。"), "にで");
  assert.equal(
    questions({ quiz: [], vocabulary: [{ word: "猫", kana: "ねこ" }] })[0]
      .answer,
    "ねこ",
  );
});
import { createCanvas } from "@napi-rs/canvas";
import { card } from "./card.js";
import { writeFileSync } from "node:fs";
test("PNG dimensions and repeatability for seed lessons", async () => {
  const s = await (await call()).json();
  globalThis.document = { createElement: () => createCanvas(1, 1) };
  for (const l of s.lessons) {
    const png = card(l, s.theme).toBuffer("image/png");
    assert.equal(png.readUInt32BE(16), 1080);
    assert.equal(png.readUInt32BE(20), 1920);
    assert(png.length > 30000);
    if (l.day === 11) {
      assert(png.equals(card(l, s.theme).toBuffer("image/png")));
      writeFileSync("generated/sample.png", png);
    }
  }
});
import { references } from "./reference-build.mjs";
import { mkdtempSync, cpSync, readFileSync } from "node:fs";
import { clockReadings } from "./reference.js";
test("new topics auto-load, invalid time sets fail, every hour/minute combination works", async () => {
  const s = await (await call()).json();
  const dir = mkdtempSync("generated/refs-");
  cpSync(
    (process.env.SOURCE ||
      (process.cwd().endsWith("/web") ? ".." : "../../japanese-365")) +
      "/data/reference",
    dir,
    { recursive: true },
  );
  const file = dir + "/custom.json";
  const added = {
    schemaVersion: 1,
    id: "new-topic",
    title: "test",
    linkedDays: [1],
    sections: [{ title: "test", rows: [{ dynamic: "abc", pitch: null }] }],
  };
  writeFileSync(file, JSON.stringify(added));
  assert.equal(references(dir, s.lessons).length, s.reference.length + 1);
  writeFileSync(file, JSON.stringify({ ...added, id: "time" }));
  assert.throws(() => references(dir, s.lessons));
  writeFileSync(file, JSON.stringify(added));
  const time = s.reference.find((t) => t.id === "time");
  const [hours, minutes] = ["hours", "minutes"].map(
    (k) => time.sections.find((x) => x.id === k).rows,
  );
  assert.equal(hours.length, 13);
  assert.equal(minutes.length, 60);
  for (const h of hours)
    for (const m of minutes) assert(clockReadings(h, m)[0].startsWith(h.kana));
  assert.deepEqual(clockReadings(hours[4], minutes[0]), ["よじ"]);
  assert(clockReadings(hours[7], minutes[30]).includes("ななじはん"));
  assert(clockReadings(hours[9], minutes[10]).includes("くじじっぷん"));
  minutes[1] = minutes[0];
  writeFileSync(dir + "/time.json", JSON.stringify(time));
  assert.throws(() => references(dir, s.lessons));
});
