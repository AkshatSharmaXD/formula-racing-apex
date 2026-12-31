import { steps, finalDrive } from "./series.ts";
import { output } from "./powertrain.ts";
import { burn, tireGrip, wearRate } from "./strategy.ts";
import {
  fins,
  diffusers,
  boosts,
  cars,
  transmissions,
  bodyKits,
  type Config,
} from "./data.ts";
export const clamp = (n: number, a: number, b: number) =>
  Math.max(a, Math.min(b, n));
export const wrap = (x: number, n: number) => ((x % n) + n) % n;
export type Control = {
  throttle: number;
  brake: number;
  steer: number;
  slide: boolean;
  boost: boolean;
  nitro?: boolean;
  repair?: boolean;
};
// Seconds to change a burst tire beside the track. A pit stop takes 5.2.
export const roadside = 15;
export class Driver {
  d = 0;
  x = 0;
  speed = 0;
  side = 0;
  yaw = 0;
  slip = 0;
  steer = 0;
  rpm = 3500;
  gear = 1;
  wear = 0;
  repairing = 0;
  held = 0;
  fuel = 100;
  damage = 0;
  dents = [0, 0, 0, 0];
  punctures = [false, false, false, false];
  brakePressure = 0;
  discTemp = 100;
  lock = 0;
  scrape = 0;
  impactEnergy = 0;
  hitCorner = 0;
  get flat() {
    return this.punctures.indexOf(true);
  }
  get mass() {
    return 798 + 0.745 * this.fuel;
  }
  get punctureLabel() {
    return this.flat < 0
      ? ""
      : ["FL", "RL", "FR", "RR"][this.flat] + " puncture";
  }
  get punctureWarning() {
    return this.punctureLabel
      ? this.punctureLabel + " · pit or change it here"
      : "";
  }
  replaceTires() {
    this.punctures.fill(false);
    this.wear = 0;
    this.lock = 0;
  }

