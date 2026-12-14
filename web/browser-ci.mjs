// Private CI only. Serve the built application in-memory to a browser with an isolated SQLite journal.
import { chromium } from "playwright-core";
import { unzipSync } from "fflate";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import worker from "./dist/server/index.js";
import { database } from "./local.mjs";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const origin = "https://study.invalid";
const DB = database();
try {
  for (const [width, height] of [
    [375, 812],
    [768, 1024],
    [1440, 960],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 1000,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.name));
    await page.route("**/*", async (route) => {
      const r = route.request();
      if (new URL(r.url()).origin !== origin) return route.abort();
      const req = new Request(r.url(), {
        method: r.method(),
        headers: { ...r.headers(), "oai-authenticated-user-id": "ci" },
        body: r.postData() || undefined,
      });
      const response = await worker.fetch(req, { DB });
      await route.fulfill({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: Buffer.from(await response.arrayBuffer()),
      });
    });
    page.setDefaultTimeout(10000);
    const click = (key) =>
      page
        .locator('[data-go="' + key + '"]')
        .first()
        .click();
    const fits = async () => {
      const report = await page.evaluate(() => [
        innerWidth,
        scrollX,
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
        ...Array.from(
          document.querySelectorAll(
            "body,main,.ref,.filters,.ref-grid,aside,#tables,.scroll-table,.ref-grid section,select,header",
          ),
        ).map((e) => [
          e.className || e.nodeName,
          e.offsetWidth,
          e.scrollWidth,
          Math.round(e.getBoundingClientRect().right),
        ]),
      ]);
      if (report[2] > report[0])
        console.log("overflow dimensions", JSON.stringify(report));
      const extra = await page.evaluate(() =>
        [...document.querySelectorAll("body *")]
          .filter(
            (e) =>
              e.getBoundingClientRect().right > innerWidth + 1 &&
              !e.parentElement?.closest(".scroll-table") &&
              !(e instanceof SVGElement),
          )
          .map(
            (e) =>
              e.nodeName +
              "." +
              e.className +
              ":" +
              Math.round(e.getBoundingClientRect().right),
          )
          .slice(0, 18),
      );
      if (extra.length) console.log("overflow elements", JSON.stringify(extra));
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "document overflow " + width + " " + new URL(page.url()).hash,
      );
    };
    await page.goto(origin + "/");
    await page.waitForSelector(".hero");
    await fits();
    await click("nav:2");
    await fits();
    await click("ref:time");
    await fits();
    assert.equal(await page.locator("tbody tr").count(), 73);
    await page.selectOption("#hour", "9");
    await page.selectOption("#minute", "30");
    assert((await page.innerText("#reading")).includes("くじはん"));
    await page.selectOption("#sound", "geminate");
    assert((await page.locator("tbody tr").count()) > 0);
    await click("day:8");
    await fits();
    await click("card:8");
    assert.equal(await page.locator("canvas").getAttribute("width"), "1080");
    const getFile = async (key) => {
      const p = page.waitForEvent("download");
      await click(key);
      return readFileSync(await (await p).path());
    };
    const png = await getFile("png:8");
    assert.equal(png.readUInt32BE(20), 1920);
    await click("close");
    await click("nav:1");
    await fits();
    await click("batch");
    await click("all");
    for (const n of [8, 11])
      await page.check('#checks input[value="' + n + '"]');
    const batch = unzipSync(await getFile("pack"));
    assert.equal(Object.keys(batch).length, 2);
    assert(Buffer.from(batch["Japanese365-008.png"]).equals(png));
    await click("close");
    await click("nav:2");
    await click("ref:verb-forms");
    await fits();
    await click("drill:verb");
    await page.fill("#practice", "買って");
    await click("judge");
    assert((await page.innerText("#judgement")).includes("回答正确"));
    await click("close");
    await click("nav:3");
    await fits();
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Passed", width, height);
  }
} finally {
  await browser.close();
}
