// Smart RIR, swipe/long-press to remove a set, pull a sheet down to close, superset chip, new exercises. Run: node tests/gestures.mjs
import { createRequire } from "module"; import { execSync, spawn } from "child_process";
const require = createRequire(import.meta.url);
const { chromium } = require(execSync("npm root -g").toString().trim() + "/playwright");
const srv = spawn("python3", ["-m", "http.server", "8767", "-d", process.env.SITE || "beta"], { stdio: "ignore" });
await new Promise(r => setTimeout(r, 800));
const STARTER = process.env.STARTER || "../private/logbook-starter-backup.json";
const results = []; const ok = (n, c) => results.push([c ? "PASS" : "FAIL", n]);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "en-GB" });
const page = await ctx.newPage(); const errors = []; page.on("pageerror", e => errors.push(e.message));
const cdp = await ctx.newCDPSession(page);
const touch = async (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
const dbAll = (store) => page.evaluate(async s => (await (await import("./js/db.js")).all(s)), store);
const sets = () => page.$$eval(".set", els => els.length);
const rirs = () => page.$$eval(".set [data-a=wRir]", els => els.map(e => e.textContent.trim()));
try {
  await page.goto("http://localhost:8767/"); await page.waitForSelector(".tour-card"); await page.click('.tour [data-a="tourEnd"]'); await page.waitForSelector(".tour", { state: "detached" }); await page.waitForTimeout(300);
  await page.setInputFiles('[data-in="impFile"]', STARTER); await page.waitForSelector("h1:has-text('Push')");
  const ids = (await dbAll("exercises")).map(e => e.id);
  ok("New exercises are in the library", ids.includes("ex_xbodyfly") && ids.includes("ex_bbwristcurl"));
  // --- palette: amber is the default, the old "orange" setting maps to it, the new colours exist
  ok("Default accent is amber", (await page.evaluate(() => document.documentElement.dataset.accent)) === "amber");
  await page.evaluate(async () => { const d = await import("./js/db.js"); const st = await d.getMeta("settings", {}); await d.setMeta("settings", { ...st, accent: "orange" }); });
  await page.reload(); await page.waitForSelector('[data-a="start"]');
  ok("An old 'orange' choice shows as amber", (await page.evaluate(() => document.documentElement.dataset.accent)) === "amber");
  await page.click('.tabbar [data-a="tab"][data-v="more"]'); await page.waitForSelector(".swatches");
  const sw = await page.$$eval(".swatches [data-a=accent]", b => b.map(x => x.dataset.v));
  ok("Palette has amber + emerald, ocean, bordeaux, violet + the existing colours", ["amber", "emerald", "ocean", "bordeaux", "violet", "blue", "teal"].every(k => sw.includes(k)) && !sw.includes("orange"));
  await page.click('[data-a="accent"][data-v="bordeaux"]'); await page.waitForTimeout(200);
  ok("Picking bordeaux applies it", (await page.evaluate(() => document.documentElement.dataset.accent)) === "bordeaux");
  await page.click('[data-a="accent"][data-v="amber"]'); await page.click('.tabbar [data-a="tab"][data-v="today"]'); await page.waitForSelector('[data-a="start"]');
  await page.evaluate(async () => { const d = await import("./js/db.js"); const ps = await d.all("programs"); const ex = ps[0].days[ps[0].nextDay || 0].exercises; ex[1].group = "A"; ex[2].group = "A"; await d.put("programs", ps[0]); });
  await page.reload(); await page.waitForSelector('[data-a="start"]');
  await page.click('[data-a="start"]'); await page.waitForSelector(".ex-name");
  // --- smart RIR: later untouched sets that had the same RIR follow the change
  const before = await rirs();
  await page.click('.set:nth-of-type(2) [data-a="wRir"], [data-a="wRir"][data-v="1"]'); await page.waitForSelector(".rirs"); await page.click('.rirs [data-v="0"]'); await page.waitForTimeout(200);
  const after = await rirs();
  ok("Changing a set's RIR moves the later sets that shared it", before[1] === before[2] && after[1] === "0" && after[2] === "0" && after[0] === before[0]);
  // --- remove a set by swiping (the hidden action the swipe reveals) and undo
  const n0 = await sets();
  await page.evaluate(() => document.querySelectorAll('.swipe-act[data-a="swipeDelSet"]')[1].click()); await page.waitForTimeout(250);
  ok("Swipe action removes that set", (await sets()) === n0 - 1);
  await page.click(".toast button"); await page.waitForTimeout(250);
  ok("Undo brings it back", (await sets()) === n0);
  // real finger swipe on a set row
  const box = await (await page.$(".swipe:nth-of-type(2) .swipe-in .last, .swipe-in .last")).boundingBox();
  await touch("touchStart", box.x + 60, box.y + 8); for (let i = 1; i <= 12; i++) await touch("touchMove", box.x + 60 - i * 12, box.y + 8); await touch("touchEnd");
  await page.waitForTimeout(300);
  ok("A finger swipe opens the Delete action on a set row", (await page.$$(".swipe.open")).length === 1);
  await page.mouse.click(200, 700); await page.waitForTimeout(300);
  ok("…and the exercise did not change under the finger", (await page.textContent(".ex-name")).includes("Bench"));
  // --- long press on a set opens its menu
  const b2 = await (await page.$(".swipe-in .last")).boundingBox();
  await touch("touchStart", b2.x + 20, b2.y + 10); await page.waitForTimeout(650); await touch("touchEnd"); await page.waitForTimeout(250);
  ok("Long-press on a set opens the set menu with Delete", (await page.$$(".menu button.danger")).length === 1);
  await page.click(".scrim", { position: { x: 10, y: 10 } }); await page.waitForTimeout(200);
  // --- pull the order sheet down to close
  await page.click('[data-a="wkList"]'); await page.waitForSelector(".sheet"); await page.waitForTimeout(250);
  const g = await (await page.$(".sheet .grab")).boundingBox();
  await touch("touchStart", g.x + g.width / 2, g.y + 4); for (let i = 1; i <= 12; i++) await touch("touchMove", g.x + g.width / 2, g.y + 4 + i * 25); await touch("touchEnd");
  await page.waitForTimeout(300);
  ok("Pulling the sheet down closes it", (await page.$$(".sheet")).length === 0);
  await page.click('[data-a="wkList"]'); await page.waitForSelector(".sheet"); await page.waitForTimeout(250);
  const g2 = await (await page.$(".sheet .grab")).boundingBox();
  await touch("touchStart", g2.x + g2.width / 2, g2.y + 4); for (let i = 1; i <= 3; i++) await touch("touchMove", g2.x + g2.width / 2, g2.y + 4 + i * 10); await touch("touchEnd"); await page.waitForTimeout(400);
  ok("A short pull springs back", (await page.$$(".sheet")).length === 1);
  await page.click(".scrim", { position: { x: 10, y: 10 } }); await page.waitForTimeout(200);
  // --- superset marker: link icon + letter in the chip's lower-right corner
  const ss = await page.$$eval("#strip button", bs => bs.filter(b => b.querySelector(".ss")).map(b => { const r = b.getBoundingClientRect(), q = b.querySelector(".ss").getBoundingClientRect(); return { rx: r.right - q.right, by: r.bottom - q.bottom, svg: !!b.querySelector(".ss .ssi"), letter: b.querySelector(".ss b").textContent }; }));
  ok("Superset chips carry the logo mark and their letter", ss.length >= 2 && ss.every(x => x.svg && /^[A-D]$/.test(x.letter)));
  ok("…in the lower right corner", ss.every(x => x.rx < 14 && x.by < 8));
  // --- landscape stays usable
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(400);
  const lay = await page.evaluate(() => ({ body: document.getElementById("wkbody").getBoundingClientRect().height, foot: document.querySelector(".wk-foot").getBoundingClientRect().height }));
  ok("Landscape: the sets area keeps at least 240 px", lay.body >= 240 && lay.foot < 70);
  ok("No page errors", errors.length === 0);
} catch (e) { ok("exception: " + e.message.split("\n")[0], false); }
await browser.close(); srv.kill();
for (const r of results) console.log(r[0].padEnd(5), r[1]);
process.exit(results.some(r => r[0] === "FAIL") ? 1 : 0);
