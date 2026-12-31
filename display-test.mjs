import { preview } from "vite";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const server = await preview({ preview: { port: 5180, strictPort: true } });
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("http://localhost:5180/");
  await (await import("./test-entry.mjs")).enterGuest(page);
  await page.waitForSelector("nav", { timeout: 60000 });
  await page.evaluate(() => document.querySelector("nav button").click());
  await page.waitForSelector(".primary");
  await page.evaluate(() => document.querySelector(".primary").click());
  await page.waitForSelector(".gauge", { timeout: 60000 });
  await page.waitForFunction(() => !!document.fullscreenElement);
  console.log("Automatic fullscreen passed");
  await page.keyboard.press("f");
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.keyboard.press("Escape");
  await page.waitForSelector(".Pause");
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((x) => x.textContent.trim() === "Settings")
      .click(),
  );
  await page.waitForSelector(".Settings");
  assert((await page.locator(".Settings").innerText()).includes("High"));
  for (const [width, height] of [
    [900, 450],
    [1920, 992],
    [800, 600],
    [800, 450],
  ]) {
    await page.setViewportSize({ width, height });
    const area = await page.evaluate(() =>
      ["body>canvas", "#root"].map((sel) => {
        const { width, height, x, y } = document
          .querySelector(sel)
          .getBoundingClientRect();
        return [width, height, x, y];
      }),
    );
    assert.deepEqual(area[0], area[1]);
    assert(Math.abs(area[0][0] / area[0][1] - 16 / 9) < 0.001);
    console.log(width, height, area[0]);
  }
  assert.deepEqual(errors, []);
  console.log("High graphics, fullscreen and 16:9 checks passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
