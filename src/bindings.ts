import { get } from "./store";
// Each action has up to three inputs. Left and right Shift, Ctrl and Alt count as one key.
export const actions = {
  throttle: { name: "Accelerate", keys: ["KeyW", "ArrowUp"] },
  brake: { name: "Brake / reverse", keys: ["KeyS", "ArrowDown"] },
  left: { name: "Steer left", keys: ["KeyA", "ArrowLeft"] },
  right: { name: "Steer right", keys: ["KeyD", "ArrowRight"] },
  handbrake: { name: "Handbrake", keys: ["Space"] },
  nitro: { name: "Nitro", keys: ["Shift", "Control", "KeyN"] },
  gearUp: { name: "Gear up (Manual)", keys: ["Shift", "KeyX"] },
  gearDown: { name: "Gear down (Manual)", keys: ["Control", "KeyZ"] },
  gearbox: { name: "Manual / automatic", keys: ["KeyM"] },
  drs: { name: "DRS", keys: ["KeyE"] },
  repair: { name: "Reset / change burst tire", keys: ["KeyR"] },
  camera: { name: "Camera", keys: ["KeyC"] },
  pit: { name: "Pit strategy", keys: ["KeyB"] },
  tire: { name: "Next tire", keys: ["KeyT"] },
  plan: { name: "Pit reminder", keys: ["KeyP"] },
  map: { name: "Engine mode", keys: ["KeyG"] },
  fullscreen: { name: "Fullscreen", keys: ["KeyF"] },
  pause: { name: "Pause (Esc always works)", keys: [] },
} satisfies Record<string, { name: string; keys: string[] }>;
export type Action = keyof typeof actions;
export const all = Object.keys(actions) as Action[];
export const slots = 3;
export const plain = (code: string) =>
  code.replace(/^(Shift|Control|Alt)(Left|Right)$/, "$1");
export function bound(action: Action): string[] {
  const own = get().c.keys?.[action];
  return Array.isArray(own)
    ? own.filter((k) => typeof k === "string").slice(0, slots)
    : actions[action].keys;
}
export const actionsFor = (code: string) =>
  all.filter((a) => bound(a).includes(code));
// Nitro may share an input with the gears: nitro uses it in automatic, gears in manual.
const share = (a: Action, b: Action) =>
  a !== b &&
  [a, b].includes("nitro") &&
  [a, b].some((x) => /^gear(Up|Down)$/.test(x));
export function nitroKeys(auto: boolean) {
  const gears = [...bound("gearUp"), ...bound("gearDown")];
  return bound("nitro").filter((k) => auto || !gears.includes(k));
}
// Put an input in a slot, or clear the slot. Returns the new set and who lost the input.
export function assign(action: Action, slot: number, code: string) {
  const keys: Record<string, string[]> = {},
    from: string[] = [];
  for (const a of all) {
    let list = [...bound(a)];
    if (a === action) {
      if (code) list = list.map((k, i) => (k === code && i !== slot ? "" : k));
      list[Math.min(slot, list.length)] = code;
    } else if (code && list.includes(code) && !share(a, action)) {
      list = list.filter((k) => k !== code);
      from.push(actions[a].name);
    }
    keys[a] = list.filter(Boolean);
  }
  return { keys, from };
}
export function keyName(code: string) {
  const names: Record<string, string> = {
    Control: "Ctrl",
    Escape: "Esc",
    ArrowUp: "↑",
    ArrowDown: "↓",
    ArrowLeft: "←",
    ArrowRight: "→",
    Mouse0: "Left click",
    Mouse1: "Middle click",
    Mouse2: "Right click",
    Mouse3: "Mouse 4",
    Mouse4: "Mouse 5",
    WheelUp: "Wheel ↑",
    WheelDown: "Wheel ↓",
    Minus: "-",
    Equal: "=",
    BracketLeft: "[",
    BracketRight: "]",
    Semicolon: ";",
    Quote: "'",
    Backquote: "`",
    Backslash: "\\",
    Comma: ",",
    Period: ".",
    Slash: "/",
  };
  return (
    names[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ")
  );
}
export const hint = (action: Action) => keyName(bound(action)[0] ?? "–");
