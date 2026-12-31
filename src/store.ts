import { applyUnlocks } from "./game/progression";
import { create } from "zustand";
import { defaults, type Config } from "./game/data";
import { Race, names } from "./game/race";

import { request } from "./network";
let data: Record<string, unknown> = {};
let logged = false;
let pending = Promise.resolve(),
  scheduled = 0;
export function read<T>(key: string, fallback: T): T {
  return (data[key] as T) ?? fallback;
}
export function save(key: string, value: unknown) {
  data[key] = value;
  if (!logged) return;
  clearTimeout(scheduled);
  scheduled = window.setTimeout(flush, 250);
}
export function flush() {
  clearTimeout(scheduled);
  if (logged) {
    const profile = structuredClone(data);
    pending = pending
      .then(async () => {
        await request("save", { profile });
        set({ saveError: false });
      })
      .catch(() => set({ saveError: true }));
  }
  return pending;
}
export async function signIn(action: string, name: string, password: string) {
  const result = await request<{
    name: string;
    guest: boolean;
    profile: Record<string, unknown>;
  }>(action, { name, password });
  if (!result.name) return set({ page: "Welcome" });
  logged = true;
  data = result.profile;
  Object.assign(stats, emptyStats(), read("stats", {}));
  Object.assign(career, season(), read("season", {}));
  career.config = { ...defaults, ...career.config };
  const c = {
    ...defaults,
    driver: result.guest ? "" : result.name,
    ...read("config", {}),
  };
  if (action === "register") c.driver ||= result.name;
  applyUnlocks(c, read("xp", 0));
  set({
    account: result.name,
    guest: result.guest,
    driverSetup: !result.guest && !c.suit,
    c,
    teamOrigin: "Welcome",
    returnTo: "Menu",
    page: read("joined", false) ? "Hub" : "Team",
    focus: 0,
    xp: read("xp", 0),
    team: read("team", ""),
    saveError: false,
  });
}
export async function signOut() {
  await flush();
  if (get().saveError) return;
  try {
    await request("logout");
  } catch {
    set({ saveError: true });
    return;
  }
  data = {};
  logged = false;
  set({
    page: "Welcome",
    account: "",
    team: "",
    xp: 0,
    c: { ...defaults },
    focus: 0,
  });
}
// The server decides how much XP a solo race earned.
export async function report(laps: number, done = false) {
  const { account } = get();
  for (let i = 0; i < 3; i++)
    try {
      const { xp } = await request<{ xp: number }>("progress", { laps, done });
      if (get().account === account) set({ xp: Math.max(xp, get().xp) });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 2000));
    }
}
export function pickTeam(car: number, team = "") {
  config({ car, teamName: team });
  save("joined", true);
  set({
    team,
    page:
      get().teamOrigin === "Garage" && get().page === "Team" ? "Garage" : "Hub",
  });

  save("team", team);
  void flush();
}
export {
  level,
  maxLevel,
  garageLevel,
  remainingXP,
  nextReward,
  unlocks,
} from "./game/progression";
export const season = () => ({
  round: 0,
  points: names.map(() => 0),
  team: 0,
  results: [] as number[][],
  config: { ...defaults },
});
export const career = read("season", season());
career.config = { ...defaults, ...career.config };
const emptyStats = () => ({
  races: 0,
  wins: 0,
  podiums: 0,
  laps: 0,
  distance: 0,
  peak: 0,
});
export const stats = emptyStats();
export const useUI = create(() => ({
  page: "Restoring",
  showCar: -1,
  teamDraft: null as Config | null,
  teamOrigin: "Welcome",
  returnTo: "Menu",
  teamCamera: 0,
  account: "",
  guest: true,
  driverSetup: false,
  xp: 0,
  team: "",
  saveError: false,

  mode: 0,
  c: { ...defaults },
  focus: 0,
  dialog: false,
}));
export const set = useUI.setState,
  get = useUI.getState;
export function config(p: Partial<Config>) {
  if (p.paint !== undefined) p = { ...p, special: 0 };
  const c = applyUnlocks({ ...get().c, ...p }, get().xp);
  set({ c });
  save("config", c);
}

export const keyFor = (c: Config) =>
  ([1, 3, 5, 7].includes(c.track) ? "pb2-" : "pb") + c.track + "-" + c.weather;
export function complete(r: Race) {
  const order = r.order.map((v) => names.indexOf(v.name));
  void report(r.c.laps, true);
  stats.races++;
  if (order[0] === 0) stats.wins++;
  if (order.indexOf(0) < 3) stats.podiums++;
  save("stats", stats);
  if (r.mode === 1) {
    order.forEach(
      (id, i) => (career.points[id] += [25, 18, 15, 12, 10, 8, 6, 4, 2, 1][i]),
    );
    career.round++;
    career.results.push(order);
    save("season", career);
  }
  set({ page: "Results" });
}
