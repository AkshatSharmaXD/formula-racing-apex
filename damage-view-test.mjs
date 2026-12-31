import { createServer } from "vite";
import assert from "node:assert/strict";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5203, strictPort: true, watch: null, hmr: false },
});
await server.listen();
process.env.APEX_URL = "http://localhost:5203/";
const { page, browser, errors } = await import("./browser.mjs");
try {
  const result = await page.evaluate(async () => {
    const { View } = await import("/src/game/view.ts"),
      { Race } = await import("/src/game/race.ts"),
      { defaults } = await import("/src/game/data.ts"),
      { service } = await import("/src/game/strategy.ts");
    const race = new Race({ ...defaults, quality: 0, autoFull: false }, 3);
    const view = new View(race);
    try {
      const p = race.p,
        model = view.models[0];
      const wheel = model.wheels[0];
      const inspect = () => [
        wheel.getObjectByName("carcass").visible,
        wheel.getObjectByName("mold1").visible,
        model.frontWing.rotation.z,
        view.sparks[0].root.geometry.drawRange.count,
      ];
      p.speed = 40;
      p.hit(27, -1);
      view.draw(0.016, false);
      const damaged = inspect();
      service(p);
      view.draw(0.016, false);
      return [damaged, inspect()];
    } finally {
      view.destroy();
    }
  });
  assert.equal(result[0][0], true);
  assert.equal(result[0][1], false);
  assert(result[0][2] > 0 && result[0][3] > 0);
  assert.deepEqual(result[1].slice(0, 3), [false, true, 0]);
  assert.deepEqual(errors, []);
  console.log(
    "3D carcass, wing bend, impact sparks and service restoration passed",
    result,
  );
} finally {
  await browser.close();
  await server.close();
}
