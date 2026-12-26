const { test: base, expect } = require("@playwright/test");
const path = require("path"), fs = require("fs"), os = require("os");

// Run in a normal browser profile, as a real user does. Playwright's default is a private window,
// and Chrome 153 crashes there when a page reads a remembered folder back (fixed by 159).
const test = base.extend({
  context: async ({ playwright, launchOptions, contextOptions, baseURL, viewport, colorScheme, timezoneId, acceptDownloads }, use) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ct-profile-"));
    const context = await playwright.chromium.launchPersistentContext(dir, { ...launchOptions, ...contextOptions, baseURL, viewport, colorScheme, timezoneId, acceptDownloads });
    await use(context);
    await context.close();
    fs.rmSync(dir, { recursive: true, force: true });
  },
  page: async ({ context }, use) => { await use(await context.newPage()); },
});

// The browser's private file system gives REAL directory and file handles, so the app's own
// read / backup / write code runs unchanged. Only the folder dialog itself is replaced.
async function open(page, { target = "2000", files } = {}) {
  page.on("pageerror", e => { throw e; });
  await page.addInitScript(() => { window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle("Calories", { create: true }); });
  await page.goto("/index.html");
  if (files) await page.evaluate(files);
  await page.getByRole("button", { name: "Choose folder" }).click();
  if (target) { await page.locator("dialog input").fill(target); await page.locator("dialog").getByRole("button", { name: "Save" }).click(); await expect(page.locator("dialog")).toBeHidden(); }
}
const log = async (page, food, kcal, meal) => {
  if (meal) await page.locator("#seg").getByRole("button", { name: meal }).click();
  await page.locator("#food").fill(food); await page.locator("#kcal").fill(String(kcal)); await page.locator("#btnAdd").click();
  await expect(page.locator("#food")).toHaveValue("");
};
const rows = (page, sheet, file = "calories.xlsx") => page.evaluate(async ([sheet, file]) => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle("Calories");
  const wb = XLSX.read(await (await (await d.getFileHandle(file)).getFile()).arrayBuffer());
  return wb.Sheets[sheet] ? XLSX.utils.sheet_to_json(wb.Sheets[sheet]) : null;
}, [sheet, file]);
// Change the file behind the app's back, as Excel would.
const outside = (page, body) => page.evaluate(async body => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle("Calories");
  const h = await d.getFileHandle("calories.xlsx");
  const wb = XLSX.read(await (await h.getFile()).arrayBuffer());
  const out = new Function("wb", "XLSX", body)(wb, XLSX);
  const w = await h.createWritable(); await w.write(out || XLSX.write(wb, { type: "array", bookType: "xlsx" })); await w.close();
}, body);
const raw = page => page.evaluate(async () => { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle("Calories"); return Array.from(new Uint8Array(await (await (await d.getFileHandle("calories.xlsx")).getFile()).arrayBuffer())).join(); });

