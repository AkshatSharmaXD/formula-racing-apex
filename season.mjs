import { createServer } from "vite";
import assert from "node:assert/strict";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5173, strictPort: true, watch: null, hmr: false },
});
await server.listen();
const { page, browser, errors } = await import("./browser.mjs");
try {
  await page.waitForSelector("nav", { timeout: 60000 });
  await page.evaluate(async () => {
    const E = await import("/src/engine.ts"),
      S = await import("/src/store.ts"),
      { renderer } = await import("/src/game/render.ts");
    await S.signIn("register", "TestSeason", "test-pass");
    S.pickTeam(2);
    S.set({ page: "Menu" });
    S.config({ quality: 0, autoFull: false, scale: 50, level: 0, car: 2 });
    const wait = () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    E.open(1);
    E.newSeason();
    for (let i = 0; i < 8; i++) {
      E.start();
      const r = E.race;
      if (r.route.id !== i) throw Error("wrong round");
      r.time = 1;
      const { drive } = await import("/race-input.mjs");
      for (let n = 0; n < 36000 && !r.p.finish; n++)
        r.step(1 / 60, drive(r.route, r.p, 45));
      await wait();
      if (S.career.round !== i + 1) throw Error("round failed");
      E.home();
      E.open(1);
    }
    if (S.career.points.reduce((a, b) => a + b) !== 808) throw Error("points");
    E.home();
    E.open(2);
    let last = 0;
    for (let i = 0; i < 4; i++) {
      E.start();
      const r = E.race,
        p = r.p;
      if (i === 0) {
        for (let j = 0; j < 18000 && !p.lap; j++) {
          const k = r.route.curvature(p.d + p.speed * 0.15, 5);
          r.step(1 / 120, {
            throttle: p.speed < 17 ? 1 : 0,
            brake: 0,
            steer: Math.max(
              -1,
              Math.min(
                1,
                (k * p.speed * 0.86 - p.x * 0.093 - p.yaw * 1.6) /
                  Math.min(1.42, 18 / Math.max(1, p.speed) + 0.09),
              ),
            ),
            slide: false,
            boost: false,
          });
        }
      } else {
        p.d = 2;
        r.time = 1;
      }
      if (!r.ghost.length) throw Error("no ghost");
      await wait();
      const sum =
        renderer.info.memory.textures + renderer.info.memory.geometries;
      console.log(
        "Round",
        i,
        "ghost samples",
        r.ghost.length,
        "resources",
        sum,
      );
      if (i >= 2 && sum > last + 2) throw Error("resource growth");
      last = sum;
    }
  });
  await page.evaluate(async () => (await import("/src/store.ts")).flush());
  await page.reload();
  await page.waitForSelector(".entry", { timeout: 60000 });
  await page.evaluate(async () => {
    const s = await import("/src/store.ts");
    await s.signIn("login", "TestSeason", "test-pass");
    s.set({ page: "Menu" });
  });
  await page.waitForSelector("nav", { timeout: 60000 });
  assert.deepEqual(
    await page.evaluate(async () => {
      const s = await import("/src/store.ts");
      return [s.career.round, s.career.results.length, s.get().c.car];
    }),
    [8, 8, 2],
  );
  assert.deepEqual(errors, []);
  console.log("Persistence and resource checks passed");
} finally {
  await browser.close();
  await server.close();
}
