import type { Config } from "./data.ts";
import { output } from "./powertrain.ts";
import type { Driver } from "./physics.ts";
export const compounds = [
  {
    color: "#ff404d",
    dry: 1.035,
    rain: 0.66,
    wear: 0.000112,
    note: "Maximum dry grip • short stints",
  },
  {
    color: "#ffcf30",
    dry: 0.982,
    rain: 0.715,
    wear: 0.000073,
    note: "Balanced grip and durability",
  },
  {
    color: "#edf3ff",
    dry: 0.944,
    rain: 0.67,
    wear: 0.000046,
    note: "Long dry stints • lower grip",
  },
  {
    color: "#329cff",
    dry: 0.84,
    rain: 0.91,
    wear: 0.000065,
    note: "Rain specialist • overheats in the dry",
  },
  {
    color: "#39df89",
    dry: 0.885,
    rain: 0.83,
    wear: 0.000082,
    note: "Shallow channels • best on damp asphalt",
  },
];
export function tireGrip(index: number, damp: number) {
  const tire = compounds[index];
  return (
    tire.dry +
    (tire.rain - tire.dry) * damp +
    (index === 4 ? 0.117 * 4 * damp * (1 - damp) : 0)
  );
}
export const wings = ["Low drag", "Balanced", "High grip"];
export const maps = ["Economy", "Standard", "Attack"];
export const repairs = ["Skip", "Bodywork", "Full service"];
export const burn = (map: number, motor: Config | number = 0) =>
  [0.00285, 0.0036, 0.00465][map] *
  (1 +
    (typeof motor === "number"
      ? [0, 12, 24, 18, 35][motor]
      : output(motor).fuel) /
      100);
export const wearRate = (compound: number, rain: boolean) =>
  compounds[compound].wear *
  0.65 *
  (!rain && compound === 3 ? 2.4 : !rain && compound === 4 ? 1.65 : 1);
export const range = (
  fuel: number,
  map: number,
  length: number,
  motor: Config | number = 0,
) => fuel / (burn(map, motor) * length);
export function plan(
  v: Pick<
    Driver,
    | "targetFuel"
    | "fuel"
    | "repair"
    | "damage"
    | "motorWear"
    | "charge"
    | "changeTires"
    | "compound"
  >,
) {
  const liters = Math.max(0, v.targetFuel - v.fuel);
  const repair = v.repair > 0 && v.damage > 0 ? 3.4 + v.damage * 3 : 0;
  const overhaul =
    v.repair === 2 && (v.motorWear > 0 || v.charge < 100)
      ? 2.8 + v.motorWear * 3
      : 0;
  const tires = v.changeTires ? 4.4 : 0;
  const fuel = liters > 0 ? 1.6 + liters / 15 : 0;
  return {
    liters,
    repair,
    overhaul,
    tires,
    fuel,
    initialFuel: v.fuel,
    initialDamage: v.damage,
    initialWear: v.motorWear,
    old: v.compound,
    duration: 0.8 + tires + fuel + repair + overhaul,
  };
}
export type Job = ReturnType<typeof plan>;
export function beginService(v: Driver) {
  v.job = plan(v);
  v.service = v.serviceTime = v.job.duration;
  v.rpm = 0;
  v.gear = 1;
  v.slip = v.speed = v.steer = v.yaw = v.spin = v.side = 0;
  v.skid = v.firing = v.drs = v.braking = false;
  v.scrape = v.brakePressure = v.lock = 0;
}
export function progress(time: number, start: number, end: number) {
  return Math.min(1, Math.max(0, (time - start) / (end - start)));
}
// Pit road width, from 0 at both joins with the track to 1 beside the boxes.
export const pitWidth = (z: number) =>
  progress(z, -175, -125) - progress(z, 65, 140);
// Box position for each car on the grid. The player keeps the marked box.
export const pitBox = (i: number) => (i ? -84 + 12 * (i - 1 + +(i > 4)) : -36);
export function phases(v: Driver) {
  const j = v.job!,
    elapsed = j.duration - v.service;
  const tire = elapsed - 0.4,
    fuel = tire - j.tires,
    repair = fuel - j.fuel,
    engine = repair - j.repair;
  const stage =
    tire < 0
      ? "Arrival"
      : fuel < 0
        ? "Tires"
        : repair < 0
          ? "Fuel"
          : engine < 0
            ? "Bodywork"
            : engine < j.overhaul
              ? "Engine"
              : "Release";
  return { j, elapsed, tire, fuel, repair, engine, stage };
}
export function tickService(v: Driver, dt: number) {
  v.service = Math.max(0, v.service - dt);
  const { j, tire, fuel, repair, engine } = phases(v);
  if (j.tires && tire >= 3.68) {
    v.compound = v.next;
    v.replaceTires();
  }
  if (j.liters)
    v.fuel = j.initialFuel + j.liters * progress(fuel, 0.65, j.fuel - 0.65);
  if (j.repair && repair > 0.32 && v.damage > 0) {
    const next =
      j.initialDamage * (1 - progress(repair, 0.32, j.repair - 0.32));
    for (let i = 0; i < 4; i++) v.dents[i] *= next / v.damage;
    v.damage = next;
  }
  if (j.overhaul)
    v.motorWear =
      j.initialWear * (1 - progress(engine, 0.66, j.overhaul - 0.65));
  if (!v.service) {
    if (j.tires) v.roll = 2.58;
    service(v);
    v.pit = 2;
    v.job = undefined;
    v.rpm = 3200;
  }
}
export function service(v: Driver) {
  if (v.changeTires) {
    v.compound = v.next;
    v.replaceTires();
  }
  if (v.repair > 0) {
    v.damage = 0;
    v.dents.fill(0);
  }
  if (v.repair === 2) {
    v.motorWear = 0;
    v.charge = 100;
  }
  v.fuel = Math.max(v.fuel, v.targetFuel);
  v.stops++;
}
