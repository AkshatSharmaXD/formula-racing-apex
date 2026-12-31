import { Rejected, request, type Room } from "./network";
import { Driver, type Control } from "./game/physics";
import { defaults } from "./game/data";
import { report, level } from "./store";
import { menuSound } from "./music";
import { Studio } from "./game/studio";
import { renderer } from "./game/render";
import { View } from "./game/view";
import { Race, type Sample } from "./game/race";
import { clamp, wrap } from "./game/physics";
import { maps, beginService, tickService } from "./game/strategy";
import { cameras, tires } from "./game/data";
import { sound, unlock, beep } from "./game/audio";
import {
  set,
  get,
  config,
  read,
  save,
  keyFor,
  stats,
  complete,
  career,
  season,
} from "./store";
import { actionsFor, bound, nitroKeys, plain, type Action } from "./bindings";
const studio = new Studio(),
  held = new Set<string>();
export function inspectPart(index: number) {
  studio.focus = index;
  studio.angle = 0;
}
export let race: Race | undefined;
let view: View | undefined,
  acc = 0,
  previous = performance.now(),
  clock = 0,
  slow = 0,
  adaptive = 1;
function resize() {
  studio.lastFrame = "";
  const { c } = get();
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, [0.8, 1.25, 1.75][c.quality]) *
      c.scale *
      0.01 *
      adaptive,
  );
  renderer.setSize(innerWidth, innerHeight, false);
  if (view) {
    const shadow = view.world.sun.shadow;
    const size = [512, 1024, 2048][c.quality];
    if (shadow.mapSize.x !== size) {
      shadow.map?.dispose();
      shadow.map = null;
      shadow.mapSize.set(size, size);
    }
  }
  renderer.shadowMap.enabled = !!view && c.quality !== 0;
}
addEventListener("resize", resize);
resize();
let stopNet: (() => void) | undefined;
let syncTime = 0,
  syncGap = 40;
const pressed = (keys: string[]) => Number(keys.some((k) => held.has(k)));
const active = (action: Action) => pressed(bound(action));
const brakeInput = (pad: Gamepad | null) =>
  Math.max(active("brake"), pad?.buttons[6]?.value || 0);
function controls(sensitivity: number, pad: Gamepad | null): Control {
  const brake = brakeInput(pad);
  const axis = pad?.axes[0] || 0;
  return {
    throttle: Math.max(active("throttle"), pad?.buttons[7]?.value || 0),
    brake,
    steer: clamp(
      (active("right") - active("left") + (Math.abs(axis) > 0.12 ? axis : 0)) *
        sensitivity *
        0.01,
      -1.4,
      1.4,
    ),
    slide: !!active("handbrake") || !!pad?.buttons[0]?.pressed,
    boost: !!active("drs"),
    nitro: !!pressed(nitroKeys(!!race?.c.auto)) || !!pad?.buttons[2]?.pressed,
    repair: !!active("repair") || !!pad?.buttons[1]?.pressed,
  };
}

