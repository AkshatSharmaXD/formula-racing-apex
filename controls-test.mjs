import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { enterGuest } from "./test-entry.mjs";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5196, strictPort: true, watch: null, hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
const slot = (name, i) =>
  page.getByRole("group", { name, exact: true }).locator("button").nth(i);
const inputs = (name) =>
  page
    .getByRole("group", { name, exact: true })
    .locator("button")
    .allInnerTexts();
const show = (value) =>
  page.evaluate(
    async (page) => (await import("/src/store.ts")).set({ page }),
    value,
  );
const drive = (auto) =>
  page.evaluate(async (auto) => {
    const S = await import("/src/store.ts"),
      E = await import("/src/engine.ts");
    S.config({ auto, autoFull: false, quality: 0, scale: 50, mute: true });
    S.set({ mode: 3 });
    E.start();
    E.race.time = 5;
  }, auto);
const put = (state) =>
  page.evaluate(async (state) => {
    const { race } = await import("/src/engine.ts");
    Object.assign(race.p, { speed: 40, x: 0, yaw: 0, d: 20 }, state);
  }, state);
const car = () =>
  page.evaluate(async () => {
    const { race } = await import("/src/engine.ts");
    const { gear, charge, load, brakePressure } = race.p;
    return { gear, charge, load, brakePressure, cam: race.c.cam };
  });
const settings = async () => {
  await show("Settings");
  await page.getByRole("button", { name: "Controls" }).click();
};
try {
  await page.goto("http://localhost:5196/");
  await enterGuest(page);
  await settings();
  // A mouse button, the wheel and keys can all be set.
  await slot("Accelerate", 2).click();
  await page.mouse.click(700, 300, { button: "left" });
  await page.waitForTimeout(120);
  await slot("Brake / reverse", 2).click();
  await page.mouse.click(700, 300, { button: "right" });
  await page.waitForTimeout(120);
  await slot("Gear up (Manual)", 2).click();
  await page.mouse.wheel(0, -100);
  await slot("Gear down (Manual)", 2).click();
  await page.mouse.wheel(0, 100);
  await slot("Nitro", 2).click();
  await page.keyboard.press("Space");
  assert.deepEqual(await inputs("Accelerate"), ["W", "↑", "Left click"]);
  assert.deepEqual(await inputs("Nitro"), ["Shift", "Ctrl", "Space"]);
  assert.deepEqual(await inputs("Brake / reverse"), ["S", "↓", "Right click"]);
  // Space moved, so the handbrake lost it and the player is told.
  assert.deepEqual(await inputs("Handbrake"), ["+", "+", "+"]);
  assert.match(
    await page.locator(".bindNote").innerText(),
    /removed from Handbrake/,
  );
  // Escape cancels, Delete clears and reserved keys are refused.
  await slot("Camera", 0).click();
  await page.keyboard.press("F5");
  await page.keyboard.press("Escape");
  assert.deepEqual(await inputs("Camera"), ["C", "+", "+"]);
  await slot("Camera", 0).click();
  await page.keyboard.press("Delete");
  assert.deepEqual(await inputs("Camera"), ["+", "+", "+"]);
  await slot("Camera", 0).click();
  await page.keyboard.press("j");
  assert.deepEqual(await inputs("Camera"), ["J", "+", "+"]);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.evaluate(async () => {
    await (await import("/src/store.ts")).flush();
  });
  await page.reload();
  await page.locator(".hub").waitFor();
  await settings();
  assert.deepEqual(await inputs("Brake / reverse"), ["S", "↓", "Right click"]);
  console.log("Inputs can be set, moved, cleared and kept after a reload");

  await drive(false);
  await page.waitForSelector(".gauge");
  await page.mouse.move(480, 330);
  await put({ gear: 5 });
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(250);
  assert.equal((await car()).gear, 6);
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(250);
  assert.equal((await car()).gear, 5);
  await page.mouse.down({ button: "left" });
  await page.waitForTimeout(300);
  assert.equal((await car()).load, 1);
  await page.mouse.up({ button: "left" });
  await page.mouse.down({ button: "right" });
  await page.waitForTimeout(300);
  const braking = await car();
  assert(braking.load === 0 && braking.brakePressure > 0.5);
  await page.mouse.up({ button: "right" });
  const { cam } = await car();
  await page.keyboard.press("c");
  assert.equal((await car()).cam, cam);
  await page.keyboard.press("j");
  assert.notEqual((await car()).cam, cam);
  // A screen button keeps its click although the left button accelerates.
  await page.locator(".gauge").waitFor();
  await page.getByRole("button", { name: /Pit strategy/ }).click();
  await page.locator(".strategy").waitFor();
  console.log("Mouse buttons, the wheel and new keys drive the car");

  await drive(true);
  await page.waitForSelector(".gauge");
  await put({ charge: 80, speed: 30 });
  await page.mouse.move(480, 330);
  await page.mouse.down();
  await page.keyboard.down("Space");
  await page.waitForTimeout(500);
  await page.keyboard.up("Space");
  await page.mouse.up();
  assert((await car()).charge < 78);
  await settings();
  await page.getByRole("button", { name: "Reset to defaults" }).click();
  assert.deepEqual(await inputs("Handbrake"), ["Space", "+", "+"]);
  assert.deepEqual(await inputs("Nitro"), ["Shift", "Ctrl", "N"]);
  assert.deepEqual(errors, []);
  console.log("Nitro on a new key and reset to defaults passed");
} finally {
  await browser.close();
  await server.close();
}
