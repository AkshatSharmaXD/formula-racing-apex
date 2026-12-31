import { pitInput } from "./pit-drive.mjs";
import { Race } from "./src/game/race.ts";
import { defaults } from "./src/game/data.ts";
import assert from "node:assert/strict";
const gas = { throttle: 1, brake: 0, steer: 0, slide: false, boost: false };
for (let track = 0; track < 8; track++) {
  const r = new Race(
    { ...defaults, track, level: track % 4, weather: track % 4, laps: 5 },
    0,
  );
  r.step(0.01, gas);
  assert(r.falseStart);
  r.p.finish = 1;
  // A fresh set can now finish five laps. Start one rival on used tires to exercise service on every track.
  r.field[1].wear = 0.55;
  let stops = 0;
  for (let i = 0; i < 60000 && !r.done; i++) {
    r.step(1 / 60, gas);
    if (r.field.some((v) => v.service > 0)) stops++;
  }
  console.log(
    track,
    r.route.length,
    r.time,
    r.order.map((v) => v.lap),
    stops,
  );
  assert(r.done);
  assert(stops > 0);
  assert(
    r.order
      .slice(1)
      .every((v) => v.sectors.length === 3 && v.lap === 5 && v.best > 0),
  );
}
const input = { throttle: 1, brake: 0, steer: 0, slide: false, boost: false };
const drive = (weather, car, manual = false) => {
  const driver = new Race({ ...defaults, car, weather }, 3).p;
  for (let i = 0; i < 840; i++)
    driver.drive(1 / 120, input, 0, { ...defaults, weather }, manual);
  return driver;
};
const dry = drive(0, 0),
  wet = drive(2, 0);
assert(dry.gear > 1 && dry.speed > wet.speed);
assert(drive(0, 0, true).speed < 26);
assert(dry.speed !== drive(0, 1).speed);
const before = dry.speed;
for (let i = 0; i < 60; i++)
  dry.drive(1 / 120, { ...input, throttle: 0, brake: 1 }, 0, defaults, false);
assert(dry.speed < before && dry.fuel < 100 && dry.wear > 0);
for (let i = 0; i < 35; i++)
  dry.drive(1 / 120, { ...input, steer: 1, slide: true }, 0, defaults, false);
assert(dry.spin > 0);
dry.reset();
assert(dry.speed === 0 && dry.x === 0 && dry.spin === 0);
const battle = new Race(defaults, 0);
battle.time = 1;
battle.p.d = -4;
battle.p.x = battle.field[1].x;
battle.p.speed = 25;
battle.step(1 / 120, input);
assert(battle.p.damage > 0);
console.log(
  "Transmission, grip, braking, spin, reset and contact checks passed",
);
const { plan, service } = await import("./src/game/strategy.ts");
const timing = new Race({ ...defaults, fuel: 40 }, 3);
const car = timing.p;
Object.assign(car, {
  damage: 0.7,
  motorWear: 0.66,
  wear: 0.5,
  changeTires: false,
  targetFuel: 65,
  repair: 0,
  next: 2,
});
const splash = plan(car);
assert.equal(splash.liters, 25);
service(car);
assert.equal(car.fuel, 65);
assert.equal(car.damage, 0.7);
assert.equal(car.wear, 0.5);
assert.equal(car.motorWear, 0.66);
car.repair = 1;
car.targetFuel = 30;
service(car);
assert.equal(car.fuel, 65);
assert.equal(car.motorWear, 0.66);
assert.equal(car.damage, 0);
car.repair = 2;
car.changeTires = true;
assert(plan(car).duration > splash.duration);
service(car);
assert.equal(car.compound, 2);
assert.equal(car.motorWear, 0);
assert.equal(car.wear, 0);
const stint = (opts) => {
  const c = { ...defaults, ...opts };
  const v = new Race(c, 3).p;
  for (let i = 0; i < 360; i++) v.drive(1 / 120, input, 0, c, false);
  return v;
};
const eco = stint({ map: 0 }),
  attack = stint({ map: 2 });
