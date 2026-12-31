import { chromium } from "playwright";
import assert from "node:assert/strict";
import { cars } from "./src/game/data.ts";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
p.on("pageerror", (e) => {
  console.log(e.message);
  errors.push(e.message);
});
try {
  await p.addInitScript(() => {
    const Native = window.Audio;
    window.Audio = class extends Native {
      constructor(...args) {
        super(...args);
        window.menuAudio = this;
      }
    };
  });
  await p.goto(process.env.APEX_URL || "http://localhost:5173");
  const click = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .evaluate((b) => b.click(), undefined, { timeout: 45000 });
  await p
    .getByRole("button", { name: "Play as guest", exact: true })
    .click({ timeout: 60000 });
  await p.waitForSelector(".teams");
  await p.evaluate(async () => {
    (await import("/src/store.ts")).config({
      scale: 75,
      quality: 0,
      autoFull: false,
    });
  });
  if (!process.env.RACE_ONLY)
    for (const title of [
      "Grateful",
      "Fight Back",
      "Flirt",
      "Cold",
      "Grateful",
    ]) {
      await p.waitForFunction(
        (title) => {
          const a = window.menuAudio;
          return (
            a &&
            a.title === "NEFFEX - " + title &&
            !a.paused &&
            a.currentTime > 0 &&
            Number.isFinite(a.duration)
          );
        },
        title,
        { timeout: 45000 },
      );
      const [volume, duration] = await p.evaluate(() => [
        window.menuAudio.volume,
        window.menuAudio.duration,
      ]);
      assert.equal(volume, 0.25);
      console.log(title, volume, duration);
      await p.evaluate(() => {
        const a = window.menuAudio;
        a.currentTime = a.duration - 0.15;
      });
    }
  const snap = async (name) => {
    await p.waitForTimeout(1400);
    await p.screenshot({
      path: "/tmp/aero-" + name + ".jpg",
      quality: 95,
      timeout: 50000,
    });
    console.log(name);
  };
  await click("Aston Maren");
  if (!process.env.RACE_ONLY) {
    await snap("body");
    await click("Front wing");
    for (const i of [7, 8, 3, 0, 1, 2, 4, 5, 6, 9]) {
      await click(cars[i].name);
      if ([0, 1, 8, 9].includes(i)) await snap("wing" + i);
    }
    await click("Engine bay");
    await snap("engine9");
    await click("Aston Maren");
    await snap("engine7");
    await click("Full car");
    await snap("closed");
  }
  assert(
    await p.evaluate(
      () => !window.menuAudio.paused && window.menuAudio.volume === 0.25,
    ),
  );
  await click("Select team");
  await click("Single player");
  await click("Quick Race");
  await click("Start Quick Race");
  await p.waitForSelector(".hud", { timeout: 60000 });
  await snap("race");
  assert(await p.evaluate(() => window.menuAudio.paused));
  console.log("Music paused during race");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
