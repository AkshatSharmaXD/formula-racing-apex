// Closed-loop test driver. No state changes or pit flags during the approach.
export function pitInput(r) {
  const p = r.p,
    z = r.relative;
  if (p.awaitingService)
    r.chooseService({
      next: p.next,
      changeTires: p.changeTires,
      repair: p.repair,
      targetFuel: p.targetFuel,
    });
  const target = p.pit === 2 && z > 46 ? 3 : 17;
  const speed =
    p.pit === 2 ? 18 : Math.min(18, Math.sqrt(20 * Math.max(0, -36 - z)));
  const heading = Math.atan2(target - p.x, Math.max(7, p.speed * 0.92));
  return {
    steer: Math.max(-1, Math.min(1, (heading - p.yaw) * 1.6)),
    throttle: p.speed < speed - 0.25 ? 1 : 0,
    brake: p.speed > speed + 0.1 || speed === 0 ? 1 : 0,
    boost: false,
    slide: false,
  };
}
