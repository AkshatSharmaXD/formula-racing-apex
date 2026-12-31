import { Driver } from "./src/game/physics.ts";
import { cars, defaults, bodyKits, transmissions } from "./src/game/data.ts";
import assert from "node:assert/strict";
const pace = (c) => {
  const d = new Driver(0, c.car, "Test");
  let sprint = 0;
  for (let n = 0; n < 5400; n++) {
    d.drive(
      1 / 120,
      { throttle: 1, brake: 0, steer: 0, slide: false, boost: false },
      0,
      c,
      false,
    );
    assert(Number.isFinite(d.speed) && d.gear >= 1 && d.gear <= 8);
    if (d.speed < 160 / 3.6) sprint++;
  }
  return { sprint: sprint / 120, top: d.speed * 3.6 };
};
cars.forEach(({ name }, car) => {
  const setups = transmissions.map(({ speeds }, transmission) => {
    assert(
      speeds.length === 8 && speeds.every((n, i) => !i || n > speeds[i - 1]),
    );
    return pace({ ...defaults, car, transmission });
  });
  const [base, short, close, long] = setups;
  assert(short.sprint < base.sprint && long.sprint > base.sprint, name);
  assert(short.top < base.top && long.top > base.top, name);
  assert(close.sprint < base.sprint && close.top < base.top, name);
  if (car === 0) console.table(setups);
});
const kits = bodyKits.map((_, kit) => pace({ ...defaults, kit }));
assert(kits[4].top > kits[0].top && kits[5].top < kits[0].top);
console.log("All chassis passed transmission and kit checks");