test("logs meals, totals against the target, and writes them to the Excel file", async ({ page }) => {
  await open(page);
  await log(page, "Khao tom", 350, "Breakfast"); await log(page, "Pad thai", "1,200", "Lunch");
  await expect(page.locator("#eaten")).toHaveText("1,550"); await expect(page.locator("#big")).toHaveText("450");
  expect((await rows(page, "Meals")).map(r => [r.Meal, r.Food, r.Calories])).toEqual([["Breakfast", "Khao tom", 350], ["Lunch", "Pad thai", 1200]]);
  expect(await rows(page, "Settings")).toEqual([{ Setting: "Daily target", Value: 2000 }]);
  expect(await rows(page, "Meals", "calories.backup.xlsx")).toHaveLength(1);
  await log(page, "Cake", 500, "Snacks");
  await expect(page.locator("#big")).toHaveText("50"); await expect(page.locator("#bigLabel")).toHaveText("kcal over");
});
test("reopens the same folder after a reload", async ({ page }) => {
  await open(page); await log(page, "Rice", 200, "Lunch"); await page.reload();
  await expect(page.locator("#eaten")).toHaveText("200");
});
test("a usual food is one click, and Undo removes it", async ({ page }) => {
  await open(page); await log(page, "Som tam", 180, "Lunch");
  await page.locator("#seg").getByRole("button", { name: "Dinner" }).click();
  await page.locator("#usual .add").first().click();
  await expect(page.locator("[data-meal=Dinner]")).toContainText("Som tam"); await expect(page.locator("#eaten")).toHaveText("360");
  await page.getByRole("button", { name: "Undo" }).click(); await expect(page.locator("#eaten")).toHaveText("180");
  expect(await rows(page, "Meals")).toHaveLength(1);
});
test("fast repeated clicks are all saved", async ({ page }) => {
  await open(page); await log(page, "Egg", 80, "Lunch");
  await page.evaluate(() => { for (let i = 0; i < 6; i++) document.querySelector("#usual .add").click(); });
  await expect(page.locator("#eaten")).toHaveText("560"); expect(await rows(page, "Meals")).toHaveLength(7);
});
test("edit, delete and undo a meal", async ({ page }) => {
  await open(page); await log(page, "Rice", 200, "Lunch");
  await page.getByRole("button", { name: "Edit: Rice" }).first().click();
  await page.locator("dialog input").nth(1).fill("250"); await page.locator("dialog select").selectOption("Dinner"); await page.locator("dialog .primary").click();
  await expect(page.locator("[data-meal=Dinner]")).toContainText("250");
  await page.getByRole("button", { name: "Delete: Rice" }).click(); await expect(page.locator("#eaten")).toHaveText("0");
  await page.getByRole("button", { name: "Undo" }).click(); await expect(page.locator("#eaten")).toHaveText("250");
});
test("usual foods: add, pin, rename, remove; fills calories when typed", async ({ page }) => {
  await open(page);
  await page.locator("#btnNewFood").click(); await page.locator("dialog input").nth(0).fill("Iced latte"); await page.locator("dialog input").nth(1).fill("150"); await page.locator("dialog .primary").click();
  await expect(page.locator("#usual")).toContainText("Iced latte"); expect(await rows(page, "Meals")).toEqual([]);
  await page.locator("#food").fill("iced latte"); await expect(page.locator("#kcal")).toHaveValue("150"); await page.locator("#food").fill("");
  await page.getByRole("button", { name: "Stop keeping at top: Iced latte" }).click(); await expect(page.getByRole("button", { name: "Keep at top: Iced latte" })).toBeVisible();
  await page.getByRole("button", { name: "Edit: Iced latte" }).click(); await page.locator("dialog input").nth(0).fill("Hot latte"); await page.locator("dialog .primary").click();
  await expect(page.locator("#usual .q")).toHaveCount(1); await expect(page.locator("#usual")).toContainText("Hot latte");
  await page.getByRole("button", { name: "Edit: Hot latte" }).click(); await page.getByRole("button", { name: "Remove from list" }).click(); await expect(page.locator("#usual .q")).toHaveCount(0);
});
test("same as the day before", async ({ page }) => {
  await open(page); await page.locator("#prev").click(); await log(page, "Toast", 120, "Breakfast"); await log(page, "Egg", 80);
  await page.locator("#today").click(); await page.getByRole("button", { name: "Same as the day before" }).click(); await expect(page.locator("#eaten")).toHaveText("200");
});
test("bad input is refused and nothing is saved", async ({ page }) => {
  await open(page);
  for (const [f, k] of [["", "100"], ["Rice", ""], ["Rice", "abc"], ["Rice", "-5"], ["Rice", "10001"]]) {
    await page.locator("#food").fill(f); await page.locator("#kcal").fill(k); await page.locator("#btnAdd").click(); await expect(page.locator("#logErr")).not.toBeEmpty();
  }
  expect(await rows(page, "Meals")).toEqual([]);
});
test("food names are shown as text, never run as HTML", async ({ page }) => {
  await open(page); await log(page, "<img src=x onerror=window.hacked=1>", 1, "Lunch");
  await expect(page.locator("[data-meal=Lunch] .f")).toHaveText("<img src=x onerror=window.hacked=1>"); expect(await page.evaluate(() => window.hacked)).toBeUndefined();
});
test("weight: one per day, comma decimals, and the charts draw", async ({ page }) => {
  await open(page); await log(page, "Rice", 700, "Lunch");
  const save = async v => { await page.locator("#kg").fill(v); await page.locator("#weightForm button").click(); };
  await save("5"); await expect(page.locator("#weightErr")).not.toBeEmpty();
  await save("60"); await expect.poll(() => rows(page, "Weight")).toHaveLength(1);
  await save("60,5"); await expect.poll(async () => (await rows(page, "Weight"))[0]["Weight (kg)"]).toBe(60.5); expect(await rows(page, "Weight")).toHaveLength(1);
  await page.locator("#prev").click(); await save("61"); await expect(page.locator("#weightChart circle")).toHaveCount(4);
  await expect(page.locator("#weightSum")).toContainText("60.5"); await page.locator("#today").click();
  await expect(page.locator("#weekChart path")).toHaveCount(1); await expect(page.locator("#weekSum")).toContainText("700");
});
test("Thai: switches, is remembered, and has every English text", async ({ page }) => {
  await open(page); await page.locator("#btnLang").click(); await expect(page.locator("#btnAdd")).toHaveText("เพิ่ม");
  await log(page, "ข้าวผัด", "๕๐๐", "มื้อเย็น"); await page.reload(); await expect(page.locator("[data-meal=Dinner]")).toContainText("ข้าวผัด"); await expect(page.locator("#eaten")).toHaveText("500");
  expect((await rows(page, "Meals"))[0]).toMatchObject({ Meal: "Dinner", Food: "ข้าวผัด", Calories: 500 });
  expect(await page.evaluate(() => Object.keys(T.en).filter(k => !T.th[k] || (T.en[k].match(/\{\w\}/g) || []).sort().join() !== (T.th[k].match(/\{\w\}/g) || []).sort().join()))).toEqual([]);
});

