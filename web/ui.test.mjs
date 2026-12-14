import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { database } from "./local.mjs";
import worker from "./dist/server/index.js";
const origin = "https://study.example",
  DB = database();
async function get(path, opts = {}) {
  const headers = {
    "oai-authenticated-user-id": "owner",
    origin,
    ...opts.headers,
  };
  return worker.fetch(new Request(origin + path, { ...opts, headers }), { DB });
}
async function device(width) {
  const dom = new JSDOM(await (await get("/")).text(), {
    url: origin,
    runScripts: "outside-only",
  });
  const w = dom.window;
  w.innerWidth = width;
  w.fetch = get;
  w.scrollTo = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.eval(await (await get("/app.js")).text());
  const $ = (s) => w.document.querySelector(s);
  const click = async (a) => {
    let el = $('[data-go="' + a + '"]');
    assert(el, a);
    el.click();
    await new Promise((r) => setTimeout(r, 20));
  };
  await new Promise((r) => setTimeout(r, 25));
  assert.match($("#app").textContent, /每日课程/);
  return { w, $, click };
}
test("course, index, quiz correction, study note sync between two DOM instances", async (t) => {
  let a = await device(375);
  t.after(() => a.w.close());
  const { $, click } = a;
  await click("nav:2");
  await click("tab:词汇");
  assert.match($("#results").textContent, /食べる/);
  await click("day:11");
  assert.match($("main").textContent, /历史测验\s*未知/);
  await click("quiz:11");
  $("#answer").value = "错";
  await click("answer");
  assert.match($("#reveal").textContent, /起きて/);
  await click("close");
  await click("nav:3");
  await click("quiz:11:0");
  $("#answer").value = "起きて";
  await click("answer");
  assert.match($("#reveal").textContent, /回答正确/);
  await click("close");
  await click("nav:1");
  await click("day:1");
  $("#note").value = "test note";
  await click("note:1");
  await click("star:1");
  await click("study:1");
  let d = await device(1280);
  t.after(() => d.w.close());
  await d.click("nav:4");
  await d.click("day:1");
  assert.equal(d.$("#note").value, "test note");
  assert.match(d.$("main").textContent, /下次复习/);
  await d.click("settings");
  d.$("#json").value = "{";
  await d.click("preview");
  assert.match(d.$("#preview").textContent, /格式有误/);
});
test("handbook, live filtering, clock, conjugation and saved mastery", async (t) => {
  const { w, $, click } = await device(768);
  t.after(() => w.close());
  await click("nav:2");
  await click("ref:time");
  assert.equal(w.document.querySelectorAll("#tables tbody tr").length, 73);
  assert.match($("#reading").textContent, /しちじはん/);
  $("#minute").value = "8";
  $("#hour").value = "4";
  $("#minute").dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.match($("#reading").textContent, /よじはっぷん/);
  $("#refquery").value = "59分";
  $("#refquery").dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.equal(w.document.querySelectorAll("#tables tbody tr").length, 1);
  await click("day:8");
  await click("master:8:待加强");
  await click("nav:3");
  assert.match($("main").textContent, /时间表达/);
  await click("nav:2");
  await click("ref:verb-forms");
  await click("drill:verb");
  $("#practice").value = "買って";
  await click("judge");
  assert.match($("#judgement").textContent, /回答正确/);
  await click("close");
  await click("day:3");
  assert($('[data-go="ref:verb-forms"]'));
});
