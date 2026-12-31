import { defaults, type Config } from "./data.ts";
import { series } from "./series.ts";
export const maxLevel = 150,
  garageLevel = 2,
  teamLevel = 5,
  xpPerLevel = 150;
export const level = (xp: number) =>
  Math.min(maxLevel, 1 + Math.floor(xp / xpPerLevel));
export const remainingXP = (xp: number, target: number) =>
  Math.max(0, (target - 1) * xpPerLevel - xp);
// Each option has its own threshold. Stock components stay usable from day one.
export const unlocks: Partial<Record<keyof Config, number[]>> = {
  rim: [3, 1, 8, 13, 18, 23, 28, 34, 40, 47],
  line: [4, 1, 9, 2, 14, 19, 24, 30, 39],
  tread: [1, 6, 12, 22, 33],
  cover: [1, 7, 16, 25, 35, 45],
  kit: [1, 10, 17, 26, 32, 41, 48],
  fin: [1, 11, 31, 56, 78, 110],
  diffuser: [1, 15, 37, 65, 96, 128],
  transmission: [1, 20, 29, 43],
  motor: [1, 21, 36, 44, 50],
  intake: [1, 12, 27],
  injection: [1, 16, 38],
  ecu: [1, 23, 42],
  cooling: [1, 18, 34],
  exhaust: [1, 25, 46],
  ignition: [1, 14, 40],
  nitro: [2, 1, 49],
  boostType: [1, 15, 28, 46],
};
export const rewards = [
  "Factory team & racing",
  "Garage, livery & pit preview",
  "Graphite mesh rims",
  "Whitewall tires",
  "Custom team",
  "Ribbed tread",
  "Louvred engine cover",
  "Gold turbine rims",
  "Twin white stripes",
  "Widebody kit",
  "Shark fin",
  "Ram air & chevron tread",
  "Team split rims",
  "Iridium ignition & dash ring",
  "Extended diffuser & purple boost",
  "Precision injectors & twin scoop",
  "Aero blades",
  "Twin-core cooling & ice fork rims",
  "Checkered sidewalls",
  "Short ratio gearbox",
  "V8 stacks",
  "Cross cut tread",
  "Endurance ECU & bronze Y rims",
  "Team sidewall arcs",
  "Titanium headers & carbon spine",
  "Tunnel floor kit",
  "Velocity intake",
  "Carbon disc rims & red boost",
  "Close ratio gearbox",
  "Ice blue stripes",
  "Twin fins",
  "Sprint kit",
  "Block tread",
  "Race cooler & helix rims",
  "Venturi cover",
  "Twin turbo engine",
  "Deep channel diffuser",
  "High flow injectors",
  "Twin neon stripes",
  "High energy ignition & rally rims",
  "High downforce kit",
  "Qualifying ECU",
  "Long ratio gearbox",
  "V10 sprint engine",
  "Open mesh cover",
  "Equal length headers & orange boost",
  "Violet lattice rims",
  "Split pods kit",
  "Twin nitro tanks",
  "V12 GT engine",
];
for (const [slot, [key, title, options]] of series.entries()) {
  unlocks[key] = options.map((name, i) => {
    if (!i) return 1;
    const required = 51 + slot + 10 * (i - 1);
    rewards[required - 1] = title + " · " + name;
    return required;
  });
}
for (const [lv, extra] of [
  [56, "Swept fin"],
  [78, "Notched fin"],
  [110, "Delta fin"],
  [65, "Split tunnel diffuser"],
  [96, "Stepped diffuser"],
  [128, "Double deck diffuser"],
] as const)
  rewards[lv - 1] += " + " + extra;
export function nextReward(xp: number) {
  const n = level(xp);
  return n === maxLevel
    ? "All upgrades unlocked"
    : rewards[n] + " · " + remainingXP(xp, n + 1) + " XP to LV " + (n + 1);
}
export function applyUnlocks(c: Config, xp: number) {
  const lv = level(xp);
  for (const [key, limits] of Object.entries(unlocks)) {
    const k = key as keyof Config;
    if ((limits[Number(c[k])] ?? Infinity) > lv)
      Object.assign(c, { [k]: defaults[k] });
  }
  return c;
}
