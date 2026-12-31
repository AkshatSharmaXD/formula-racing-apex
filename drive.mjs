import { pitInput } from "./pit-drive.mjs";
import { Race } from "./src/game/race.ts";
import { defaults } from "./src/game/data.ts";
import assert from "node:assert/strict";
for (let track = 0; track < 8; track++) {
  let r = new Race({ ...defaults, track }, 2),
    p = r.p,
    dt = 1 / 120;
  let max = 0,
    count = 0;
  r.onBest = (t, rec) => {
    count++;
    assert(t > 20 && rec.length > 300);
  };
  for (let i = 0; i < 35000 && p.lap < 2; i++) {
    const k = r.route.curvature(p.d + p.speed * 0.15, 5);
    let limit = 74;
    for (let j = 0; j < 170; j += 4)
      limit = Math.min(
        limit,
        Math.sqrt(
          9.8 / Math.max(0.001, Math.abs(r.route.curvature(p.d + j, 6))) +
            Math.max(0, j - 6) * 24,
        ),
      );
    const yaw = k * p.speed;
    const steer = Math.max(
      -1,
      Math.min(
        1,
        (yaw * 0.86 - p.x * 0.093 - p.yaw * 1.6) /
          Math.min(1.42, 18 / Math.max(1, p.speed) + 0.09),
      ),
    );
    r.step(dt, {
      steer,
      throttle: p.speed < limit ? 1 : 0,
      brake: p.speed > limit + 1 ? 1 : 0,
      slide: false,
      boost: false,
    });
    max = Math.max(max, Math.abs(p.x));
  }
  assert(
    count > 0 &&
      p.lap === 2 &&
      max < 6 &&
      r.ghost.length > 300 &&
      p.sectors.length === 3,
  );
  console.log(track, p.lap, max, p.best, count, r.ghost.length);
}
const r = new Race({ ...defaults, track: 3, laps: 20 }, 0);
const p = r.p;
let services = 0;
for (let i = 0; i < 190000 && !r.done; i++) {
  const enter = p.pit || (r.fork && (p.wear > 0.48 || p.fuel < 15));
  const k = r.route.curvature(p.d + p.speed * 0.15, 5);
  services = p.stops;
  r.step(
    1 / 60,
    enter
      ? pitInput(r)
      : {
          throttle: p.speed < 28 ? 1 : 0,
          brake: p.speed > 30 ? 1 : 0,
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
        },
  );
}
console.log(
  "Endurance",
  r.done,
  services,
  r.order.map((p) => [p.name, p.lap, p.finish | 0]),
);
assert(
  r.done &&
    services >= 2 &&
    r.order.every(
      (v, i) => v.lap === 20 && (!i || v.finish >= r.order[i - 1].finish),
    ),
);
