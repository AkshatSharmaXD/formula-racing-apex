import { Driver } from "./src/game/physics.ts";
import { cars, defaults } from "./src/game/data.ts";
import assert from "node:assert/strict";
const results = cars.map(({ name }, i) => {
  const d = new Driver(0, i, name),
    drive = (accel, brake) =>
      d.drive(
        1 / 120,
        { throttle: accel, brake, steer: 0, slide: false, boost: false },
        0,
        defaults,
        false,
      );
  let sprint = 0;
  for (let t = 0; t < 5400; t++) {
    drive(1, 0);
    if (d.speed < 44.44) sprint++;
  }
  const top = d.speed * 3.6;
  d.speed = 55.56;
  const start = d.d;
  for (let j = 0; j < 600 && d.speed > 0; j++) drive(0, 1);
  const [, , turn, , aero] = cars[i].stats;
  const corner =
    Math.sqrt(
      ((10.8 + (turn - 80) * 0.113) * 0.982) /
        (1 / 80 - (0.982 * 0.002 * aero) / 90),
    ) * 3.6;
  return {
    name,
    top: +top.toFixed(1),
    sprint: +(sprint / 120).toFixed(2),
    stop: +(d.d - start).toFixed(1),
    corner: +corner.toFixed(1),
  };
});
console.table(results);
const winners = ["top", "sprint", "corner", "stop"].map(
  (k) =>
    results
      .slice()
      .sort(
        (a, b) => (a[k] - b[k]) * (k === "top" || k === "corner" ? -1 : 1),
      )[0].name,
);
console.log(winners);
assert.equal(new Set(winners).size, 4);
for (const car of results) {
  const better = results.find(
    (v) =>
      v !== car &&
      v.top >= car.top &&
      v.sprint <= car.sprint &&
      v.stop <= car.stop &&
      v.corner >= car.corner,
  );
  assert(
    !better,
    car.name + " is outperformed in every benchmark by " + better?.name,
  );
}