export function startOnline(room: Room) {
  release();
  const c = get().c,
    me = room.members.find((m) => m.self)!;
  room.members = [me, ...room.members.filter((m) => !m.self)];
  const cfg = {
    ...defaults,
    car: me.car,
    ...me.design,
    raceNumber: me.raceNumber,
    cam: c.cam,
    fov: c.fov,
    driver: me.name,
    track: room.track,
    laps: room.laps,
    weather: room.weather,
    tire: room.weather === 2 ? 3 : 1,
  };
  const r = (race = new Race(cfg, 3));
  r.online = room;
  r.mode = 0;
  r.time = -5;
  r.field = room.members.map((m) =>
    Object.assign(new Driver(m.state.grid, m.car, m.name), m.state),
  );
  r.p = r.field[0];
  view = new View(r);
  set({ page: "Drive" });
  resize();
  let active = true,
    contact = performance.now(),
    retryAt = 0,
    waiting = 0;
  // Overlap requests so a distant server still sends 28 updates per second.
  const timer = window.setInterval(() => {
    if (waiting < 6 && performance.now() >= retryAt) void sync();
  }, 35);

  function stop() {
    active = false;
    clearInterval(timer);
  }
  stopNet = () => {
    stop();
    void request("leave", { room: room.code }).catch(() => {});
  };
  async function sync() {
    waiting++;
    try {
      const next = await request("sync", {
        room: room.code,
        serviceChoice: r.pendingChoice,
        input:
          get().page === "Drive"
            ? controls(get().c.sensitivity, navigator.getGamepads?.()[0])
            : undefined,
      });
      if (!active) return;
      contact = performance.now();
      if (next.time < r.time) return; // Overtaken by a newer response.
      const d = r.p.d,
        lap = r.p.lap;
      view?.snapshot();
      syncGap += (clamp(contact - syncTime, 20, 250) - syncGap) * 0.1;
      syncTime = contact;
      if (next.xp !== get().xp) set({ xp: next.xp });
      r.time = next.time;
      next.members.forEach((m) => {
        const v = r.field.find((v) => v.name === m.name)!;
        // JSON drops a finished job, so clear the previous one.
        Object.assign(v, { job: undefined }, m.state);
      });
      r.online = next;
      if (!r.p.awaitingService) r.pendingChoice = undefined;
      else if (!r.pendingChoice && get().page === "Drive") askService();
      if (next.time < 0 && r.p.penalty && !r.falseStart) {
        r.falseStart = true;
        r.alert("False start  +3 s");
      }
      stats.distance += Math.max(0, r.p.d - d);
      stats.peak = Math.max(stats.peak, r.p.speed * 3.6);
      if (r.p.lap > lap) {
        stats.laps += r.p.lap - lap;
        save("stats", stats);
      }
      if (next.done) {
        stop();
        const pos = r.order.indexOf(r.p);
        if (r.p.finish < 999999) {
          stats.races++;
          if (pos === 0) stats.wins++;
          if (pos < 3) stats.podiums++;
          save("stats", stats);
        }
        set({ page: "Results" });
      }
    } catch (e) {
      if (!active) return;
      r.alert("Reconnecting");
      // The server keeps a silent driver for 30 seconds.
      if (e instanceof Rejected || performance.now() - contact > 30000) {
        home();
        set({ page: "Multiplayer" });
        return;
      }
      retryAt = performance.now() + 850;
    } finally {
      waiting--;
    }
  }
  void sync();
}
function release() {
  stopNet?.();
  stopNet = undefined;
  held.clear();
  view?.destroy();
  race = view = undefined;
  save("stats", stats);
  adaptive = 1;
  resize();
}
let leaving = false,
  escaped = false;
