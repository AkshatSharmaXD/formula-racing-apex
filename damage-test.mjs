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
  c = hit(19);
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
assert.equal(hit(15).flat, -1);
