import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1152, height: 648 } });
const errors = [];
page.on("pageerror", (e) => {
  console.log(e.message);
  errors.push(e.message);
});
try {
  await page.goto(process.env.APEX_URL || "http://localhost:5173/");
  const click = async (name) =>
    page
      .getByRole("button", { name, exact: true })
      .evaluate((b) => b.click(), undefined, { timeout: 40000 });
  const snap = async (name) => {
    await page.waitForTimeout(1300);
    await page.screenshot({
      path: "/tmp/team-" + name + ".jpg",
      quality: 92,
      timeout: 40000,
    });
  };
  await click("Play as guest");
  await click("Back");
  await click("Play as guest");
  await page.waitForSelector(".teams");
  await page.evaluate(async () => {
    (await import("/src/store.ts")).config({ quality: 0, scale: 80 });
  });
  for (const name of ["Red Bison", "Ferrano", "Mercedis", "McLeran"]) {
    await click(name);
    await snap(name);
  }
  await click("Driver helmet");
  await snap("helmet");
  await click("Mercedis");
  await snap("helmet2");
  await click("Select team");
  await click("Next team");
  assert.match(await page.locator(".teamStamp").innerText(), /HF-25/);
  await click("Previous team");
  await snap("hub");
  assert.match(await page.locator(".teamStamp").innerText(), /W-14/);
  await click("My team");
  await click("Ferrano");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".teamStamp");
  assert.match(await page.locator(".teamStamp").innerText(), /W-14/);
  await page.evaluate(async () =>
    (await import("/src/store.ts")).useUI.setState((s) => ({
      xp: s.xp + 22350,
    })),
  );
  await click("Garage");
  await click("Change team");
  await click("Back");
  await page.waitForSelector(".garage");
  assert.deepEqual(errors, []);
  console.log("Team navigation and preview checks passed");
} finally {
  await browser.close();
}
