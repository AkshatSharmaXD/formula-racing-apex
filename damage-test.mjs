import assert from "node:assert/strict";
import * as T from "three";
import { Driver } from "./src/game/physics.ts";
import { defaults } from "./src/game/data.ts";
import { service } from "./src/game/strategy.ts";
import { Sparks, deform } from "./src/game/damage.ts";
const car = () => new Driver(0, 0, "Test");
const hit = (s) => {
  const v = car();
  v.speed = 40;
  v.hit(s, -1);
  assert(
    Math.abs(v.impactEnergy - 0.5 * v.mass * s * s * (1 - 0.18 ** 2)) < 1e-6,
  );
  return v;
};
const a = hit(6),
  b = hit(12),
  c = hit(27);
assert(a.dents[0] < b.dents[0] && b.damage < c.damage);
assert.equal(b.flat, -1);
assert.equal(c.flat, 0);
const body = new T.Group(),
  root = new T.Group(),
  frontWing = new T.Group();
const wing = new T.Mesh(
  new T.BoxGeometry(2, 0.15, 0.3),
  new T.MeshBasicMaterial(),
);
frontWing.add(wing);
const pos = wing.geometry.attributes.position.array,
  base = pos.slice();
deform({ body, root, frontWing }, c);
assert.notDeepEqual(pos, base);
const sparks = new Sparks();
sparks.draw(c, root, 0.01);
assert(sparks.geometry.drawRange.count > 0);
c.changeTires = false;
c.repair = 1;
service(c);
deform({ body, root, frontWing }, c);
assert.deepEqual(pos, base);
assert.equal(c.flat, 0);
c.changeTires = true;
service(c);
assert.equal(c.flat, -1);
b.repair = 0;
service(b);
assert(b.damage > 0);
const tick = (v, brake, damp = 0) =>
  v.drive(
    1 / 120,
    {
      brake,
      throttle: 1 - brake,
      steer: 0,
      slide: false,
      boost: false,
      nitro: true,
    },
    0,
    defaults,
    false,
    damp,
  );
const dry = car(),
  wet = car();
dry.speed = wet.speed = 65;
tick(dry, 1);
assert(dry.brakePressure > 0 && dry.brakePressure < 0.2);
for (let n = 0; n < 120; n++) {
  if (n) tick(dry, 1);
  tick(wet, 1, 1);
}
assert(dry.speed < wet.speed && dry.discTemp > 100);
for (let n = 0; n < 40; n++) tick(dry, 0);
assert(dry.firing);
dry.wear = 1;
tick(dry, 0);
assert(dry.flat >= 0);
tick(dry, 0);
assert(dry.scrape > 0);
console.log(
  "Impact energy, dents, sparks, tires, repair, heat, wet stopping and brake release passed",
);
import { contacts } from "./src/game/contact.ts";
import { Route } from "./src/game/path.ts";
const road = new Route(0);
for (const lateral of [false, true]) {
  const a = car(),
    b = car();
  a.d = -10;
  b.d = lateral ? -10 : -5;
  a.speed = 40;
  b.speed = lateral ? 40 : 21;
  a.x = 0;
  b.x = lateral ? 2 : 0;
  a.side = lateral ? 9 : 0;
  contacts([a, b], road);
  assert(a.damage > 0 && b.damage > 0);
  assert(lateral ? b.x - a.x >= 2.09 : b.d - a.d >= 5.14);
  assert(lateral ? a.side < b.side : a.speed < b.speed);
}
console.log("Side and rear collisions passed");
import { wearRate } from "./src/game/strategy.ts";
for (const [compound, minLaps] of [
  [0, 7],
  [1, 11],
  [2, 17],
]) {
  const v = car();
  v.compound = compound;
  const distance = road.length * minLaps;
  let traveled = 0;
  for (let step = 0; traveled < distance && step < 500000; step++) {
    v.speed = 50;
    tick(v, 0);
    traveled += 50 / 120;
  }
  assert(Math.abs(v.wear - traveled * wearRate(compound, false)) < 1e-5);
  assert(v.flat < 0 && v.wear < 1);
  console.log(
    "Clean dry stint",
    compound,
    minLaps,
    "laps",
    Math.round(v.wear * 100) + "% used",
  );
}
assert.equal(hit(22).flat, -1);
assert(hit(12).damage < 0.15);

