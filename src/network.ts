import type { Driver } from "./game/physics";
let token = "";
export type Room = {
  code: string;
  custom: boolean;
  track: number;
  laps: number;
  weather: number;
  running: boolean;
  done: boolean;
  time: number;
  xp: number;
  members: {
    self: boolean;
    name: string;
    team: string;
    raceNumber: number | string;
    pattern: number;
    design: Pick<
      import("./game/data").Config,
      "suit" | "helmetColor" | "visorColor" | "helmetSkin" | "visor"
    >;
    car: number;
    paint: string;
    accent: string;
    ready: boolean;
    left: boolean;
    state: Driver;
  }[];
};
// The server answered and refused. Other errors are connection failures worth retrying.
export class Rejected extends Error {}
export async function request<T = Room>(
  action: string,
  body: object = {},
): Promise<T> {
  const res = await fetch("/api/apex/" + action, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Apex-Client": "game",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json();
  if (!res.ok) throw new (res.status === 400 ? Rejected : Error)(data.error);
  if (["logout", "login", "register", "restore"].includes(action)) token = "";
  if (data.token) token = data.token;
  return data;
}