export function fullscreen(toggle = true) {
  if (document.fullscreenElement) {
    if (toggle) {
      leaving = true;
      void document.exitFullscreen().catch(() => {});
    }
  } else if (document.fullscreenEnabled && navigator.userActivation?.isActive) {
    void document.documentElement.requestFullscreen().catch(() => {});
  }
}
document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement) {
    // Chromium then sends Esc to the game, and Ctrl+W cannot close a race.
    const { keyboard } = navigator as Navigator & {
      keyboard?: { lock?: (keys: string[]) => Promise<void> };
    };
    void keyboard?.lock?.(["Escape", "KeyW", "KeyN", "KeyT"])?.catch(() => {});
  } else if (!leaving && get().page === "Drive" && !race?.preview) {
    // Other browsers always leave fullscreen on Esc. Open the menu as well.
    escaped = true;
    pause();
  }
  leaving = false;
});
addEventListener("beforeunload", (e) => {
  if (race && !race.preview && get().page !== "Results") e.preventDefault();
});
export function previewPit() {
  const { c } = get();
  if (c.autoFull) fullscreen(false);
  release();
  const r = (race = new Race(c, 3));
  r.preview = true;
  Object.assign(r.p, {
    d: r.route.length - 36,
    x: 17,
    pit: 1,
    fuel: 38,
    wear: 0.89,
    motorWear: 0.48,
    damage: 0.38,
    next: c.tire,
    compound: c.tire === 0 ? 2 : 0,
  });
  beginService(r.p);
  view = new View(r);
  set({ page: "Drive" });
  previous = performance.now();
  resize();
}
export function endPreview() {
  release();
  set({ page: "Garage" });
}
export function start() {
  if (get().c.autoFull) fullscreen(false);
  const { mode, c } = get();
  release();
  if (mode === 1 && !career.round) {
    career.team = c.car;
    career.config = { ...c };
  }
  const cfg =
    mode === 1
      ? {
          ...c,
          ...career.config,
          track: career.round,
          auto: c.auto,
          cam: c.cam,
          sensitivity: c.sensitivity,
          fov: c.fov,
        }
      : c;
  const r = (race = new Race(cfg, mode)),
    key = keyFor(cfg);
  r.driverLevel = level(get().xp);
  r.best = read(key, 0);
  if (mode === 2) {
    r.ghost = read<Sample[]>(key + "ghost", []);
    r.best = read(key + "time", 0);
  }
  r.onBest = (t, rec) => {
    if (!read(key, 0) || t < read(key, 0)) save(key, t);
    if (mode === 2) {
      // Millimetres are enough for a ghost and keep saves small.
      const round = (n: number) => Math.round(n * 1000) / 1000;
      save(
        key + "ghost",
        rec.map((sample) => sample.map(round)),
      );
      save(key + "time", t);
    }
  };
  void request("solo", { track: cfg.track, laps: cfg.laps, mode }).catch(
    () => {},
  );
  view = new View(r);
  set({ page: "Drive" });
  acc = 0;
  previous = performance.now();
  resize();
}
export function home() {
  const online = race?.online;
  release();
  set({
    page: online ? "Multiplayer" : "Menu",

    dialog: false,
  });
}
export function open(i: number) {
  set({ focus: i, returnTo: "Menu" });
  if (i === 1) set({ mode: 1, page: "Championship" });
  else if (i < 4) set({ mode: i, page: "Setup" });
  else set({ page: ["Statistics", "Settings"][i - 4] });
}
export function newSeason() {
  Object.assign(career, season());
  save("season", career);
  set({ dialog: false, page: "Setup" });
  config({ track: 0 });
}
function askService() {
  held.clear();
  set({ page: "Pit strategy" });
}
export function pause() {
  held.clear();
  set({ page: "Pause" });
  save("stats", stats);
}
export function resume() {
  if (get().page === "Pit strategy" && race?.p.awaitingService)
    race.chooseService("skip");
  if (race) {
    const { auto, sensitivity, fov, cam } = get().c;
    Object.assign(race.c, { auto, sensitivity, fov, cam });
  }
  held.clear();
  previous = performance.now();
  set({ page: "Drive" });
  if (escaped) fullscreen(false);
  escaped = false;
}
export function back() {
  const { page, dialog } = get();
  if (page === "Team")
    return get().teamOrigin === "Welcome" && !get().guest
      ? set({ page: "Hub" })
      : get().teamOrigin === "Welcome"
        ? set({ page: "Welcome" })
        : set({ page: get().teamOrigin });
  if (page === "Menu") return set({ page: "Hub" });
  if (
    (page === "Garage" || (page === "Settings" && !race)) &&
    get().returnTo === "Hub"
  )
    return set({ page: "Hub" });
  if (["Title", "Restoring", "Welcome", "Menu", "Multiplayer"].includes(page))
    return;
  if (race?.preview) return endPreview();
  if (dialog) set({ dialog: false });
  else if (page === "Drive") pause();
  else if (page === "Pause" || page === "Pit strategy") resume();
  else if (page === "Settings" && race) set({ page: "Pause" });
  else home();
}
function key(k: string) {
  const { page, focus } = get();
  if (document.querySelector("dialog[open]")) return;
  if (k === "Escape") return back();
  if (page === "Drive") return actionsFor(k).forEach(act);
  if (actionsFor(k).includes("fullscreen")) return fullscreen();
  if (page === "Menu") {
    if (k === "ArrowUp" || k === "ArrowDown")
      set({
        focus: (k === "ArrowUp" ? [5, 5, 0, 1, 2, 4] : [2, 3, 4, 4, 5, 0])[
          focus
        ],
      });
    if ((k === "ArrowLeft" || k === "ArrowRight") && focus < 4)
      set({ focus: focus ^ 1 });
    if (
      k === "Enter" &&
      !(
        document.activeElement instanceof HTMLButtonElement &&
        !document.activeElement.closest("nav")
      )
    )
      open(focus);
  }
}
function act(k: Action) {
  if (get().page !== "Drive" || !race) return;
  if (document.querySelector("dialog[open]")) return;
  if (k === "fullscreen") return fullscreen();
  if (k === "pause") return back();
  if (race.preview) return;
  const { p, c } = race;
  if (k === "camera") {
    c.cam = (c.cam + 1) % cameras.length;
    config({ cam: c.cam });
    race.alert(cameras[c.cam]);
  }
  if (race.online) return;
  if (k === "repair" && !p.pit && p.flat < 0) {
    p.reset();
    race.valid = false;
    p.penalty += 3;
    race.alert(race.mode < 2 ? "Reset  +3 s" : "Lap invalidated");
  }
  if (k === "pit" && race.pitsOpen && !p.pit) {
    held.clear();
    set({ page: "Pit strategy" });
    return;
  }
  if (k === "map") {
    c.map = (c.map + 1) % maps.length;
    race.alert("Engine · " + maps[c.map]);
  }
  if (k === "plan" && race.pitsOpen && !p.pit) {
    race.planned = !race.planned;
    race.alert(
      race.planned ? "Plan saved · Drive into pits manually" : "Plan cleared",
    );
  }
  if (k === "tire" && race.pitsOpen && !p.pit) {
    p.changeTires = true;
    p.next = (p.next + 1) % tires.length;
    race.alert("Next tire · " + tires[p.next]);
  }
  if (k === "gearbox") {
    c.auto = !c.auto;
    config({ auto: c.auto });
    race.alert(c.auto ? "Automatic" : "Manual");
  }
  if (!c.auto) {
    if (k === "gearUp") p.shift(1, c);
    if (k === "gearDown" && !p.shift(-1, c))
      race.alert("Too fast for gear " + (p.gear - 1));
  }
}
addEventListener("keydown", (e) => {
  unlock();
  if (
    (e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement) &&
    e.code !== "Escape"
  )
    return;
  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(
      e.code,
    ) ||
    (e.code === "Enter" &&
      get().page === "Menu" &&
      (!(e.target instanceof HTMLButtonElement) || e.target.closest("nav"))) ||
    // Ctrl is a driving key by default, so block shortcuts such as Ctrl+S and Ctrl+D.
    (get().page === "Drive" &&
      (e.ctrlKey || actionsFor(plain(e.code)).length > 0))
  )
    e.preventDefault();
  const code = plain(e.code);
  held.add(code);
  if (!e.repeat) key(code);
  modifiers(e, code);
});
// Some systems and input methods swallow a Shift, Ctrl or Alt press. The other key
// events still report its state.
function modifiers(e: KeyboardEvent, own = "") {
  for (const [code, on] of [
    ["Shift", e.shiftKey],
    ["Control", e.ctrlKey],
    ["Alt", e.altKey],
  ] as const) {
    if (code === own) continue;
    if (on && !held.has(code)) {
      held.add(code);
      key(code);
    } else if (!on) held.delete(code);
  }
}
addEventListener("keyup", (e) => {
  // The other Shift, Ctrl or Alt may still be down, so their state decides.
  const code = plain(e.code);
  if (!["Shift", "Control", "Alt"].includes(code)) held.delete(code);
  modifiers(e);
});
// Mouse buttons and the wheel drive too. Buttons on the screen keep their clicks.
const mouse = (e: MouseEvent) =>
  get().page === "Drive" &&
  !(e.target instanceof Element && e.target.closest("button, dialog"));
