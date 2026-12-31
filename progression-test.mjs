import { defaults } from "./src/game/data.ts";
import { Driver } from "./src/game/physics.ts";
import { pilot } from "./src/game/ai.ts";
import { Route } from "./src/game/path.ts";
import { engineOptions, output } from "./src/game/powertrain.ts";
import { burn } from "./src/game/strategy.ts";
import assert from "node:assert/strict";
const route = new Route(0);
let last = 0;
for (let lvl = 1; lvl <= 150; lvl++) {
  const ai = new Driver(0, 1, "Test");
  for (let i = 0; i < 3600; i++) pilot(ai, route, [ai], 1, false, 1 / 120, lvl);
  assert(ai.d > last);
  last = ai.d;
  console.log("Level", lvl, "distance after 30s", Math.round(last));
}
for (const { key, items, effects } of engineOptions)
  for (const [i] of items.entries()) {
    const cfg = { ...defaults, [key]: i },
      d = new Driver(0, 0, "Test");
    const start = d.d;
    assert.deepEqual(Object.values(output(cfg)), effects[i]);
    for (let n = 0; n < 1200; n++)
      d.drive(
        1 / 120,
        { throttle: 1, brake: 0, steer: 0, slide: false, boost: false },
        0,
        cfg,
        false,
      );
    assert(Number.isFinite(d.speed + d.motorWear + d.fuel));
    assert(
      Math.abs(d.fuel - (100 - (d.d - start) * burn(cfg.map, cfg))) < 1e-5,
    );
  }
console.log("Powertrain settings and fuel checks passed");
import {
  level,
  unlocks,
  applyUnlocks,
  rewards,
} from "./src/game/progression.ts";
assert.equal(new Set(rewards).size, 150);
for (let lv = 1; lv <= 150; lv++) {
  const xp = (lv - 1) * 150;
  assert.equal(level(xp), lv);
  assert(rewards[lv - 1]);
  assert(lv === 5 || Object.values(unlocks).some((arr) => arr.includes(lv)));
  for (const [key, arr] of Object.entries(unlocks))
    arr.forEach((threshold, value) => {
      const setup = applyUnlocks({ ...defaults, [key]: value }, xp);
      assert.equal(setup[key], threshold <= lv ? value : defaults[key]);
    });
}
assert.equal(level(999999), 150);
console.log("All 150 reward thresholds and locks passed");
