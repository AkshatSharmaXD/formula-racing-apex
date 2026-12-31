import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5191, strictPort: true, watch: null, hmr: false },
});
await server.listen();
process.env.APEX_URL = "http://localhost:5191/";
const { page, browser, errors, snap } = await import("./browser.mjs");
try {
  await page.setViewportSize({ width: 960, height: 670 });
  await page.waitForSelector("nav", { timeout: 60000 });
  const ratio = await page.evaluate(
    () =>
      document.querySelector("canvas").getBoundingClientRect().width /
      document.querySelector("canvas").getBoundingClientRect().height,
  );
  assert(Math.abs(ratio - 960 / 670) < 0.001);
  await page.evaluate(async () => {
    const s = await import("/src/store.ts");
    s.set({ xp: s.get().xp + 150 });
    s.config({ autoFull: false, scale: 64 });
    s.set({ page: "Garage" });
  });
  await page.waitForSelector(".demoButton");
  await page.evaluate(() => document.querySelector(".demoButton").click());
  await page.waitForSelector(".serviceHud", { timeout: 30000 });
  assert(
    await page.evaluate(
      () =>
        document.querySelector(".serviceHud").getBoundingClientRect().height ===
        670,
    ),
  );

  await page.evaluate(async () => {
    const E = await import("/src/engine.ts");
    const r = E.race;
    const { beginService, tickService } = await import("/src/game/strategy.ts");
    const p = r.p;
    // Freeze simulation time while checking individual animation poses.
    const native = window.requestAnimationFrame;
    let frozen = performance.now();
    window.requestAnimationFrame = (cb) =>
      native.call(window, () => cb(frozen));
    window.seek = function (t) {
      Object.assign(p, {
        fuel: 38,
        damage: 0.38,
        motorWear: 0.48,
        compound: 0,
        wear: 0.89,
        next: 2,
      });
      beginService(p);
      tickService(p, t);
    };
    window.seek(0);
  });
  for (const [name, t] of [
    ["gun", 0.94],
    ["remove", 2.39],
    ["install", 3.4],
    ["fuel", 6.86],
    ["repair", 12.71],
    ["engine", 17.04],
  ]) {
    await page.evaluate(async (t) => {
      window.seek(t);
      await new Promise((r) => requestAnimationFrame(() => r()));
    }, t);
    await page.screenshot({ path: "/tmp/" + name + ".jpg", quality: 94 });
    console.log(name, await page.locator(".pitTitle").innerText());
  }
  await page.evaluate(() => document.querySelector(".pitExit").click());
  await page.waitForSelector(".garage");
  assert.deepEqual(errors, []);
  console.log("Pit animation checks passed");
} finally {
  await browser.close();
  await server.close();
}