addEventListener("mousedown", (e) => {
  const code = "Mouse" + e.button;
  if (!mouse(e) || !actionsFor(code).length) return;
  e.preventDefault();
  held.add(code);
  key(code);
});
addEventListener("mouseup", (e) => {
  // The side buttons would leave the page.
  if (held.delete("Mouse" + e.button)) e.preventDefault();
});
addEventListener("contextmenu", (e) => {
  if (get().page === "Drive") e.preventDefault();
});
let wheelAt = 0;
addEventListener(
  "wheel",
  (e) => {
    const code = e.deltaY < 0 ? "WheelUp" : "WheelDown";
    if (!mouse(e) || !e.deltaY || !actionsFor(code).length) return;
    e.preventDefault();
    // One notch or swipe sends many events. Count it once and hold it briefly.
    if (e.timeStamp - wheelAt < 120) return;
    wheelAt = e.timeStamp;
    held.add(code);
    key(code);
    setTimeout(() => held.delete(code), 150);
  },
  { passive: false },
);
addEventListener("blur", () => {
  held.clear();
  if (get().page === "Drive" && !race?.preview) pause();
});
addEventListener("pointerdown", (e) => {
  unlock();
  if ((e.target as Element).closest("button")) beep();
});
let drag = false;
renderer.domElement.onpointerdown = (e) => {
  if (!["Team", "Hub", "Menu"].includes(get().page)) return;
  drag = true;
  renderer.domElement.setPointerCapture(e.pointerId);
};
renderer.domElement.onpointermove = (e) => {
  if (drag) studio.angle += e.movementX * 0.011;
};
renderer.domElement.onpointerup = renderer.domElement.onlostpointercapture =
  () => (drag = false);
