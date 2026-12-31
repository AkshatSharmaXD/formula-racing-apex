import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { port: 5173, strictPort: true } });
process.env.APEX_DIST = "yes";
const { page, browser, errors } = await import("./browser.mjs");
try {
  await page.waitForSelector("nav", { timeout: 60000 });
  const back = page.getByRole("button", { name: "Back to modes" });
  await back.click();
  const single = page.getByRole("button", { name: "Single player" });
  await single.click();
  await page.keyboard.press("Escape");
  await single.click();
  await page.evaluate(() => document.querySelector("nav button").click());
  await page.waitForSelector(".primary");
  await page.evaluate(() => document.querySelector(".primary").click());
  await page.waitForSelector(".hud .gauge", { timeout: 60000 });
  await page.keyboard.press("Escape");
  await page.waitForSelector(".Pause");
  assert.deepEqual(errors, []);
  console.log("Production smoke test passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