/* ---- data safety ---- */
test("hand edits in Excel survive a save: extra column, sheet, formula, dates, unreadable row", async ({ page }) => {
  await open(page); await log(page, "Rice", 200, "Lunch");
  const today = await page.evaluate(() => todayISO()), [y, m, d] = today.split("-");
  await outside(page, `const ws=wb.Sheets.Meals;XLSX.utils.sheet_add_aoa(ws,[["Note"],["tasty"]],{origin:"G1"});
    XLSX.utils.sheet_add_aoa(ws,[["","${d}/${m}/${+y + 543}","lunch","Thai year",100,"","n"],["","someday","Lunch","Mystery",50]],{origin:-1});
    ws.H2={t:"n",v:400,f:"E2*2"};ws["!ref"]="A1:H4";XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([["mine"]]),"Private");`);
  await log(page, "Soup", 90, "Dinner");
  await expect(page.locator("#eaten")).toHaveText("390"); await expect(page.locator("#notice")).toContainText("not counted: 1");
  const r = await rows(page, "Meals"); expect(r).toHaveLength(4); expect(r[0].Note).toBe("tasty"); expect(r[2].Food).toBe("Mystery"); expect(r[3].Food).toBe("Soup");
  expect(await rows(page, "Private")).not.toBeNull();
  expect(await page.evaluate(async () => { const x = await store.read(); return XLSX.read(x.bytes).Sheets.Meals.H2.f; })).toBe("E2*2");
  await page.getByRole("button", { name: "Delete: Thai year" }).click(); await expect(page.locator("#eaten")).toHaveText("290"); expect(await rows(page, "Meals")).toHaveLength(3);
});
test("a stale second tab does not wipe entries made in the first", async ({ page, context }) => {
  await open(page); const two = await context.newPage(); await two.goto("/index.html"); await expect(two.locator("#app")).toBeVisible();
  await log(page, "First", 100, "Lunch"); await two.evaluate(() => addMeals([{ food: "Second", kcal: 50 }], "Lunch"));
  expect((await rows(page, "Meals")).map(r => r.Food)).toEqual(["First", "Second"]);
});
for (const [name, body, msg] of [
  ["a missing sheet", `delete wb.Sheets.Meals;wb.SheetNames=wb.SheetNames.filter(n=>n!=="Meals")`, "“Meals” is missing"],
  ["a missing settings sheet", `delete wb.Sheets.Settings;wb.SheetNames=wb.SheetNames.filter(n=>n!=="Settings")`, "“Settings” is missing"],
  ["a damaged file", `return new Uint8Array([1,2,3,4,5])`, "damaged"],
  ["an empty file", `return new Uint8Array(0)`, "damaged"],
]) test("refuses to save over " + name, async ({ page }) => {
  await open(page); await log(page, "Rice", 200, "Lunch"); await outside(page, body); const before = await raw(page);
  await page.locator("#food").fill("Soup"); await page.locator("#kcal").fill("90"); await page.locator("#btnAdd").click();
  await expect(page.locator("#toast")).toContainText(msg); await expect(page.locator("#food")).toHaveValue("Soup"); expect(await raw(page)).toBe(before);
  await page.reload(); if (!name.includes("settings")) { await expect(page.locator("#gate")).toContainText("could not be opened"); expect(await raw(page)).toBe(before); }
});
test("refuses to recreate a deleted file, and says when Excel has it locked", async ({ page }) => {
  await open(page); await log(page, "Rice", 200, "Lunch");
  await page.evaluate(() => { window._w = store.write; store.write = async () => { throw new DOMException("x", "NoModificationAllowedError"); }; });
  await page.locator("#usual .add").click(); await expect(page.locator("#toast")).toContainText("open in Excel"); await expect(page.locator("#eaten")).toHaveText("200");
  await page.evaluate(async () => { store.write = window._w; await (await (await navigator.storage.getDirectory()).getDirectoryHandle("Calories")).removeEntry("calories.xlsx"); });
  await page.locator("#usual .add").click(); await expect(page.locator("#toast")).toContainText("no longer in the folder");
});
test("reads numbers and dates people really type", async ({ page }) => {
  await page.goto("/index.html");
  expect(await page.evaluate(() => [toNum("1,200"), toNum("62,5"), toNum("350 kcal"), toNum(""), toNum("12abc"), toISO(46382), toISO("26/12/2569"), toISO("2026-02-30"), toISO("5.1.2026")]))
    .toEqual([1200, 62.5, 350, NaN, NaN, "2026-12-26", "2026-12-26", null, "2026-01-05"]);
});
test("browser without folder access: keeps data, downloads, imports", async ({ page }) => {
  await page.addInitScript(() => { delete window.showDirectoryPicker; }); await page.goto("/index.html");
  await page.getByRole("button", { name: "Not now" }).click(); await expect(page.locator("#notice")).toContainText("Download an Excel copy");
  await log(page, "Rice", 200, "Lunch"); await page.reload(); await page.getByRole("button", { name: "Not now" }).click(); await expect(page.locator("#eaten")).toHaveText("200");
  await page.locator("#btnData").click(); const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download a copy" }).click()]);
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ct-")), "calories.xlsx"); await dl.saveAs(f); await page.getByRole("button", { name: "Close" }).click();
  await log(page, "Soup", 90); await expect(page.locator("#eaten")).toHaveText("290");
  await page.locator("#file").setInputFiles(f); await page.getByRole("button", { name: "Replace" }).click(); await expect(page.locator("#eaten")).toHaveText("200");
});

/* ---- one self-contained file ---- */
test("a lone copy of index.html works by double-click and loads nothing else", async ({ page }) => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ct-")), "calorie-tracker.html"); fs.copyFileSync(path.join(__dirname, "..", "index.html"), f);
  const asked = []; page.on("request", r => { if (!/^(data|blob):/.test(r.url())) asked.push(r.url()); });
  await page.goto("file://" + f); await expect(page.getByRole("button", { name: "Choose folder" })).toBeVisible();
  expect(await page.evaluate(() => typeof showDirectoryPicker)).toBe("function"); expect(asked).toHaveLength(1);
});