let sig = "",
  buttons: boolean[] = [];
function tick(now: number) {
  requestAnimationFrame(tick);
  const dt = clamp((now - previous) / 1000, 0, 0.1);
  previous = now;
  clock += dt;
  const { page, c } = get(),
    r = race;
  if (sig !== [c.quality, c.scale].join()) {
    sig = [c.quality, c.scale].join();
    resize();
  }
  const pad = navigator.getGamepads?.()[0],
    brake = brakeInput(pad);
  menuSound(!r, c.mute ? 0 : c.menuVolume);
  sound(c, page === "Drive" ? r : undefined, !!brake);
  if (!r) {
    if (page === "Statistics") {
      studio.lastFrame = "";
      return;
    }
    if (
      ![
        "Title",
        "Welcome",
        "Hub",
        "Team",
        "Menu",
        "Garage",
        "Multiplayer",
      ].includes(page) &&
      studio.model
    )
      return;
    studio.draw(
      page === "Team" && get().showCar >= 0 ? get().showCar : c.car,
      page === "Team" ? (get().teamDraft?.paint ?? 0) : c.paint,
      clock,
      page === "Garage",
      page === "Team"
        ? (get().teamDraft ?? { ...c, special: 0, pattern: 0, teamName: "" })
        : c,
      dt,
      page === "Team" ? get().teamCamera : 0,
      page === "Team",
    );
    return;
  }
  if (page !== "Drive" || !view) return;
  if (r.preview) {
    if (!document.hidden) {
      r.time += dt;
      tickService(r.p, dt);
    }
    if (!r.p.service) {
      endPreview();
      return;
    }
    view.draw(dt, false);
    return;
  }
  if (pad) {
    for (const [j, k] of [
      [3, "camera"],
      [8, "plan"],
      [1, "repair"],
      [9, "pause"],
      [4, "gearDown"],
      [5, "gearUp"],
    ] as const) {
      const pressed = !!pad.buttons[j]?.pressed;
      if (pressed && !buttons[j]) act(k);
      buttons[j] = pressed;
    }
  }
  const input = controls(c.sensitivity, pad);
  if (r.online) {
    view.draw(
      dt,
      !!brake,
      clamp((performance.now() - syncTime) / syncGap, 0, 1),
    );
    return;
  }
  acc += dt;
  const d = r.p.d,
    lap = r.p.lap;
  while (acc >= 1 / 120 && !r.p.finish) {
    if (acc < 2 / 120) view.snapshot();
    r.step(1 / 120, input);
    acc -= 1 / 120;
    if (r.p.awaitingService) {
      acc = 0;
      askService();
      break;
    }
  }
  stats.laps += r.p.lap - lap;
  if (r.p.lap > lap) {
    void report(r.p.lap);
    save("stats", stats);
  }
  stats.distance += r.p.d - d;
  stats.peak = Math.max(stats.peak, r.p.speed * 3.6);
  if (r.p.finish) {
    while (!r.done) r.step(1 / 30, input);
    complete(r);
    return;
  }
  if (dt > 0.034) slow++;
  else slow = Math.max(0, slow - 1);
  if (slow > 80 && adaptive > 0.7) {
    adaptive *= 0.84;
    slow = 0;
    resize();
  }
  view.draw(dt, !!brake, acc * 120);
}
requestAnimationFrame(tick);
