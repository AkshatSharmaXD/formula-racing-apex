export const cars = [
  {
    name: "Red Bison",
    code: "RB-18",
    color: "#142760",
    trim: "#ff2545",
    number: 7,
    stats: [91, 92, 89, 94, 88],
  },
  {
    name: "Ferrano",
    code: "F1-76",
    color: "#d90b32",
    trim: "#ffe294",
    number: 24,
    stats: [98, 85, 83, 93, 81],
  },
  {
    name: "Saubera",
    code: "SB-44",
    color: "#09bfa3",
    trim: "#092439",
    number: 9,
    stats: [82, 96, 97, 90, 99],
  },
  {
    name: "McLeran",
    code: "MCL-37",
    color: "#ff7900",
    trim: "#20193c",
    number: 55,
    stats: [93, 98, 84, 84, 85],
  },
  {
    name: "Alfa Tauris",
    code: "ATX-05",
    color: "#6428cb",
    trim: "#d6cdff",
    number: 11,
    stats: [86, 89, 94, 99, 95],
  },
  {
    name: "Alpino",
    code: "AP-524",
    color: "#1443e0",
    trim: "#ff71bf",
    number: 16,
    stats: [96, 90, 86, 94, 85],
  },
  {
    name: "Willans",
    code: "FW-47",
    color: "#63cfff",
    trim: "#082057",
    number: 81,
    stats: [86, 96, 96, 88, 94],
  },
  {
    name: "Aston Maren",
    code: "AM-24",
    color: "#006451",
    trim: "#c0ff49",
    number: 33,
    stats: [89, 87, 98, 95, 97],
  },
  {
    name: "Mercedis",
    code: "W-14",
    color: "#adbfce",
    trim: "#00f1d4",
    number: 44,
    stats: [94, 95, 90, 90, 88],
  },
  {
    name: "Haase",
    code: "HF-25",
    color: "#e1edff",
    trim: "#dd1144",
    number: 63,
    stats: [99, 92, 82, 85, 83],
  },
];
// Multiplayer cars differ in looks only. Everyone gets the grid average.
export const equalStats = cars[0].stats.map((_, i) =>
  Math.round(cars.reduce((sum, car) => sum + car.stats[i], 0) / cars.length),
);
export const boosts = [
  { name: "Blue", color: "#128bff", force: 6, seconds: 4 },
  { name: "Purple", color: "#a039ff", force: 7.5, seconds: 3.2 },
  { name: "Red", color: "#fc162c", force: 9, seconds: 2.6 },
  { name: "Orange", color: "#ff780a", force: 4.8, seconds: 5 },
];
export const circuits = [
  "Apex International",
  "Port Azure",
  "Dune Grand Prix",
  "Coastal Speedway",
  "Summit Ridge",
  "Glacier Pass",
  "Maple Valley",
  "Neon Marina",
];
export const modes = ["Quick Race", "Championship", "Time Trial", "Practice"];
export const cameras = [
  "Chase",
  "Cockpit",
  "Front",
  "Broadcast",
  "Trackside",
  "T-cam",
  "High chase",
  "Helicopter",
];
export const tires = ["Soft", "Medium", "Hard", "Wet", "Inter"];
export const weather = ["Sunny", "Cloudy", "Rain", "Night", "Dynamic"];
export const difficulty = ["Rookie", "Amateur", "Professional", "Expert"];
import { colors, contrasts } from "./series.ts";
export const patterns = [
  "Factory",
  "Twin stripes",
  "Chevron",
  "Checker",
  "Split tone",
  "Lightning",
];
export const fins = [
  { name: "Smooth", load: 0, drag: 0 },
  { name: "Shark fin", load: 6.1, drag: 2.3 },
  { name: "Twin fins", load: 12.2, drag: 4.6 },
  { name: "Swept", load: 3.8, drag: 1.1 },
  { name: "Notched", load: 8.4, drag: 2.8 },
  { name: "Delta", load: 10.5, drag: 3.7 },
];
export const diffusers = [
  { name: "Flat", load: 0, drag: 0 },
  { name: "Extended", load: 9, drag: 1.6 },
  { name: "Deep channel", load: 18, drag: 3.2 },
  { name: "Split tunnel", load: 13, drag: 2.2 },
  { name: "Stepped", load: 6, drag: 1 },
  { name: "Double deck", load: 21, drag: 5.1 },
];
export const defaults = {
  special: 0,
  suit: "",
  helmetColor: "",
  visorColor: "",
  trimColor: "",
  gloveColor: "",
  bootColor: "",
  helmetTrim: "",
  hairColor: "",
  build: 0,
  suitStyle: 0,
  hair: 0,
  bias: 0,
  rimTint: 0,
  helmetSkin: 0,
  duct: 0,
  finish: 0,
  visor: 0,
  ride: 0,
  lettering: 0,
  ratio: 0,
  trackVolume: 70,
  environment: 65,
  car: 0,
  paint: 0,
  raceNumber: 0 as number | string,
  pattern: 0,
  driver: "",
  teamName: "",
  primary: "#116adf",
  secondary: "#ffffff",
  boostType: 0,
  diffuser: 0,
  rim: 1,
  tread: 0,
  cover: 0,
  transmission: 0,
  line: 1,
  kit: 0,
  fin: 0,
  motor: 0,
  intake: 0,
  injection: 0,
  ecu: 0,
  cooling: 0,
  exhaust: 0,
  ignition: 0,
  nitro: 1,
  track: 0,
  level: 2,
  laps: 3,
  tire: 1,
  fuel: 100,
  wing: 1,
  map: 1,
  brakes: 1,
  weather: 0,
  auto: true,
  cam: 0,
  volume: 35,
  menuVolume: 25,
  engineLevel: 65,
  mute: false,
  quality: 2,
  autoFull: true,
  scale: 100,
  sensitivity: 100,
  fov: 65,
  // Inputs the player changed, by action. Empty means the default controls.
  keys: {} as Record<string, string[]>,
};
export type Config = typeof defaults;
export const builds = ["Male", "Female"];
export const suitStyles = ["Classic", "Split", "Bands", "Sleeves"];
export const hairStyles = ["Hidden", "Ponytail", "Braids", "Long"];
export const driverStyles = {
  build: builds,
  suitStyle: suitStyles,
  hair: hairStyles,
};
export const driverColors = {
  suit: "Race suit",
  trimColor: "Suit trim",
  gloveColor: "Gloves",
  bootColor: "Boots",
  helmetColor: "Helmet",
  helmetTrim: "Helmet graphic",
  visorColor: "Visor",
  hairColor: "Hair",
};
export type Design = Pick<
  Config,
  keyof typeof driverStyles | keyof typeof driverColors | "helmetSkin" | "visor"
