import { clamp, wrap, type Driver } from "./physics.ts";
import type { Route } from "./path.ts";

// Resolve oriented rectangles in the local track tangent plane, including the wing tips.
export function contacts(field: Driver[], route: Route) {
  if (field.length < 2) return;
  const L = route.length;
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    for (let i = 0; i < field.length; i++)
      for (let j = i + 1; j < field.length; j++) {
        const a = field[i],
          b = field[j];
        if (
          a.finish ||
          b.finish ||
          a.service ||
          b.service ||
          a.repairing ||
          b.repairing ||
          !!a.pit !== !!b.pit
        )
          continue;
        const gap = wrap(a.d - b.d + L / 2, L) - L / 2;
        const dx = a.x - b.x;
        if (Math.abs(gap) > 10 || Math.abs(dx) > 6.2) continue;
        const curve = route.curvature(b.d + gap * 0.5, 3);
        const metric = clamp(1 - (curve * (a.x + b.x)) / 2, 0.6, 1.4);
        const dz = gap * metric;
        const angle = (v: Driver) => v.yaw + v.slip - v.spin * 5.02655;
        const A = angle(a) + curve * gap * 0.5,
          B = angle(b) - curve * gap * 0.5;
        // If a reset placed the cars deep inside each other, backtrack along
        // their relative motion to identify the face that was hit first.
        let entryTime = Infinity,
          entryX = 0,
          entryZ = 0,
          entryDepth = 0;
        let depth = Infinity,
          nx = 0,
          nz = 0;
        for (const axis of [A, B, A + Math.PI / 2, B + Math.PI / 2]) {
          const x = Math.sin(axis),
            z = Math.cos(axis);
          const radius = (t: number) =>
            2.57 * Math.abs(Math.cos(t - axis)) +
            1.045 * Math.abs(Math.sin(t - axis));
          const d = dx * x + dz * z,
            overlap = radius(A) + radius(B) - Math.abs(d);
          if (overlap <= 0) {
            depth = 0;
            break;
          }
          const relative = (a.speed - b.speed) * z + (a.side - b.side) * x;
          if (d * relative < 0 && overlap / Math.abs(relative) < entryTime) {
            entryTime = overlap / Math.abs(relative);
            entryX = x * Math.sign(d);
            entryZ = z * Math.sign(d);
            entryDepth = overlap;
          }
          if (overlap < depth) {
            const sign =
              Math.abs(d) < 1e-6
                ? (a.side - b.side) * x + (a.speed - b.speed) * z > 0
                  ? -1
                  : 1
                : Math.sign(d);
            depth = overlap;
            nx = x * sign;
            nz = z * sign;
          }
        }
        if (!depth) continue;
        if (depth > 1 && entryTime < 0.25) {
          nx = entryX;
          nz = entryZ;
          depth = entryDepth;
        }
        changed = true;
        const ma = a.mass,
          mb = b.mass,
          mu = (ma * mb) / (ma + mb);
        const closing = (b.speed - a.speed) * nz + (b.side - a.side) * nx;
        const lateral = depth + 0.002;
        const left = a.pit ? 11 : -10.9,
          right = a.pit ? 19 : 10.9;
        const x0 = a.x,
          x1 = b.x;
        a.x = clamp(a.x + (nx * lateral * mu) / ma, left, right);
        b.x = clamp(b.x - nx * lateral + (a.x - x0), left, right);
        a.x = clamp(x0 + nx * lateral + (b.x - x1), left, right);
        // Keep the leader's lap timing intact. Contact pushes the trailing car back.
        if (nz < 0) a.d += (nz * lateral) / metric;
        else b.d -= (nz * lateral) / metric;
        if (closing <= 0) continue;
        const impulse = 1.18 * closing * mu;
        const side = Math.sign(Math.abs(dx) > 0.01 ? -dx : -nx) || 1;
        a.hit(closing, side, gap > 0, mu);
        b.hit(closing, -side, gap < 0, mu);
        a.speed = clamp(
          a.speed + (impulse * nz) / ma,
          Math.min(0, a.speed),
          100,
        );
        b.speed = clamp(
          b.speed - (impulse * nz) / mb,
          Math.min(0, b.speed),
          100,
        );
        a.side += (impulse * nx) / ma;
        b.side -= (impulse * nx) / mb;
      }
    if (!changed) break;
  }
}
