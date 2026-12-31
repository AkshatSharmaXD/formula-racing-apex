import { createServer } from "vite";
import assert from "node:assert/strict";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5196, watch: null, hmr: false },
});
await server.listen();
process.env.APEX_URL = "http://localhost:5196";
const { page, browser, errors } = await import("./browser.mjs");
try {
  const enter = () =>
    page.evaluate(async () => {
      const S = await import("/src/store.ts"),
        E = await import("/src/engine.ts");
      if (!E.race) {
        S.config({ scale: 45, quality: 0, autoFull: false });
        E.open(3);
        E.start();
      }
      const r = E.race;
      Object.assign(r.p, {
        d: r.route.length - 90,
        x: 17,
        pit: 0,
        speed: 15,
        split: 2,
        fuel: 40,
      });
    });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).evaluate((b) => b.click());
  await enter();
  await page.getByText("Pit service", { exact: true }).waitFor();
  await page.locator(".compoundHead button").evaluate((b) => b.click());
  await click("Skip");
  await click("Confirm service");
  assert.deepEqual(
    await page.evaluate(async () => {
      const p = (await import("/src/engine.ts")).race.p;
      return [p.awaitingService, p.changeTires, p.repair, p.service];
    }),
    [false, false, 0, 0],
  );
  await enter();
  await click("Skip service");
  assert.equal(
    await page.evaluate(
      async () => (await import("/src/engine.ts")).race.p.pit,
    ),
    2,
  );
  assert.deepEqual(errors, []);
  console.log("Pit prompt and both actions passed");
} finally {
  await browser.close();
  await server.close();
}