// Burst tires can be changed beside the track, at a higher cost than in the pits.
{
  const { Race } = await import("./src/game/race.ts");
  const idle = { throttle: 0, brake: 0, steer: 0, slide: false, boost: false };
  const r = new Race(defaults, 3),
    p = r.p;
  const run = (seconds, input) => {
    for (let i = 0; i < seconds * 120; i++)
      r.step(1 / 120, { ...idle, ...input });
  };
  run(4, { throttle: 1 });
  run(0.1, { repair: true });
  assert.equal(p.repairing, 0); // Healthy tires need no change.
  p.wear = 0.9;
  p.punctures[2] = true;
  const compound = p.compound;
  run(0.1, { repair: true });
  const d = p.d;
  run(14.8, { throttle: 1 });
  assert.equal(p.d, d);
  assert.equal(p.flat, 2);
  run(1, { throttle: 1 });
  assert.equal(p.flat, -1);
  assert.equal(p.compound, compound);
  assert(p.speed > 5 && p.wear < 0.01);
  // Holding the brake stops the car, then reverses it. Throttle drives off again.
  run(3, { brake: 1 });
  assert(p.speed >= -8 && p.speed < -5);
  const back = p.d;
  run(1, { brake: 1 });
  assert(p.d < back - 5);
  run(1, {});
  assert(p.speed > -5 && p.speed <= 0);
  run(2, { throttle: 1 });
  assert(p.speed > 5);
  // A tap on the brake at a standstill does not reverse.
  p.reset();
  run(0.2, { brake: 1 });
  assert.equal(p.speed, 0);
  // Reversing cannot pass the barrier or finish a lap.
  run(60, { brake: 1, steer: 1 });
  assert(Math.abs(p.x) <= 10.9 && p.lap === 0);
  console.log("Roadside tire change and reverse passed");
}
// After the flag every car rolls on, parks on the run-off without touching
// another parked car, and switches its engine off. Results do not change.
for (const speed of [3, 45, 88]) {
  const { Race } = await import("./src/game/race.ts");
  const r = new Race({ ...defaults, laps: 1, track: 7 }, 0);
  const idle = { throttle: 0, brake: 0, steer: 0, slide: false, boost: false };
  const L = r.route.length;
  r.time = 1;
  r.field.forEach((v, i) => {
    Object.assign(v, { d: L - 1 - i * 8, x: i % 2 ? 6 : -6, speed, split: 2 });
  });
  let last = 0;
  const finish = new Map();
  for (
    let i = 0;
    i < 40 * 120 && r.field.some((v) => !v.park || v.speed);
    i++
  ) {
    r.step(1 / 120, idle);
    for (const v of r.field)
      if (v.finish && !finish.has(v)) finish.set(v, [v.finish, v.d]);
      else if (v.finish && v.speed) last = r.time;
    if (!finish.has(r.p)) r.p.speed = speed;
  }
  assert.equal(finish.size, 10);
  const parked = [...r.field].sort((a, b) => a.d - b.d);
  parked.forEach((v, i) => {
    assert.equal(finish.get(v)[0], v.finish);
    assert(v.d > finish.get(v)[1] + 170 && v.lap === 1);
    assert(v.speed === 0 && v.rpm === 0);
    assert(v.x > -9.5 && v.x < -7.5, `parked at ${v.x}`);
    if (i) assert(v.d - parked[i - 1].d > 6);
  });
  console.log(
    "Parked after the flag at",
    speed,
    "m/s in",
    last.toFixed(1),
    "s",
  );
}
