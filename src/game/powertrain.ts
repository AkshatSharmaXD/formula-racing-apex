import type { Config } from "./data.ts";
// Game tuning percentages relative to a factory V6. Columns are torque, consumption and wear.
export const banks = [3, 4, 3, 5, 6];
export const engineOptions = [
  {
    key: "motor",
    title: "Engine",
    items: ["V6 hybrid", "V8 stacks", "Twin turbo", "V10 sprint", "V12 GT"],
    effects: [
      [0, 0, 0],
      [8.5, 12, 30],
      [14, 24, 60],
      [11, 18, 38],
      [16, 35, 75],
    ],
  },
  {
    key: "intake",
    title: "Intake",
    items: ["Factory", "Ram air", "Velocity"],
    effects: [
      [0, 0, 0],
      [1, 1, 0],
      [2, 3, 4],
    ],
  },
  {
    key: "injection",
    title: "Injectors",
    items: ["Factory", "Precision", "High flow"],
    effects: [
      [0, 0, 0],
      [0, -6, 2],
      [3, 6, 5],
    ],
  },
  {
    key: "ecu",
    title: "ECU",
    items: ["Factory", "Endurance", "Qualifying"],
    effects: [
      [0, 0, 0],
      [-3, -7, -10],
      [4, 9, 19],
    ],
  },
  {
    key: "cooling",
    title: "Cooling",
    items: ["Factory", "Twin core", "Race cooler"],
    effects: [
      [0, 0, 0],
      [-1, 0, -15],
      [-2, 1, -28],
    ],
  },
  {
    key: "exhaust",
    title: "Headers",
    items: ["Factory", "Titanium", "Equal length"],
    effects: [
      [0, 0, 0],
      [1.5, 2, 1],
      [2.5, 3, 5],
    ],
  },
  {
    key: "ignition",
    title: "Ignition",
    items: ["Factory", "Iridium", "High energy"],
    effects: [
      [0, 0, 0],
      [0, -2, -4],
      [1.5, 2, 5],
    ],
  },
] as const;
export function output(c: Config) {
  let torque = 0,
    fuel = 0,
    wear = 0;
  for (const part of engineOptions) {
    const effect = part.effects[c[part.key]] ?? part.effects[0];
    torque += effect[0];
    fuel += effect[1];
    wear += effect[2];
  }
  return { torque, fuel, wear };
}
