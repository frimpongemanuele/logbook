// History trend arrows, landing page progress, add-exercise prompt, suggestions for added exercises, order-sheet delete, yellow, one-file backup. Run: node tests/progress.mjs
import { createRequire } from "module"; import { execSync, spawn } from "child_process";
const require = createRequire(import.meta.url);
const { chromium } = require(execSync("npm root -g").toString().trim() + "/playwright");
const srv = spawn("python3", ["-m", "http.server", "8768", "-d", process.env.SITE || "beta"], { stdio: "ignore" });
await new Promise(r => setTimeout(r, 800));
const STARTER = process.env.STARTER || "../private/logbook-starter-backup.json";
const results = []; const ok = (n, c) => results.push([c ? "PASS" : "FAIL", n]);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "en-GB" });
const page = await ctx.newPage(); const errors = []; page.on("pageerror", e => errors.push(e.message));
await page.addInitScript(() => { window.__share = []; navigator.canShare = () => true; navigator.share = async (d) => { window.__share.push(Object.keys(d)); }; });
const dbAll = (store) => page.evaluate(async s => (await (await import("./js/db.js")).all(s)), store);
try {
  await page.goto("http://localhost:8768/"); await page.waitForSelector(".tour-card"); await page.click('.tour [data-a="tourEnd"]'); await page.waitForSelector(".tour", { state: "detached" }); await page.waitForTimeout(300);
  await page.setInputFiles('[data-in="impFile"]', STARTER); await page.waitForSelector("h1:has-text('Push')"); await page.waitForTimeout(400);
  // dated copies of one workout: A (base), B (+5 kg), C (−5 kg), D (same as C)
  await page.evaluate(async () => {
    const d = await import("./js/db.js"); const base = (await d.all("sessions")).find(x => x.status === "completed");
    const day = 864e5, mk = (id, ago, delta) => { const c = JSON.parse(JSON.stringify(base)); c.id = id; c.dateUnknown = false; c.startedAt = Date.now() - ago * day; c.endedAt = c.startedAt + 36e5; c.suggestions = []; c.exercises.forEach(e => e.sets.forEach(s => { if (s.load) s.load += delta; })); return c; };
    for (const c of [mk("tA", 9, 0), mk("tB", 6, 5), mk("tC", 3, -5), mk("tD", 1, -5)]) { c.dayId = base.dayId; c.dayName = base.dayName; await d.put("sessions", c); }
  });
  await page.reload(); await page.waitForSelector(".greet");
  ok("Landing page greets and shows the overall progress chart", (await page.textContent(".greet")).match(/Good (morning|afternoon|evening)/) && (await page.$$(".card svg.chart")).length === 1);
  await page.click('[data-a="todayM"][data-v="vol"]'); await page.waitForTimeout(250);
  ok("…which can switch to weekly volume", (await page.$$('.seg button.on[data-v="vol"]')).length === 1 && (await page.$$("svg.chart")).length === 1);
  ok("…and the usual workout of the day is still there", (await page.$$('[data-a="start"]')).length === 1);
  ok("No name yet: header asks to add one", /add your name/i.test(await page.textContent(".home-head")));
  await page.click('.home-head .hello'); await page.waitForSelector("#sheetText"); await page.fill("#sheetText", "Emanuele"); await page.click('.sheet [data-a="textOk"]'); await page.waitForTimeout(300);
  ok("Name shows under the greeting, with the initial in the avatar", (await page.textContent(".home-head .greet")).includes("Emanuele") && (await page.textContent(".avatar")).trim() === "E");
  await page.screenshot({ path: "/tmp/home.png" });
  ok("Gear opens More", await page.evaluate(() => !!document.querySelector('.home-head .gear[data-a="tab"][data-v="more"]')));
  ok("Programs is no longer in the tab bar", (await page.$$('.tabbar [data-v="programs"]')).length === 0 && (await page.$$(".tabbar button")).length === 4);
  ok("No program reminder yet", (await page.$$(".duecard")).length === 0);
  await page.evaluate(async () => { const d = await import("./js/db.js"); const ps = await d.all("programs"); const a = ps.find(p => p.status === "active"); a.createdAt = Date.now() - 100 * 864e5; await d.put("programs", a);
    for (const x of await d.all("sessions")) if (x.programId === a.id) { if (x.id === "tA") x.startedAt = Date.now() - 100 * 864e5; else if (!x.id.startsWith("t")) x.dateUnknown = true; await d.put("sessions", x); } });
  await page.reload(); await page.waitForSelector(".greet");
  ok("After 12+ weeks on a program the Today page reminds you", /weeks on the same program/.test(await page.textContent(".duecard")));
  await page.click('[data-a="progLater"]'); await page.waitForTimeout(250);
  ok("…and 'remind me later' hides it", (await page.$$(".duecard")).length === 0);
  await page.click('.tabbar [data-v="more"]'); await page.waitForTimeout(150);
  ok("More: Programs card is collapsed and shows week progress", (await page.$$(".prog-set")).length === 0 && /Week \d+ of 12/.test(await page.textContent(".pbar-wrap")));
  await page.click('[data-a="openPrograms"]'); await page.locator('[data-a="openProgram"]').first().click(); await page.waitForSelector("#pstart");
  await page.fill("#pstart", new Date().toISOString().slice(0, 10)); await page.waitForTimeout(300);
    ok("Setting the program start date to today resets it to week 1", /Week 1 of/.test(await page.textContent(".pbar-wrap")));
  await page.click('[data-a="progLen"]'); await page.waitForSelector(".keys"); await page.click('[data-a="kKey"][data-v="C"]'); await page.click('[data-a="kKey"][data-v="6"]'); await page.click('[data-a="kOk"]'); await page.waitForTimeout(300);
  ok("Custom program length shows 'of 6'", /of 6/.test(await page.textContent(".pbar-wrap")));
  await page.click('.tabbar [data-v="today"]').catch(() => {}); await page.evaluate(() => document.querySelector('.tabbar [data-v="today"]')?.click()); await page.waitForTimeout(200);
  await page.click('.tabbar [data-a="tab"][data-v="history"]'); await page.waitForSelector(".swipe");
  const trends = await page.$$eval(".swipe", rows => rows.map(r => ({ id: r.querySelector("[data-id]")?.dataset.id, cls: r.querySelector(".trend")?.className.replace("trend ", ""), txt: r.querySelector(".rowbtn .r")?.textContent })));
  const by = Object.fromEntries(trends.map(x => [x.id, x]));
  ok("Newer workout with more volume shows a green up arrow", by.tB?.cls === "up");
  ok("…less volume shows a red down arrow", by.tC?.cls === "down");
  ok("…same volume shows a dash, and so does a first workout", by.tD?.cls === "none" && by.tA?.cls === "none");
  ok("History rows no longer show the kg total", trends.every(x => !/kg/.test(x.txt || "")) && /sets/.test(by.tB.txt));
  // --- recently deleted bins are collapsible and short
  await page.evaluate(async () => { const d = await import("./js/db.js"); const base = (await d.all("sessions")).find(x => x.status === "completed");
    for (let i = 0; i < 8; i++) { const c = JSON.parse(JSON.stringify(base)); c.id = "dz" + i; c.status = "discarded"; c.startedAt = Date.now() - i * 864e5; await d.put("sessions", c); } });
  await page.reload(); await page.waitForSelector(".greet"); await page.click('.tabbar [data-v="more"]'); await page.waitForTimeout(200);
  ok("Discarded workouts start collapsed with a count", (await page.$$('[data-a="restoreSession"]')).length === 0 && /\d+/.test(await page.textContent('[data-a="toggleBin"][data-v="sess"]')));
  await page.click('[data-a="toggleBin"][data-v="sess"]'); await page.waitForTimeout(150);
  ok("…opening shows only the latest 5", (await page.$$('[data-a="restoreSession"]')).length === 5);
  await page.click('[data-a="binAll"][data-v="sess"]'); await page.waitForTimeout(150);
  ok("…'Show all' reveals the rest", (await page.$$('[data-a="restoreSession"]')).length >= 8);
  await page.click('.tabbar [data-v="today"]'); await page.waitForTimeout(150);
  // --- add an exercise during a workout
  await page.click('.tabbar [data-a="tab"][data-v="today"]'); await page.evaluate(async () => { const d = await import("./js/db.js"); const c = (await d.all("sessions")).find(x => x.id === "tD"); c.exercises[0].sets.forEach(x => { x.done = true; x.load = 77.5; x.reps = 11; }); await d.put("sessions", c); });
  await page.reload(); await page.waitForSelector(".greet"); await page.click('[data-a="start"]'); await page.waitForSelector(".ex-name");
  const first = await page.evaluate(async () => { const d = await import("./js/db.js"); const a = (await d.all("sessions")).find(x => x.status === "in_progress"); const x = a.exercises[0].sets.find(y => y.type !== "warmup"); return [x.load, x.reps, a.exercises[0].exId]; });
  ok("New workout prefills last time's weight and reps (77.5 × 11)", first[0] === 77.5 && first[1] === 11);
  // strip stays on the current exercise when the workout is reopened
  await page.evaluate(() => document.querySelectorAll("#strip button")[4]?.click()); await page.waitForTimeout(300);
  await page.click('#app [data-a="tab"][data-v="today"], [data-a="tab"][data-v="today"]'); await page.waitForTimeout(200); await page.click('[data-a="openWorkout"]'); await page.waitForTimeout(400);
  const vis = await page.evaluate(() => { const st = document.getElementById("strip"), on = st.querySelector(".on"), a = st.getBoundingClientRect(), b = on.getBoundingClientRect(); return b.left >= a.left - 1 && b.right <= a.right + 1; });
  ok("Reopened workout keeps the strip on the current exercise", vis);
  await page.evaluate(() => document.querySelectorAll("#strip button")[0]?.click()); await page.waitForTimeout(200);
  const planBefore = (await dbAll("programs"))[0].days.reduce((a, d) => a + d.exercises.length, 0);
  await page.click('[data-a="addToWorkout"]'); await page.waitForSelector(".search"); await page.fill(".search", "Cable Fly"); await page.waitForTimeout(250);
  await page.locator('[data-a="picked"]').first().click(); await page.waitForSelector(".menu");
  ok("Adding an exercise asks: only this workout, or future ones too", (await page.$$(".menu button")).length === 2 && /future/.test(await page.textContent(".menu")));
  await page.click('.menu button:has-text("Only this workout")'); await page.waitForTimeout(250);
  ok("'Only this workout' leaves the plan alone", (await dbAll("programs"))[0].days.reduce((a, d) => a + d.exercises.length, 0) === planBefore);
  await page.click('[data-a="addToWorkout"]'); await page.waitForSelector(".search"); await page.fill(".search", "Face Pull"); await page.waitForTimeout(250);
  await page.locator('[data-a="picked"]').first().click(); await page.waitForSelector(".menu"); await page.click('.menu button:has-text("future")'); await page.waitForTimeout(300);
  const progs = await dbAll("programs"); const day = progs[0].days.find(d => d.exercises.some(e => e.exId === "ex_facepull"));
  ok("'Future workouts too' adds it to this split day in the plan", !!day && planBefore + 1 === progs[0].days.reduce((a, d) => a + d.exercises.length, 0));
  // --- log sets on both added exercises, then finish: they must appear in the review
  const names = await page.$$eval("#strip button[data-a=goto]", b => b.length);
  for (const idx of [names - 2, names - 1]) {
    await page.click(`#strip button[data-v="${idx}"]`); await page.waitForTimeout(150);
    const n = await page.$$eval('.set [data-a="check"]', b => b.length);
    for (let i = 0; i < n; i++) { await page.locator('.set:not(.done) [data-a="check"]').first().click(); await page.waitForTimeout(80); }
  }
  await page.click('[data-a="askFinish"]'); await page.waitForSelector('[data-a="confirmOk"]'); await page.click('[data-a="confirmOk"]'); await page.waitForSelector(".stats", { timeout: 8000 }).catch(async () => { console.log("NO SUMMARY", await page.evaluate(() => document.body.innerText.slice(0, 400))); });
  const sug = await page.$$eval(".card .faint.small", els => els.map(e => e.textContent.trim()));
  ok("The review offers a suggestion for the exercise added to this workout only", sug.some(x => /Cable Fly/i.test(x)));
  ok("…and for the one added to the plan", sug.some(x => /Face Pull/i.test(x)));
  // --- delete from the exercise order sheet
  await page.click('[data-a="tab"][data-v="today"]'); await page.click('[data-a="start"]'); await page.waitForSelector(".ex-name");
  const before = await page.$$eval("#strip button[data-a=goto]", b => b.length);
  await page.click('[data-a="wkList"]'); await page.waitForSelector(".sheet [data-a=orderDel]");
  await page.locator('[data-a="orderDel"]').nth(1).click(); await page.waitForSelector(".menu");
  ok("Order sheet: deleting a planned exercise asks this workout / workout and plan", (await page.$$(".menu button")).length === 2);
  await page.click('.menu button:has-text("this workout only")'); await page.waitForSelector('[data-a="confirmOk"]'); await page.click('[data-a="confirmOk"]'); await page.waitForTimeout(300);
  ok("…and the exercise is gone from the workout", (await page.$$eval("#strip button[data-a=goto]", b => b.length)) === before - 1);
  // --- yellow accent and one-file backup
  await page.click('.wk-top [data-a="tab"][data-v="today"]').catch(() => {}); await page.click('.tabbar [data-a="tab"][data-v="more"]'); await page.waitForSelector(".swatches");
  const sw = await page.$$eval(".swatches [data-a=accent]", b => b.map(x => x.dataset.v));
  ok("Yellow is back in the colour choices", sw.join() === "orange,blue,emerald,bordeaux,violet,yellow,mono");
  await page.click('[data-a="exportJson"]'); await page.waitForTimeout(400);
  const shared = await page.evaluate(() => window.__share);
  ok("Backup shares only the file (no extra title/text)", shared.length === 1 && shared[0].join() === "files");
  ok("No page errors", errors.length === 0);
} catch (e) { ok("exception: " + e.message.split("\n")[0], false); }
await browser.close(); srv.kill();
for (const r of results) console.log(r[0].padEnd(5), r[1]);
process.exit(results.some(r => r[0] === "FAIL") ? 1 : 0);
