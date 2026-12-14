import { references } from "./reference-build.mjs";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import Ajv from "ajv/dist/2020.js";
import formats from "ajv-formats";
import standalone from "ajv/dist/standalone/index.js";
import { createHash } from "node:crypto";
const root =
  process.env.SOURCE ||
  (fs.existsSync("../schema/lesson.schema.json") ? ".." : "../../japanese-365");
const read = (p) => JSON.parse(fs.readFileSync(root + "/" + p, "utf8"));
const ajv = formats(new Ajv({ code: { source: true }, allowUnionTypes: true }));
fs.mkdirSync("generated", { recursive: true });
function load(dir, name) {
  const check = ajv.compile(read("schema/" + name + ".schema.json"));
  if (name === "lesson")
    fs.writeFileSync("generated/check.cjs", standalone(ajv, check));
  const days = new Set();
  return fs
    .readdirSync(root + "/" + dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => {
      let x = read(dir + "/" + f);
      if (
        !check(x) ||
        f !== "day-" + String(x.day).padStart(3, "0") + ".json" ||
        days.has(x.day)
      )
        throw Error(f + " " + ajv.errorsText(check.errors));
      days.add(x.day);
      return x;
    });
}
const seed = {
  lessons: load("data/lessons", "lesson"),
  feedback: process.argv.includes("--pages") ? [] : load("private/feedback", "feedback"),
  theme: read("config/learning.json"),
};
if (!seed.lessons.length) throw Error("Empty library");
seed.reference = references(root + "/data/reference", seed.lessons);
seed.version = createHash("sha256")
  .update(JSON.stringify(seed))
  .digest("hex")
  .slice(0, 12);
seed.commit = execFileSync(
  "git",
  ["-C", root, "rev-parse", "--short", "HEAD"],
  { encoding: "utf8" },
).trim();
fs.writeFileSync("generated/seed.json", JSON.stringify(seed));
const js = await build({
  loader: { ".svg": "text" },
  entryPoints: ["client.js"],
  define: { __PAGES__: String(process.argv.includes("--pages")) },
  bundle: true,
  minify: true,
  write: false,
});
if (process.argv.includes("--pages")) {
  const out = "dist/pages";
  fs.mkdirSync(out, { recursive: true });
  fs.copyFileSync("index.html", out + "/index.html");
  fs.copyFileSync("style.css", out + "/style.css");
  fs.writeFileSync(out + "/app.js", js.outputFiles[0].text);
  fs.writeFileSync(out + "/courses.json", JSON.stringify(seed));
  console.log(seed.commit, seed.lessons.length, "public lessons");
  process.exit(0);
}
fs.writeFileSync(
  "generated/ui.json",
  JSON.stringify({
    js: js.outputFiles[0].text,
    css: fs.readFileSync("style.css", "utf8"),
  }),
);
await build({
  entryPoints: ["worker.js"],
  bundle: true,
  format: "esm",
  platform: "browser",
  outfile: "dist/server/index.js",
});
console.log(seed.commit, seed.version, seed.lessons.length, "lessons");
if (process.argv.includes("--preview")) {
  const fixture = {
    ...seed,
    feedback: [],
    lessons: seed.lessons.map((l) => ({
      ...l,
      quiz: l.quiz.map((q) => ({ ...q })),
    })),
  };
  fixture.feedback = [
    { day: 10, date: "2026-12-13", selfAssessment: [], quizResult: null },
  ];
  fs.writeFileSync("generated/demo.json", JSON.stringify(fixture));
  await build({
    stdin: {
      contents: fs
        .readFileSync("worker.js", "utf8")
        .replace("generated/seed", "generated/demo"),
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "esm",
    outfile: "generated/demo.mjs",
  });
}
