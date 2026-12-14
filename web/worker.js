import seed from "./generated/seed.json";
import valid from "./generated/check.cjs";
import ui from "./generated/ui.json";
const html =
  '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Japanese 365 · 日语学习手帐</title><link rel="stylesheet" href="/style.css"><body><div id="app">正在打开学习手帐…</div><dialog></dialog><output hidden></output><script src="/app.js"></script></body></html>';
function send(body, status = 200, type = "application/json") {
  return new Response(
    type === "application/json" ? JSON.stringify(body) : body,
    {
      status,
      headers: {
        "Content-Type": type + "; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; form-action 'self'",
      },
    },
  );
}
export default {
  async fetch(req, env) {
    const owner = req.headers.get("oai-authenticated-user-id");
    if (!owner) return send("请登录站点所有者账号", 401);
    const url = new URL(req.url);
    if (req.method === "GET") {
      if (url.pathname === "/") return send(html, 200, "text/html");
      if (url.pathname === "/app.js")
        return send(ui.js, 200, "text/javascript");
      if (url.pathname === "/style.css") return send(ui.css, 200, "text/css");
    }
    if (url.pathname !== "/api") return send("不存在", 404);
    const db = env.DB;
    try {
      await db
        .prepare(
          "CREATE TABLE IF NOT EXISTS journal(owner TEXT PRIMARY KEY, revision INTEGER NOT NULL, payload TEXT NOT NULL)",
        )
        .run();
      const row = await db
        .prepare("SELECT revision,payload FROM journal WHERE owner=?")
        .bind(owner)
        .first();
      const revision = row?.revision || 0;
      let data = row
        ? JSON.parse(row.payload)
        : {
            notes: {},
            stars: {},
            study: {},
            results: {},
            resolved: {},
            imports: {},
          };
      data.mastery ??= {};
      if (req.method === "POST") {
        if (
          req.headers.get("origin") !== url.origin ||
          req.headers.get("content-type") !== "application/json"
        )
          return send("访问被拒绝", 403);
        const raw = await req.text();
        if (raw.length > 500000) return send("请分批导入", 413);
        let input;
        try {
          input = JSON.parse(raw);
        } catch {
          return send("JSON 格式有误", 400);
        }
        if (input?.revision !== revision || input?.version !== seed.version)
          return send("其他设备或课程已更新，请刷新页面后重试", 409);
        const { key, id, value } = input;
        if (key === "import" || key === "restore") {
          let list =
            key === "restore" ? Object.values(value?.imports || {}) : value;
          if (!Array.isArray(list) || (!list.length && key === "import"))
            return send("请选择课程", 400);
          let ids = new Set();
          for (const x of list) {
            if (!valid(x))
              return send(
                "课程格式错误 " +
                  valid.errors[0].instancePath +
                  " " +
                  valid.errors[0].message,
                400,
              );
            if (ids.has(x.day)) return send("文件内 Day 重复", 400);
            ids.add(x.day);
          }
          if (key === "restore") {
            if (!validJournal(value)) return send("备份格式错误", 400);
            data = value;
            data.imports = {};
          }
          for (const x of list) data.imports[x.day] = x;
          if (input.preview)
            return send(
              list.map((x) => ({
                day: x.day,
                title: x.title,
                previous:
                  (
                    dataForPreview(row, x.day) ||
                    seed.lessons.find((l) => l.day === x.day)
                  )?.title ?? null,
              })),
            );
        } else {
          if (
            ![
              "notes",
              "stars",
              "study",
              "results",
              "resolved",
              "mastery",
            ].includes(key) ||
            typeof id !== "string" ||
            !/^\d+(:.*)?$/s.test(id)
          )
            return send("记录错误", 400);
          data[key][id] = value;
          if (!validJournal(data)) return send("记录格式有误", 400);
        }
        const payload = JSON.stringify(data);
        if (payload.length > 450000) return send("记录容量不足，请先备份", 413);
        const result = await db
          .prepare(
            "INSERT INTO journal VALUES(?,1,?) ON CONFLICT(owner) DO UPDATE SET revision=revision+1,payload=excluded.payload WHERE revision=?",
          )
          .bind(owner, payload, revision)
          .run();
        if (!result.meta.changes) return send("其他设备已更新，请刷新", 409);
        return send({ revision: revision + 1, data });
      }
      if (req.method !== "GET") return send("请求错误", 405);
      return send({ ...seed, data, revision });
    } catch {
      return send("同步失败，请稍后重试", 503);
    }
  },
};
function dataForPreview(row, id) {
  return row && JSON.parse(row.payload).imports[id];
}
const date = (x) =>
  typeof x === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(x) &&
  Number.isFinite(Date.parse(x));
function validJournal(j) {
  const obj = (x) => x && typeof x === "object" && !Array.isArray(x);
  const all = (k, test) =>
    obj(j[k]) &&
    Object.entries(j[k]).every(([id, x]) => /^\d+(:.*)?$/s.test(id) && test(x));
  return (
    obj(j) &&
    obj(j.imports) &&
    (j.mastery === undefined ||
      all("mastery", (v) => ["待加强", "学习中", "已掌握"].includes(v))) &&
    all("notes", (v) => typeof v === "string") &&
    all("stars", (v) => typeof v === "boolean") &&
    all("resolved", (v) => typeof v === "boolean") &&
    all(
      "study",
      (v) =>
        obj(v) &&
        date(v.date) &&
        Array.isArray(v.reviews) &&
        v.reviews.every(date),
    ) &&
    all(
      "results",
      (v) =>
        obj(v) &&
        typeof v.answer === "string" &&
        typeof v.ok === "boolean" &&
        date(v.date),
    )
  );
}