assert(
  eco.fuel > attack.fuel &&
    eco.speed < attack.speed &&
    eco.motorWear < attack.motorWear,
);
assert(
  stint({ weather: 2, tire: 3 }).speed > stint({ weather: 2, tire: 0 }).speed,
);
assert(stint({ tire: 0 }).wear > stint({ tire: 2 }).wear);
assert(stint({ fuel: 10 }).speed > stint({ fuel: 100 }).speed);
assert(stint({ wing: 0 }).speed > stint({ wing: 2 }).speed);
for (let track = 0; track < 8; track++) {
  const race = new Race({ ...defaults, track }, 3);
  race.p.d = race.route.length - 168;
  race.p.split = 2;
  race.planned = true;
  race.p.speed = 18;
  for (let i = 0; i < 5000 && (!race.p.stops || race.p.pit); i++)
    race.step(1 / 120, pitInput(race));
  assert.equal(race.p.stops, 1);
  assert.equal(race.p.pit, 0);
  assert(Math.abs(race.p.x) < 7);
}
const { pitBox, pitWidth } = await import("./src/game/strategy.ts");
assert(pitWidth(-175) === 0 && pitWidth(-91) === 1 && pitWidth(140) === 0);
assert.equal(new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(pitBox)).size, 10);
{
  // Every rival stops at its own box and rejoins the track.
  const race = new Race({ ...defaults, laps: 5 }, 0);
  race.time = 1;
  race.p.d = 400;
  const boxes = new Map();
  race.field.slice(1).forEach((v, i) =>
    Object.assign(v, {
      d: race.route.length - 175 - i * 14,
      split: 2,
      speed: 40,
      wear: 0.8,
      x: i % 2 ? 2 : -2,
    }),
  );
  for (let i = 0; i < 60 * 120; i++) {
    race.step(1 / 120, { ...input, throttle: 0 });
    race.field.forEach((v, j) => {
      if (j && v.service) boxes.set(j, Math.round(v.d - race.route.length));
    });
  }
  assert.equal(boxes.size, 9);
  for (const [i, d] of boxes) assert.equal(d, pitBox(i));
  race.field.slice(1).forEach((v) => {
    assert(!v.pit && v.stops === 1 && Math.abs(v.x) < 7 && v.lap === 1);
  });
}
console.log("Customization, repair levels, fuel targets and pit exits passed");
const nitroRun = (nitro, secs) => {
  const c = { ...defaults, nitro };
  const d = new Race(c, 3).p;
  for (let i = 0; i < secs * 120; i++)
    d.drive(1 / 120, { ...input, nitro: true }, 0, c, false);
  return d;
};
const standard = nitroRun(0, 4),
  boosted = nitroRun(1, 4);
assert(
  boosted.speed > standard.speed &&
    boosted.charge < 30 &&
    standard.charge === 100,
);
assert.equal(nitroRun(1, 6).charge, 0);
assert(nitroRun(2, 6).charge > 0);
service(boosted);
assert.equal(boosted.charge, 100);
assert(stint({ motor: 2 }).speed > stint({ motor: 0 }).speed);
console.log("Engine and nitro checks passed");
const { beginService, tickService, phases } =
  await import("./src/game/strategy.ts");
for (const changeTires of [true, false])
  for (const targetFuel of [0, 76])
    for (const repair of [0, 1, 2]) {
      const session = new Race(defaults, 3);
      const v = session.p;
      Object.assign(v, {
        changeTires,
        targetFuel,
        repair,
        damage: 0.4,
        fuel: 38,
        motorWear: 0.55,
        wear: 0.7,
        next: 3,
        compound: 0,
        pit: 1,
      });
      beginService(v);
      const seen = new Set();
      let last = 38;
      for (let j = 0; v.service > 0 && j < 3000; j++) {
        const f = phases(v);
        seen.add(f.stage);
        if (f.stage === "Fuel") {
          assert(v.fuel >= last && v.fuel <= 76);
          last = v.fuel;
        }
        if (f.stage === "Tires")
          assert.equal(v.compound, f.tire < 3.68 ? 0 : 3);
        tickService(v, 1 / 120);
      }
      assert.equal(v.stops, 1);
      assert.equal(v.pit, 2);
      assert.equal(seen.has("Tires"), changeTires);
      assert.equal(seen.has("Fuel"), !!targetFuel);
      assert.equal(seen.has("Bodywork"), !!repair);
      assert.equal(seen.has("Engine"), repair === 2);
      assert.equal(v.fuel, targetFuel || 38);
      assert.equal(v.compound, changeTires ? 3 : 0);
      assert.equal(v.damage, repair ? 0 : 0.4);
      assert.equal(v.motorWear, repair === 2 ? 0 : 0.55);
    }
console.log("All 12 selective service plans passed");

