import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5193, strictPort: true, watch: null, hmr: false },
});
await server.listen();
process.env.APEX_URL = "http://localhost:5193/";
const { browser, page, snap, errors } = await import("./browser.mjs");
try {
  await page.waitForSelector("nav", { timeout: 60000 });
  const click = async (name) =>
    page.evaluate((name) => {
      const btn = [...document.querySelectorAll("button")].find(
        (b) => b.title === name || b.textContent.trim() === name,
      );
      if (!btn) throw Error(name);
      btn.click();
    }, name);
  await click("Statistics");
  await snap("records");
  assert(
    await page
      .locator(".Statistics")
      .evaluate((el) => el.clientWidth === el.parentElement.clientWidth),
  );
  await click("Back");
  await click("Settings");
  await snap("options");
  await click("03Driving");
  await click("Next Gearbox");
  await click("Back");
  await page.evaluate(async () =>
    (await import("/src/store.ts")).useUI.setState((s) => ({
      xp: s.xp + 22350,
    })),
  );
  await click("Back to modes");
  await click("Garage");
  await click("Change team");
  assert.equal(await page.locator(".choices button").count(), 10);
  await click("Haase");
  await click("Select team");
  await click("Livery");
  await page.getByLabel("Driver name").fill("KARAN");
  await page.getByLabel("Race number").fill("50");
  await page.locator("input[type=color]").first().fill("#17ad84");
  await snap("livery");
  await click("3D parts");
  await page
    .getByRole("button", { name: "Bodywork upgrades" })
    .evaluate((b) => b.click());
  await click("Next Diffuser");
  await page
    .getByRole("button", { name: "Nitro upgrades" })
    .evaluate((b) => b.click());
  await click("Next Boost");
  await page
    .getByRole("button", { name: "Engine upgrades" })
    .evaluate((b) => b.click());
  await click("Next Engine");
  await click("Nitro");
  await snap("upgrades");
  await click("Engine");
  await page.waitForTimeout(2700);
  await snap("opened");
  const config = await page.evaluate(
    async () => (await import("/src/store.ts")).get().c,
  );
  assert.equal(config.raceNumber, 50);
  assert.equal(config.car, 9);
  assert.equal(config.driver, "KARAN");
  assert.equal(config.paint, 6);
  assert.equal(config.boostType, 1);
  assert.equal(config.diffuser, 1);
  assert.deepEqual(errors, []);
  console.log("Profile, settings, stats, car ten, paint and upgrades passed");
} finally {
  await browser.close();
  await server.close();
}
