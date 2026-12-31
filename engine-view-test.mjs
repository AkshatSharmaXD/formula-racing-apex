import { createServer } from "vite";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5198, strictPort: true, watch: null, hmr: false },
});
await server.listen();
process.env.APEX_URL = "http://localhost:5198/";
const { page, browser, snap, errors } = await import("./browser.mjs");
import assert from "node:assert/strict";
const press = (name) =>
  page.getByRole("button", { name, exact: true }).evaluate((b) => b.click());
try {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(async () => {
    const S = await import("/src/store.ts");
    S.set({ xp: S.get().xp + 150 });
    S.config({
      scale: 100,
      quality: 1,
      motor: 4,
      intake: 2,
      cooling: 2,
      ecu: 2,
      injection: 1,
      ignition: 1,
      exhaust: 2,
    });
  });
  await press("Back to modes");
  await press("Garage");
  await press("3D parts");
  await press("Engine upgrades");
  await page.waitForTimeout(3000);
  await snap("lockedV6");
  assert.equal(await page.locator(".lockedPart").count(), 7);
  await page.locator(".lockedPart").nth(1).focus();
  assert.match(await page.locator(".partEffect").innerText(), /Ram air/i);
  await page.evaluate(async () => {
    const S = await import("/src/store.ts");
    S.set({ xp: S.get().xp + 22200 });
    S.config({
      motor: 4,
      intake: 2,
      cooling: 2,
      ecu: 2,
      injection: 1,
      ignition: 1,
      exhaust: 2,
    });
  });
  await page.waitForTimeout(1500);
  await snap("engineV12");
  assert.equal(await page.locator(".lockedPart").count(), 0);
  assert.match(await page.locator(".engineTotals").innerText(), /22.5%/);
  assert(
    await page
      .locator(".garage")
      .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
  );
  await press("Gearbox upgrades");
  await page.waitForTimeout(1200);
  await snap("gearNew");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