const ignore = new Race({ ...defaults, weather: 4 }, 3);
ignore.p.d = ignore.route.length - 194;
ignore.p.fuel = 3;
ignore.p.split = 2;
ignore.planned = true;
assert(ignore.advice);
for (let j = 0; j < 1100; j++) ignore.step(1 / 120, input);
assert.equal(ignore.p.stops, 0);
assert.equal(ignore.p.pit, 0);
assert(ignore.p.lap === 1);
console.log("Straight through with low fuel and saved plan passed");
const { tireGrip } = await import("./src/game/strategy.ts");
assert(tireGrip(4, 0.5) > tireGrip(3, 0.5));
assert(tireGrip(3, 1) > tireGrip(4, 1));
assert(tireGrip(0, 0) > tireGrip(4, 0));
const testRace = new Race({ ...defaults, weather: 4 }, 0);
testRace.time = 70;
assert(testRace.wetness > 0.5 && testRace.wetness < 0.6);
testRace.time = 110;
assert.equal(testRace.wetness, 1);
testRace.time = 201;
assert.equal(testRace.wetness, 0);
testRace.time = 0;
for (let frame = 0; frame < 2400; frame++) {
  const yaws = testRace.field.map((v) => v.yaw);
  testRace.step(1 / 120, input);
  for (let i = 1; i < testRace.field.length; i++) {
    assert(Math.abs(testRace.field[i].yaw - yaws[i]) <= 0.29 / 120 + 1e-8);
  }
}
console.log("Weather, tire crossover and opponent yaw rate passed");
const { cars, boosts } = await import("./src/game/data.ts");
assert.equal(cars.length, 10);
for (let car = 0; car < 10; car++) {
  const race = new Race({ ...defaults, car }, 0);
  assert.equal(new Set(race.field.map((v) => v.id)).size, 10);
}
const slideTest = (speed, wet = 0) => {
  const c = { ...defaults },
    p = new Race(c, 3).p;
  p.speed = speed;
  for (let i = 0; i < 36; i++)
    p.drive(1 / 120, { ...input, steer: 1 }, 0.012, c, false, wet);
  return Math.abs(p.slip);
};
assert(slideTest(60) > 0.1 && slideTest(18) === 0);
const powers = boosts.map((_, boostType) => {
  const c = { ...defaults, boostType },
    p = new Race(c, 3).p;
  p.speed = 29;
  for (let i = 0; i < 120; i++)
    p.drive(1 / 120, { ...input, nitro: true }, 0, c, false);
  return [p.speed, p.charge];
});
assert(
  powers[2][0] > powers[1][0] &&
    powers[1][0] > powers[0][0] &&
    powers[0][0] > powers[3][0],
);
assert(
  powers[3][1] > powers[0][1] &&
    powers[0][1] > powers[1][1] &&
    powers[1][1] > powers[2][1],
);
console.log("Car roster, corner slip and four boost profiles passed");
const bench = [];
for (let level = 0; level < 4; level++) {
  const r = new Race({ ...defaults, level, laps: 3 }, 0);
  r.p.finish = 1;
  while (!r.done && r.time < 600) r.step(1 / 60, input);
  assert(r.done);
  bench.push(Math.min(...r.field.slice(1).map((v) => v.finish)));
}
console.log("Apex AI leader, 3 laps including grid", bench);
assert(bench.every((t, i) => !i || t < bench[i - 1]));
for (const skip of [true, false]) {
  const r = new Race(defaults, 3),
    p = r.p;
  p.d = r.route.length - 90;
  p.x = 17;
  p.speed = 16;
  p.split = 2;
  p.fuel = 40;
  r.planned = true;
  const before = p.d;
  for (let i = 0; i < 120; i++) r.step(1 / 120, gas);
  assert(p.awaitingService && p.d === before && !p.service);
  r.chooseService(
    skip ? "skip" : { changeTires: false, next: 2, repair: 0, targetFuel: 60 },
  );
  assert(!p.awaitingService && !p.service);
  p.d = r.route.length - 36;
  p.speed = 0;
  r.step(1 / 120, input);
  if (skip) assert(p.pit === 2 && !p.service && !p.job);
  else
    assert(
      p.service > 0 &&
        p.job.liters === 20 &&
        !p.job.tires &&
        !p.job.repair &&
        !p.job.overhaul,
    );
}
console.log("Pit entry choice, fuel-only service and drive-through passed");
for (const [mode, laps, lap] of [
  [0, 1, 0],
  [0, 3, 2],
  [1, 5, 4],
  [2, 1, 2],
  [3, 1, 2],
  [0, 3, 1],
]) {
  const r = new Race({ ...defaults, laps }, mode);
  r.time = 10;
  const p = r.p,
    open = mode >= 2 || lap + 1 < laps;
  p.lap = lap;
  p.split = 2;
  p.punctures[0] = true;
  p.d = (lap + 1) * r.route.length - 140;
  assert.equal(r.fork, open);
  if (!open) {
    assert.equal(r.advice, "");
    assert.equal(r.laneHint, "");
  }
  p.d = (lap + 1) * r.route.length - 90;
  p.x = 17;
  r.step(1 / 120, input);
  assert.equal(p.awaitingService, open);
  if (!open) assert.equal(p.pit, 0);
}
console.log("Final lap pit closure and unlimited sessions passed");