  spin = 0;
  penalty = 0;
  lap = 0;
  split = 0;
  start = 0;
  best = 0;
  sectors: number[] = [];
  last = 0;
  finish = 0;
  park = 0;
  pit = 0;
  awaitingService = false;
  service = 0;
  job?: import("./strategy.ts").Job;
  motorWear = 0;
  stops = 0;
  changeTires = true;
  targetFuel = 100;
  repair = 2;
  serviceTime = 0;
  compound = 1;
  next = 1;
  impact = 0;
  skid = false;
  drs = false;
  charge = 100;
  firing = false;
  available = false;
  out = 0;
  roll = 0;
  name: string;
  id: number;
  grid: number;
  line = 0;
  stats: number[];
  passing?: Driver;
  passLine = 0;
  braking = false;
  pitStartX = 0;
  load = 0;
  constructor(grid: number, id: number, name: string) {
    this.name = name;
    this.id = id;
    this.stats = cars[id].stats;
    this.grid = grid;
    this.d = -grid * 7 - 3;
    this.x = grid % 2 ? 2.7 : -2.7;
  }
  // Manual shift. The gearbox refuses a gear that would over-rev the engine.
  shift(by: number, c: Config) {
    const next = clamp(this.gear + by, 1, 8),
      limit = transmissions[c.transmission].speeds[next - 1] * 1.15;
    if (by < 0 && this.speed * finalDrive(c.ratio) > limit) return false;
    this.gear = next;
    return true;
  }
  drive(
    dt: number,
    input: Control,
    k: number,
    c: Config,
    manual: boolean,
    damp = c.weather === 2 ? 1 : 0,
    left = -10.9,
    right = 10.9,
  ) {
    // Keep holding the brake after stopping to reverse.
    const stopped = this.speed < 0.3 && input.brake > 0.5 && !input.throttle;
    this.held = stopped && !this.pit ? this.held + dt : 0;
    if (this.speed < 0 || this.held > 0.35)
      return this.reverse(dt, input, k, left, right);
    const { throttle, slide, boost } = input;
    // A hydraulic pressure response smooths digital inputs and permits trail braking.
    const target = clamp(input.brake, 0, 1);
    this.brakePressure +=
      (target - this.brakePressure) *
      (1 - Math.exp(-dt / (target > this.brakePressure ? 0.065 : 0.042)));
    const brake = this.brakePressure;
    this.braking = brake > 0.06;
    const flat = this.flat,
      bias = steps[c.bias],
      duct = steps[c.duct],
      height = steps[c.ride];
    const flatSide = flat < 0 ? 0 : flat < 2 ? -1 : 1;
    this.load = throttle;
    const [power, acc, turn, stop, aero] = this.stats;
    const v = this.speed,
      off = Math.abs(this.x) > 7 && !this.pit && !(right > 11 && this.x > 0),
      wet = damp > 0.35;
    const grip =
      (off ? 0.52 : 1) *
      tireGrip(this.compound, damp) *
      (1 - 0.38 * this.wear ** 2) *
      (flat < 0 ? 1 : 0.58);
    const compression = 0.0000048 * v * v;
    const kerb =
      Math.abs(this.x) > 6.45 && Math.abs(this.x) < 7.55 && !this.pit;
    const clearance =
      0.04 +
      height * 0.002 -
      compression -
      (kerb ? 0.027 : 0) -
      (flat >= 0 ? 0.05 : 0);
    this.scrape = v > 8 && !this.pit ? clamp(-clearance * 80, 0, 1) : 0;
    const load =
      grip *
      (10.8 +
        (turn - 80) * 0.113 +
        (v *
          v *
          0.002 *
          (1 +
            (c.wing - 1) * 0.32 +
            fins[c.fin].load / 100 +
            bodyKits[c.kit].load / 100 -
            height * 0.011 +
            diffusers[c.diffuser].load / 100) *
          aero) /
          90);
    const box = transmissions[c.transmission],
      ratios = box.speeds,
      gearing = finalDrive(c.ratio);
    if (!manual) {
      if (v * gearing > ratios[this.gear - 1] * 0.96 && this.gear < 8)
        this.gear++;
      else if (this.gear > 1 && v * gearing < ratios[this.gear - 2] * 0.85)
        this.gear--;
    }
    const ratio = (v * gearing) / ratios[this.gear - 1];
    this.rpm = clamp(
      3200 + ratio * 11900 + throttle * Math.max(0, 3300 - v * 240),
      3000,
      15300,
    );
    this.drs = boost && this.available;
    this.firing =
      !!input.nitro &&
      c.nitro > 0 &&
      this.charge > 0 &&
      v > 5 &&
      throttle > 0 &&
      !this.braking &&
      !this.pit &&
      this.fuel > 0;
    if (this.firing)
      this.charge = Math.max(
        0,
        this.charge - (dt * 100) / (c.nitro * boosts[c.boostType].seconds),
      );
    const tune = output(c);
    // In manual, a tall gear pulls less than the lowest gear that is under the redline.
    // Off the throttle, the engine slows the car more at high revs.
    const best = ratios.find((s) => v * gearing <= s) ?? ratios[7];
    const pull = manual ? Math.min(1, best / ratios[this.gear - 1]) ** 0.8 : 1;
    const engineBrake = manual
      ? 5.5 * Math.min(1.2, ratio) ** 2 * (ratio > 1.02 ? 1 : 1 - throttle)
      : 0;
    const torque =
      pull *
      gearing *
      (box.launch + (box.high - box.launch) * clamp((v - 32) / 44, 0, 1)) *
      (9.8 + (acc - 80 + (power - acc) * clamp((v - 40) / 42, 0, 1)) * 0.097) *
      (1 - (0.38 * v) / 95) *
      (0.8 + 0.2 * Math.sin(ratio * 2.6)) *
      (1 - 0.28 * this.damage) *
      (1 - 0.24 * this.motorWear) *
      (1 + 0.09 * (c.map - 1)) *
      (1 + tune.torque / 100) *
      (1 - (0.089 * this.fuel) / 100);
    // Normal load transfer: ΔF = m a h / wheelbase. Unequal brake balance limits either axle.
    const front =
      0.46 + Math.min(0.17, (brake * load * 1.55 * 0.31) / (3.33 * 9.81));
    const split = 0.54 + bias * 0.008;
    const demandBrake =
      ((brake * (1 + 0.14 * (c.brakes - 1)) * stop) / 90) * load * 1.64;
    const capacity =
      load *
      1.94 *
      Math.min(front / split, (1 - front) / (1 - split)) *
      (1 - 0.12 * damp);
    this.lock =
      v > 4 ? clamp((demandBrake / Math.max(1, capacity) - 0.96) * 4, 0, 1) : 0;
    const fade = 1 - 0.24 * clamp((this.discTemp - 960) / 270, 0, 1);
    const brakingForce =
      Math.min(demandBrake, capacity) * (1 - 0.14 * this.lock) * fade;
    // Convert absorbed power into heat, then convect heat away through the brake ducts.
    const powerIn = this.mass * brakingForce * v * 0.83;
    this.discTemp +=
      dt *
      (powerIn / 5100 -
        (this.discTemp - 24) *
          (0.022 + 0.0018 * v) *
          (1 + 0.105 * duct + 0.24 * damp));
    const drag =
      (flat >= 0 ? 1.8 + 0.0055 * v * v : 0) +
      this.scrape * 0.9 +
      0.59 +
      v *
        v *
        0.000801 *
        (1 +
          (c.wing - 1) * 0.14 +
          fins[c.fin].drag / 100 +
          bodyKits[c.kit].drag / 100 +
          diffusers[c.diffuser].drag / 100 +
          duct * 0.006) *
        (1 - (power - 90) * 0.009) *
        (this.drs ? 0.73 : 1) +
      (off ? Math.min(5.4, v * 0.19) : 0);
    const force =
      (Math.min(load, torque) + (this.firing ? boosts[c.boostType].force : 0)) *
        throttle *
        (ratio > 1.02 || (this.fuel <= 0 && v > 12) ? 0 : 1) -
      brakingForce -
      engineBrake -
      drag -
      (slide ? 7 : 0);
    this.speed = clamp(v + force * dt, 0, this.pit ? 20 : 100);
    // Unwind faster than turn-in so short key presses don't carry into the next bend.
    const reversing = input.steer * this.steer < 0;
    const unwinding = Math.abs(input.steer) < Math.abs(this.steer);
    const rate = reversing
      ? 24
      : unwinding
        ? 18
        : 12 - 4 * clamp((v - 20) / 40, 0, 1);
    this.steer += (input.steer - this.steer) * (1 - Math.exp(-dt * rate));

    // Combined traction budget. On a curve a_y = v² / R = v * yaw rate.
    const longitudinal = clamp(Math.abs(force + drag) / (load * 1.85), 0, 0.94);
    const lateralLoad = load * (1.13 + 0.23 * clamp((v * v) / 3600, 0, 1));
    const lateral =
      (1 - this.lock * 0.42) * lateralLoad * Math.sqrt(1 - longitudinal ** 2);
    const max = lateral / Math.max(v, 1);
    const advance = (v * Math.cos(this.yaw)) / Math.max(0.6, 1 - k * this.x);
    const roadRate = k * advance;
    const assist =
      clamp(
        -this.yaw * (1.35 + 2.05 * clamp((v - 18) / 13, 0, 1)) +
          roadRate * 0.72,
        -0.95,
        0.95,
      ) *
      (1 - 0.68 * Math.min(1, Math.abs(this.steer)));
    // Limit steering lock with speed. Preserve deliberate oversteer and countersteer.
    const authority = Math.min(1.42, v * 0.135, max * 1.12);
    const desired =
      flatSide * 0.065 * clamp(v / 21, 0, 1) + assist + this.steer * authority;
    const demand = Math.max(Math.abs(roadRate), Math.abs(desired)) * v;
    const excess = clamp((demand / lateral - 1) * 1.6, 0, 1);
    const direction = Math.sign(
      Math.abs(roadRate) > Math.abs(desired) ? roadRate : desired,
    );
    const counter = this.steer * this.slip < 0;
    const targetSlip = this.pit
      ? 0
      : direction *
        clamp((v - 21) / 19, 0, 1) *
        (slide ? 0.43 : excess * (0.16 + 0.12 * throttle + 0.08 * brake)) *
        (counter ? 0.25 : 1);
    this.slip +=
      (targetSlip - this.slip) * (1 - Math.exp(-dt * (counter ? 8 : 4.6)));
    this.speed *= Math.exp(-dt * 0.52 * Math.abs(this.slip));
    const yawRate =
      clamp(desired * (1 - brake * 0.14 * (c.brakes - 1)), -max, max) *
      (slide ? 1.8 : 1);
    if (slide && v > 19 && Math.abs(this.steer) > 0.6 && !this.spin)
      this.spin = 1.25;
    this.skid =
      slide ||
      Math.abs(this.slip) > 0.046 ||
      Math.abs(desired) > max * 1.22 ||
      this.lock > 0.22 ||
      (flat >= 0 && v > 6) ||
      !!this.spin;
    if (this.spin) {
      this.spin = Math.max(0, this.spin - dt);
      this.speed *= 1 - dt * 1.6;
    }
    this.yaw = clamp(this.yaw + (yawRate - k * advance) * dt, -1.42, 1.42);
    this.side +=
      (v * Math.sin(this.yaw) -
        (yawRate * v * (slide ? 0.36 : 0.045)) / grip -
        this.side) *
      Math.min(1, (dt * 20 * grip) / (1 + Math.abs(this.slip) * 9));
    this.x += this.side * dt;
    this.d += advance * dt;
    this.roll += (v * dt) / 0.36;
    this.fuel = Math.max(
      0,
      this.fuel - advance * dt * burn(c.map) * (1 + tune.fuel / 100),
    );
    this.motorWear = Math.min(
      1,
      this.motorWear +
        advance *
          dt *
          [0.000009, 0.000018, 0.000037][c.map] *
          (1 + tune.wear / 100) *
          (this.rpm > 14900 ? 1.4 : 1),
    );
    this.wear = Math.min(
      1,
      this.wear +
        v * dt * (this.skid ? 1.45 : 1) * wearRate(this.compound, wet),
    );
    if (this.wear >= 1 && flat < 0)
      this.punctures[this.steer > 0 ? 0 : 2] = true;
    this.impact = Math.max(0, this.impact - dt);
    if (this.x < left || this.x > right) {
      const s = this.x > right ? 1 : -1;
      this.x = s > 0 ? right - 0.12 : left + 0.12;
      this.hit(Math.abs(this.side), s, this.yaw * s < 0);
      this.yaw = -s * 0.074;
      this.side = -s * Math.min(4, Math.abs(this.side) * 0.18);
    }
  }
  reverse(dt: number, input: Control, k: number, left: number, right: number) {
    this.speed =
      input.brake > 0.5 && !input.throttle
        ? Math.max(-8, this.speed - 5 * dt)
        : Math.min(0, this.speed + (input.throttle ? 14 : 4) * dt);
    this.steer += (input.steer - this.steer) * (1 - Math.exp(-dt * 12));
    this.slip = this.spin = this.lock = this.scrape = this.brakePressure = 0;
    this.skid = this.firing = this.drs = this.braking = false;
    this.gear = 1;
    this.rpm = 3500 - this.speed * 600;
    this.impact = Math.max(0, this.impact - dt);
    const v = this.speed,
      advance = (v * Math.cos(this.yaw)) / Math.max(0.6, 1 - k * this.x);
    this.yaw = clamp(
      this.yaw + (this.steer * v * 0.12 - k * advance) * dt,
      -1.42,
      1.42,
    );
    this.side = v * Math.sin(this.yaw);
    this.x = clamp(this.x + this.side * dt, left, right);
    this.d += advance * dt;
    this.roll += (v * dt) / 0.36;
  }
  // After the flag, slow down, pull onto the run-off and switch the engine off.
  coast(dt: number, k: number) {
    const left = this.park - this.d;
    this.load = this.lock = this.scrape = this.brakePressure = this.steer = 0;
    this.skid = this.firing = this.drs = this.braking = false;
    this.impact = Math.max(0, this.impact - dt);
    this.spin = Math.max(0, this.spin - dt);
    if (left < 0.1) {
      this.speed = this.side = this.rpm = 0;
      return;
    }
    const goal = Math.min(Math.max(this.speed, 20), Math.sqrt(14 * left));
    this.braking = goal < this.speed;
    this.speed += clamp(goal - this.speed, -30 * dt, 6 * dt);
    const v = Math.max(0.3, this.speed),
      lane = left < 34 ? -8.5 : clamp(this.x, -1, 2);
    this.side = clamp((lane - this.x) * 2.5, -0.45 * v, 0.45 * v);
    const ease = 1 - Math.exp(-dt * 6);
    this.yaw += (Math.atan(this.side / v) - this.yaw) * ease;
    this.slip -= this.slip * ease;
    this.x += this.side * dt;
    this.d += (v * dt) / Math.max(0.6, 1 - k * this.x);
    this.roll += (v * dt) / 0.36;
    this.gear = clamp(Math.ceil(v / 11), 1, 8);
    this.rpm = 3200 + v * 110;
  }
  hit(normalSpeed: number, side = 1, rear = false, reducedMass = this.mass) {
    if (this.impact > 0 || normalSpeed < 0.6) return;
    // Lost normal kinetic energy, with coefficient of restitution 0.18.
    const joules = 0.5 * reducedMass * normalSpeed ** 2 * (1 - 0.18 ** 2);
    this.impactEnergy = joules;
    const corner = (side > 0 ? 2 : 0) + (rear ? 1 : 0);
    this.hitCorner = corner;
    this.dents[corner] = clamp(
      this.dents[corner] + Math.sqrt((2 * joules) / 1800000),
      0,
      0.3,
    );
    this.damage = clamp(this.damage + joules / 600000, 0, 1);
    if (joules > 240000 * (1 - 0.4 * this.wear)) this.punctures[corner] = true;
    if (reducedMass === this.mass)
      this.speed = Math.sqrt(
        Math.max(0, this.speed ** 2 - (2 * joules) / this.mass),
      );
    this.impact = 0.52;
  }
  reset() {
    this.impactEnergy = this.brakePressure = this.lock = this.scrape = 0;
    this.x =
      this.side =
      this.slip =
      this.spin =
      this.yaw =
      this.speed =
      this.steer =
        0;
    this.impact = 0.6;
  }
}
