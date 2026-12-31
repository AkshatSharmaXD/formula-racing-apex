// Alternate around the stock tune, opening both ends of each range gradually.
export const steps = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5];
export const finalDrive = (n: number) => 1 + steps[n] * 0.012;
export const colors = [
  "",
  "#7cefff",
  "#ee5248",
  "#e5b25c",
  "#76ff72",
  "#965cff",
  "#ff75ce",
  "#f0f1f5",
  "#d98254",
  "#1286ff",
  "#242937",
];
export const themes = [
  "Factory",
  "Ice",
  "Ember",
  "Gold",
  "Volt",
  "Iris",
  "Orchid",
  "Pearl",
  "Copper",
  "Cobalt",
  "Graphite",
];
export const contrasts = [
  "",
  "#15375b",
  "#1e1615",
  "#272934",
  "#193f33",
  "#e0dbff",
  "#2b1642",
  "#bd2139",
  "#2e1d12",
  "#f5ef56",
  "#e1ff30",
];
export const finishes = [
  "Factory",
  "Chalk",
  "Silk",
  "Satin",
  "Lacquer",
  "Gloss",
  "Brushed",
  "Alloy",
  "Titanium",
  "Chrome",
  "Mirror",
];
export const series = [
  ["special", "Livery", themes],
  [
    "bias",
    "Front bias",
    steps.map((i) => 54 + i * 0.8).map((v) => v.toFixed(1) + "%"),
  ],
  ["rimTint", "Rim finish", themes],
  ["helmetSkin", "Helmet", themes],
  ["duct", "Brake ducts", steps.map((i) => 50 + 8 * i + "%")],
  ["finish", "Paint finish", finishes],
  ["visor", "Visor", themes],
  ["ride", "Ride height", steps.map((i) => 40 + 2 * i + " mm")],
  ["lettering", "Tire lettering", themes],
  ["ratio", "Final drive", steps.map((_, i) => finalDrive(i).toFixed(3) + "×")],
] as const;
