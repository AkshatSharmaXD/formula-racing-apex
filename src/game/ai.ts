import { wearRate } from "./strategy.ts";
import { Driver, clamp, wrap } from "./physics.ts";
import { Route } from "./path.ts";
export function pilot(
  p: Driver,
  r: Route,
  field: Driver[],
  level: number,
  rain: boolean,
  dt: number,
  driverLevel = 1,
) {
  const progression = clamp(driverLevel - 1, 0, 149) / 149;
  const skill =
    (1 + progression * 0.23) *
    [0.8, 0.99, 1.09, 1.17][level] *
    (0.98 + 0.036 * Math.sin(p.grid * 13.15));

  const grip =
    (p.flat >= 0 ? 0.46 : 1) *
    skill *
    (rain ? 0.89 : 1) *
    (1.036 - p.wear * 0.19 - (rain ? 1 : p.compound) * 0.025);
  let target = Math.min(98, (89 + p.id * 0.45) * grip);
  for (let i = 0; i <= 168; i += 8) {
    const bend = Math.abs(r.curvature(p.d + i, 7));
    target = Math.min(
      target,
      Math.sqrt(
        (15.2 / Math.max(0.001, bend) +
          Math.max(0, i - 6) * (33 + progression * 6)) *
          grip *
          grip,
      ),
    );
  }
  let line = clamp(
    230 * r.curvature(p.d, 9) - 146 * r.curvature(p.d + 42, 13),
    -4.1,
    4.1,
  );
  // Commit to a passing side until clear of the other car.
  const gapTo = (v: Driver) =>
    wrap(v.d - p.d + r.length / 2, r.length) - r.length / 2;
  const rival = p.passing;
  if (
    rival &&
    (rival.finish ||
      rival.pit ||
      gapTo(rival) < -7 ||
      gapTo(rival) > 39 ||
      p.pit)
  )
    p.passing = undefined;
  let closest = 32;
  let ahead: Driver | undefined;
  for (const other of field) {
    if (other === p || other.finish || other.pit) continue;
    const gap = gapTo(other);
    if (gap > 0 && gap < closest && Math.abs(other.x - p.x) < 2.75) {
      closest = gap;
      ahead = other;
    }
  }
  if (ahead && !p.passing && !p.pit && p.speed > 3) {
    p.passing = ahead;
    const side =
      Math.abs(ahead.x) > 2.1
        ? -Math.sign(ahead.x)
        : Math.sign(p.x - ahead.x) || (p.grid % 2 ? 1 : -1);
    p.passLine = clamp(ahead.x + side * 3.45, -5.4, 5.4);
  }
  if (p.passing) line = p.passLine;
  if (ahead && closest < 8 && Math.abs(ahead.x - p.x) < 2.25)
    target = Math.min(target, ahead.speed * 0.94);
  if (p.pit) line = p.x;
  // Filter the desired lane, then bound lateral acceleration and yaw independently.
  p.line += (line - p.line) * (1 - Math.exp(-dt * 4.2));
  const limit = Math.min(4.6, p.speed * 0.15);
  const desired = clamp((p.line - p.x) * 1.65, -limit, limit);
  p.side += clamp((desired - p.side) * 6, -8, 8) * dt;
  if (!p.pit) p.x = clamp(p.x + p.side * dt, -6.25, 6.25);
  p.braking = target < p.speed - 1;
  p.speed += clamp(
    target - p.speed,
    -dt * 21,
    dt * (10.4 - p.speed * 0.055) * skill,
  );
  if (p.pit) p.speed = Math.min(p.speed, 20);
  const yaw = Math.atan2(p.side, Math.max(18, p.speed));
  p.yaw += clamp((yaw - p.yaw) * 6, -0.29, 0.29) * dt;
  p.steer +=
    (clamp(r.curvature(p.d + 3, 9) * 10 + p.yaw, -0.65, 0.65) - p.steer) *
    (1 - Math.exp(-dt * 5));
  p.d += p.speed * dt;
  p.roll += (p.speed * dt) / 0.36;
  p.wear = Math.min(1, p.wear + p.speed * dt * wearRate(p.compound, rain));
  p.fuel -= p.speed * dt * 0.0036;
  p.impact = Math.max(0, p.impact - dt);
}