>;

export function livery(id: number, c: Config) {
  const spec = cars[id];
  if (c.special)
    return { paint: colors[c.special], accent: contrasts[c.special] };
  return {
    paint: [
      spec.color,
      "#eeeeef",
      "#161820",
      "#b50c25",
      "#144c36",
      "#e9ab29",
      c.primary,
    ][c.paint],
    accent: c.paint === 6 ? c.secondary : c.paint ? spec.color : spec.trim,
  };
}

// Speeds in m/s at the redline. Standard preserves the original eight ratios.
export const transmissions = [
  {
    name: "Standard",
    speeds: [24, 34, 45, 55, 65, 75, 84, 96],
    launch: 1,
    high: 1,
    note: "Balanced gear spacing",
  },
  {
    name: "Short ratio",
    speeds: [21, 30, 39, 49, 58, 66, 74, 81],
    launch: 1.13,
    high: 0.94,
    note: "Quick exits · lower speed limit",
  },
  {
    name: "Close ratio",
    speeds: [24, 35, 46, 54, 62, 70, 79, 90],
    launch: 1.03,
    high: 0.965,
    note: "Tighter upper gears · technical circuits",
  },
  {
    name: "Long ratio",
    speeds: [27, 38, 49, 60, 71, 82, 94, 107],
    launch: 0.91,
    high: 1.065,
    note: "Slower launch · faster straights",
  },
];
export const bodyKits = [
  { name: "Race", load: 0, drag: 0 },
  { name: "Widebody", load: 7, drag: 1.9 },
  { name: "Aero blades", load: 14, drag: 3.8 },
  { name: "Tunnel floor", load: 10, drag: 2.4 },
  { name: "Sprint", load: -8, drag: -3.6 },
  { name: "High downforce", load: 20, drag: 7.2 },
  { name: "Split pods", load: 12, drag: 3.1 },
];
