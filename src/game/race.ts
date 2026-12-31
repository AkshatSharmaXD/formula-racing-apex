import { contacts } from "./contact.ts";
import {
  beginService,
  tickService,
  burn,
  progress,
  pitBox,
  pitWidth,
} from "./strategy.ts";
import { Driver, roadside, wrap, type Control } from "./physics.ts";
import { Route } from "./path.ts";
import { pilot } from "./ai.ts";
import { cars, type Config } from "./data.ts";
export const names = [
  "You",
  "L. Costa",
  "R. Silva",
  "J. Hart",
  "K. Ito",
  "A. Dubois",
  "V. Rao",
  "M. Weiss",
  "S. Brooks",
  "E. Vogel",
];
export const parkGap = 24;
// Finish time the server reports for a driver who did not finish.
export const dnf = 999999;
export type Sample = [number, number, number, number];
export type ServiceChoice =
  Pick<Driver, "next" | "repair" | "targetFuel" | "changeTires"> | "skip";
export class Race {
  pendingChoice?: ServiceChoice;
  chooseService(choice: ServiceChoice) {
    const p = this.p;
    if (!p.awaitingService) return;
    if (this.online) this.pendingChoice = choice;
    p.awaitingService = false;
    this.planned = false;
    if (choice === "skip") p.pit = 2;
    else {
      p.next = choice.next;
      p.changeTires = choice.changeTires;
      p.repair = choice.repair;
      p.targetFuel = choice.targetFuel;
    }
  }
  route: Route;
  field: Driver[];
  p: Driver;
  mode: number;
  c: Config;
  driverLevel = 1;
  time = -4;
  notice = "";
  until = 0;
  falseStart = false;
  done = false;
  preview = false;
  online?: import("../network").Room;
  ghost: Sample[] = [];
  record: Sample[] = [];
  best = 0;
  lastSector = 0;
  planned = false;
  get relative() {
    const z = wrap(this.p.d, this.route.length);
    return z > this.route.length / 2 ? z - this.route.length : z;
  }
  get toEntry() {
    return wrap(-this.p.d - 175, this.route.length);
  }
  get pitsOpen() {
    return this.mode >= 2 || this.p.lap + 1 < this.c.laps;
  }
  get fork() {
    return (
      this.pitsOpen &&
      this.p.d > 0 &&
      this.relative >= -175 &&
      this.relative < -91
    );
  }
  get wetness() {
    if (this.c.weather !== 4) return this.c.weather === 2 ? 1 : 0;
    const t = Math.max(0, this.time) % 210;
    return progress(t, 45, 90) - progress(t, 140, 200);
  }
  get conditions() {
    if (this.c.weather !== 4)
      return ["Sunny", "Cloudy", "Rain", "Night"][this.c.weather];
    const t = Math.max(0, this.time) % 210;
    return t < 45
      ? "Rain in " + Math.ceil(45 - t) + " s"
      : t < 90
        ? "Rain building"
        : t < 140
          ? "Heavy rain"
          : t < 200
            ? "Drying"
            : "Dry";
  }
  get laneHint() {
    const z = this.relative;
    if (this.p.pit === 2)
      return z < 45 ? "Drive out · keep right" : "Merge left";
    if (this.p.pit === 1) {
      const dx = this.p.x - 17;
      return (
        (Math.abs(dx) > 1.8
          ? dx > 0
            ? "← Left"
            : "Right →"
          : "Brake to stop") +
        " · BOX " +
        Math.max(0, Math.round(-36 - z)) +
        " m"
      );
    }
    return this.fork ? "Pits ↗ Keep right · Slow to 72 km/h" : "";
  }
  get advice() {
    const p = this.p;
    if (p.pit || !this.pitsOpen) return "";
    if (p.flat >= 0) return p.punctureWarning;
    if (
      p.fuel <
      (this.toEntry + this.route.length + 220) * burn(this.c.map, this.c)
    )
      return "Low fuel";
    if (p.wear > 0.62) return "Worn tires";
    if (p.damage > 0.28 || p.motorWear > 0.52) return "Repairs needed";
    if (this.wetness > 0.68 && p.compound !== 3) return "Full wets advised";
    if (this.wetness > 0.23 && this.wetness <= 0.68 && p.compound !== 4)
      return "Inters advised";
    if (this.wetness < 0.14 && p.compound >= 3) return "Slicks advised";
    return "";
  }
  valid = true;
  onBest = (time: number, lap: Sample[]) => {};
  constructor(c: Config, mode: number) {
    this.c = { ...c };
    this.mode = mode;
    this.route = new Route(c.track);
    this.p = new Driver(mode < 2 ? 5 : 0, c.car, "You");
    this.p.fuel = c.fuel;
    this.p.compound = this.p.next = c.tire;
    this.field = [this.p];
    for (let i = 1; mode < 2 && i <= 9; i++) {
      const ai = new Driver(
        i > 5 ? i : i - 1,
        (c.car + i) % cars.length,
        names[i],
      );
      ai.compound = c.weather === 2 ? 3 : i % 3;
      ai.next = c.weather === 2 ? 3 : 1;
      this.field.push(ai);
    }
    if (mode >= 2) {
      this.time = 0;
      this.p.x = 0;
    }
  }
  // Once parked, a multiplayer driver watches a rival who is still moving.
  get watching() {
    if (!this.online || !this.p.finish || this.p.speed) return 0;
    return Math.max(
      0,
      this.field.findIndex(
        (v) => v !== this.p && (!v.finish || (v.finish !== dnf && v.speed > 0)),
      ),
    );
  }
  get order() {
    return [...this.field].sort((a, b) =>
      a.finish && b.finish
        ? a.finish - b.finish
        : a.finish
          ? -1
          : b.finish
            ? 1
            : b.d - a.d,
    );
  }
  alert(t: string) {
    this.notice = t;
    this.until = this.time + 2.7;
  }
  step(dt: number, input: Control) {
    this.time += dt;
    if (this.time < 0) {
      if (input.throttle && this.time < -0.45 && !this.falseStart) {
        this.falseStart = true;
        this.p.penalty += 3;
        this.alert("False start  +3 s");
      }
      return;
    }
    const r = this.route,
      L = r.length,
      c = this.c;
    for (const v of this.field) {
      if (v.finish) {
        v.coast(dt, r.curvature(v.d));
        continue;
      }
      const player = v === this.p;
      if (v.service > 0) {
        tickService(v, dt);
        if (player && !v.service) this.alert("Service complete");
        continue;
      }
      if (player && input.repair && v.flat >= 0 && !v.pit && !v.repairing) {
        // Stop on the verge. Other cars pass through until the car moves again.
        const verge = v.x < 0 ? -6 : 6;
        v.reset();
        v.x = verge;
        v.repairing = roadside;
        v.gear = 1;
        v.rpm = 3200;
        v.load = 0;
      }
      if (v.repairing) {
        v.repairing = Math.max(0, v.repairing - dt);
        if (!v.repairing) {
          v.replaceTires();
          this.alert("New tires fitted");
        }
        continue;
      }
      const d = v.d - v.lap * L;
      const z = d > L / 2 ? d - L : d;
      if (player) {
        // No request or strategy selection moves the car. Cross the fork on the right.
        if (
          this.pitsOpen &&
          !v.pit &&
          v.d > 0 &&
          z >= -91 &&
          z < -87 &&
          v.x > 11
        ) {
          v.pit = 1;
          v.awaitingService = true;
        }
        if (v.awaitingService) continue;
        if (
          v.pit === 1 &&
          Math.abs(z + 36) <= 4 &&
          Math.abs(v.x - 17) <= 1.8 &&
          v.speed < 0.6
        ) {
          this.planned = false;
          beginService(v);
          continue;
        }
        if (v.pit === 1 && z > -32) v.pit = 2;
        if (v.pit === 2 && z >= 46 && (v.x < 7 || z >= 140)) v.pit = 0;
      } else {
        const box = pitBox(this.field.indexOf(v));
        if (
          !v.pit &&
          d > L - 158 &&
          d < L - 140 &&
          (v.flat >= 0 ||
            v.wear > 0.51 ||
            v.fuel < 22 ||
            (this.wetness > 0.68 && v.compound !== 3) ||
            (this.wetness < 0.12 && v.compound >= 3)) &&
          v.lap + 1 < c.laps
        ) {
          v.next = this.wetness > 0.65 ? 3 : this.wetness > 0.2 ? 4 : 1;
          v.pit = 1;
          v.pitStartX = v.x;
        }
        if (v.pit === 1 && z >= box) {
          v.x = 17;
          v.d += box - z;
          beginService(v);
          continue;
        }
        if (v.pit === 2 && d > 132 && d < L - 64) v.pit = 0;
      }
      const before = v.d;
      if (player) {
        v.available =
          !v.pit &&
          this.wetness < 0.25 &&
          v.speed > 30 &&
          Math.abs(r.curvature(v.d + 22)) < 0.0028;
        const fork = this.fork;
        const split = z >= -91 && z < 46;
        const left = v.pit && split ? 12 : -10.9;
        const right =
          v.pit || fork ? 10.9 + 11.1 * pitWidth(z) : split ? 9 : 10.9;
        v.drive(
          dt,
          input,
          r.curvature(v.d),
          c,
          !c.auto && !v.pit,
          this.wetness,
          left,
          right,
        );
        if (Math.abs(v.x) > 8 && !v.pit && !(fork && v.x > 0)) {
          v.out += dt;
          if (v.out > 1.1) {
            this.valid = false;
            v.penalty += 2;
            this.alert(
              this.mode < 2 ? "Track limits  +2 s" : "Lap invalidated",
            );
            v.out = -1.7;
          }
        } else v.out = 0;
        if (
          this.mode === 2 &&
          v.d >= 0 &&
          (!this.record.length ||
            this.time - v.start > this.record.at(-1)![0] + 0.05)
        )
          this.record.push([this.time - v.start, d, v.x, v.yaw + v.slip]);
      } else
        pilot(
          v,
          r,
          this.field,
          c.level,
          this.wetness > 0.4,
          dt,
          this.driverLevel,
        );
      if (!player && v.pit) {
        const entering = v.pit === 1;
        const t = entering ? progress(z, -158, -89) : progress(z, 38, 132);
        const delta = entering ? 17 - v.pitStartX : -12.8;
        v.x = (entering ? v.pitStartX : 17) + delta * t * t * (3 - 2 * t);
        v.yaw = Math.atan((delta * 6 * t * (1 - t)) / (entering ? 69 : 94));
        v.steer = v.side = v.spin = 0;
        v.skid = false;
        v.line = v.x;
        if (entering)
          v.speed = Math.min(
            v.speed,
            Math.sqrt(Math.max(4, (pitBox(this.field.indexOf(v)) - z) * 24)),
          );
      }
      if (before < 0 && v.d >= 0) {
        v.start = v.last = this.time;
      }
      if (v.d >= (v.lap + (v.split + 1) / 3) * L) {
        const crossing =
          this.time -
          (dt * (v.d - (v.lap + (v.split + 1) / 3) * L)) /
            Math.max(0.0001, v.d - before);
        v.sectors[v.split++] = crossing - v.last;
        v.last = crossing;
        if (player) this.lastSector = v.split;
        if (v.split === 3) {
          const t = crossing - v.start;
          v.start = crossing;
          v.lap++;
          v.split = 0;
          if (!player || this.valid) {
            if (!v.best || t < v.best) v.best = t;
            if (player && (!this.best || t < this.best)) {
              this.best = t;
              this.ghost = this.record;
              this.onBest(t, this.record);
              this.alert("Personal best");
            }
          }
          if (player) {
            if (!this.pitsOpen) this.planned = false;
            this.record = [];
            this.valid = true;
          }
          if (this.mode < 2 && v.lap === c.laps) {
            // Later finishers pass the parked cars and stop beyond them.
            const place = this.field.filter((o) => o.finish).length;
            v.finish = crossing + v.penalty;
            v.park = v.d + 180 + parkGap * place;
          }
        }
      }
    }
    contacts(this.field, r);
    this.done = this.field.every((p) => !!p.finish);
  }
}
