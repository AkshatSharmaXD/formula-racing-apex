import { Race } from "./src/game/race.ts";
import { defaults } from "./src/game/data.ts";
import { drive } from "./race-input.mjs";
import assert from "node:assert/strict";
const dt = 1 / 120;
for (let track = 0; track < 8; track++) {
  const r = new Race({ ...defaults, track }, 3),
    p = r.p;
  let input,
    max = 0,
    skid = 0;
  for (let n = 0; n < 20000 && !p.lap; n++) {
    if (n % 15 === 0) {
      input = drive(r.route, p, 65);
      input.steer = Math.abs(input.steer) < 0.24 ? 0 : Math.sign(input.steer);
    }
    r.step(dt, input);
    max = Math.max(max, Math.abs(p.x));
    if (p.skid) skid += dt;
  }
  assert.equal(p.lap, 1);
  assert(max < 3);
  assert(skid < 6);
  console.log(track, p.lap, max.toFixed(2), skid.toFixed(1));
}
// Release and reverse the steering after a sustained input at 180 km/h.
for (const direction of [-1, 1]) {
  const p = new Race(defaults, 3).p;
  const tick = (steer) =>
    p.drive(
      dt,
      { throttle: 0, brake: 0, slide: false, boost: false, steer },
      0,
      defaults,
      false,
    );
  p.speed = 50;
  for (let i = 0; i < 36; i++) tick(direction);
  assert(p.steer * direction > 0.85);
  for (let i = 0; i < 6; i++) tick(-direction);
  assert(p.steer * direction < 0);
  for (let i = 0; i < 15; i++) tick(0);
  assert(Math.abs(p.steer) < 0.06);
}
