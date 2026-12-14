import fs from "node:fs";
import assert from "node:assert/strict";
export function references(dir, lessons) {
  const ids = new Set();
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  const result = files.map((f) => {
    const x = JSON.parse(fs.readFileSync(dir + "/" + f, "utf8"));
    const check = (v, reason) => assert(v, f + " · " + reason);
    check(
      x.schemaVersion === 1 &&
        typeof x.id === "string" &&
        /^[\p{L}\p{N}_.-]+$/u.test(x.id) &&
        !ids.has(x.id),
      "invalid or duplicate id",
    );
    ids.add(x.id);
    check(
      typeof x.title === "string" &&
        x.title.trim() &&
        Array.isArray(x.sections) &&
        x.sections.length,
      "empty topic",
    );
    check(
      Array.isArray(x.linkedDays) &&
        x.linkedDays.every((day) => lessons.some((l) => l.day === day)),
      "unknown lesson",
    );
    for (const s of x.sections) {
      check(
        typeof s.title === "string" && (s.rows?.length || s.items?.length),
        "empty section",
      );
      if (s.columns)
        check(
          Array.isArray(s.columns) &&
            s.columns.every((c) => typeof c === "string"),
          "bad columns",
        );
      if (s.rows)
        check(
          Array.isArray(s.rows) &&
            s.rows.every(
              (r) =>
                r &&
                typeof r === "object" &&
                !Array.isArray(r) &&
                (r.pitch == null ||
                  (Number.isInteger(r.pitch) && r.pitch >= 0)),
            ),
          "bad row",
        );
      if (s.items) check(Array.isArray(s.items), "bad items");
    }
    if (x.id === "time")
      for (const [id, n] of [
        ["hours", 13],
        ["minutes", 60],
      ]) {
        const sections = x.sections.filter((s) => s.id === id);
        const rows = sections[0]?.rows;
        check(
          sections.length === 1 &&
            rows?.length === n &&
            new Set(rows.map((r) => r.value)).size === n,
          "wrong count or duplicate " + id,
        );
        check(
          rows.every(
            (r) =>
              Number.isInteger(r.value) &&
              r.value >= 0 &&
              r.value < n &&
              r.label &&
              r.kana &&
              Array.isArray(r.alternatives),
          ),
          "invalid " + id,
        );
        rows.sort((a, b) => a.value - b.value);
      }
    return x;
  });
  for (let id of ["time", "verb-forms", "particles", "frequency", "adjectives"])
    assert(ids.has(id), "Missing reference " + id);
  return result;
}
