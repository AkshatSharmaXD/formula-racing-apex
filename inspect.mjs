import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5173, strictPort: true, watch: null, hmr: false },
});
await server.listen();
const { page, browser, snap, errors } = await import("./browser.mjs");
try {
  await page.waitForSelector("nav", { timeout: 60000 });
  await page.evaluate(async () => {
    const s = await import("/src/store.ts");
    s.config({ autoFull: false, scale: 82, quality: 0, weather: 4 });
  });
  await snap("apex-menu");
  await page.evaluate(async () => {
    const e = await import("/src/engine.ts");
    e.open(0);
    e.start();
  });
  await page.waitForSelector(".hud", { timeout: 60000 });
  await snap("grid");
  await page.evaluate(async () => {
    const e = await import("/src/engine.ts");
    const r = e.race;
    r.time = 70;
    Object.assign(r.p, { d: r.route.length - 168, x: 3, split: 2, fuel: 3 });
  });
  await snap("fork");
  await page.keyboard.press("b");
  await page.waitForSelector(".strategy");
  await page.locator(".sets button").nth(4).click();
  assert((await page.locator(".tireData").innerText()).includes("Shallow"));
  await snap("request");
  await page.locator(".repairSet button").first().click();
  await page.locator(".compoundHead button").click();
  await page.keyboard.press("Escape");
  await page.evaluate(async () => {
    const e = await import("/src/engine.ts");
    const r = e.race;
    if (!r.p.changeTires || r.p.next !== 1 || r.p.repair !== 2)
      throw Error("Unsaved changes applied");
    Object.assign(r.p, { d: r.route.length - 64, x: 17, pit: 1 });
  });
  await snap("box");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
