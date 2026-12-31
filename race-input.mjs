export function drive(route, p, limit = 54) {
  const k = route.curvature(p.d + p.speed * 0.15, 5);

  for (let j = 0; j < 170; j += 4)
    limit = Math.min(
      limit,
      Math.sqrt(
        9.8 / Math.max(0.001, Math.abs(route.curvature(p.d + j, 6))) +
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
  return {
    steer,
    throttle: p.speed < limit ? 1 : 0,
    brake: p.speed > limit + 1 ? 1 : 0,
    slide: false,
    boost: false,
  };
}
