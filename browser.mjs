import { chromium } from "playwright";
export const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
export const page = await browser.newPage({
  viewport: { width: 960, height: 540 },
});
page.on("console", (m) => {
  if (["error", "warning"].includes(m.type()))
    console.log(m.text().slice(0, 500));
});
page.on("pageerror", (e) => console.log(e.message, e.stack));
export const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
  if (m.type() === "log") console.log(m.text());
});
await page.goto(process.env.APEX_URL || "http://localhost:5173/");
import { enterGuest } from "./test-entry.mjs";
await enterGuest(page);
if (!process.env.APEX_DIST)
  await page.evaluate(async () => {
    const S = await import("/src/store.ts");
    S.config({ autoFull: false, scale: 55, quality: 0, level: 1 });
  });
export const snap = async (n) => {
  await page.waitForTimeout(300);
  await page.screenshot({
    path: "/tmp/" + n + ".jpg",
    quality: 92,
    timeout: 25000,
  });
};
export const click = async (s) =>
  page.getByRole("button", { name: s, exact: true }).click({ timeout: 35000 });
