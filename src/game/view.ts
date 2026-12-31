import { fit } from "./tires";
import { defaults, cars } from "./data";
import { Sparks, deform } from "./damage";
import { steps } from "./series";
import { compounds } from "./strategy";
import { lineColor } from "./parts";
import * as T from "three";
import { TireSmoke } from "./smoke";
import { pitScene } from "./pit";
import { track } from "./track";
import { vehicle } from "./car";
import { aspect, dispose, renderer, mat, widen } from "./render";
import { Race, dnf } from "./race";
import { clamp } from "./physics";
export class View {
  race: Race;
  world: ReturnType<typeof track>;
  models: ReturnType<typeof vehicle>[];
  ghost: ReturnType<typeof vehicle>;
  cam = new T.PerspectiveCamera(65, 1, 0.055, 1100);
  target = new T.Vector3();
  first = true;
  previous: {
    d: number;
    x: number;
    yaw: number;
    roll: number;
    spin: number;
  }[] = [];
  snapshot() {
    this.race.field.forEach((v, i) => {
      const prev = (this.previous[i] ??= {
        d: 0,
        x: 0,
        yaw: 0,
        roll: 0,
        spin: 0,
      });
      prev.d = v.d;
      prev.x = v.x;
      prev.yaw = v.yaw;
      prev.roll = v.roll;
      prev.spin = v.spin;
    });
  }
  pose(i: number, alpha: number) {
    const v = this.race.field[i],
      prev = this.previous[i];
    if (
      !prev ||
      v.service ||
      Math.abs(v.d - prev.d) > (this.race.online ? 25 : 2) ||
      Math.abs(v.x - prev.x) > (this.race.online ? 1.5 : 0.5)
    )
      return v;
    const mix = T.MathUtils.lerp;
    return {
      d: mix(prev.d, v.d, alpha),
      x: mix(prev.x, v.x, alpha),
      yaw: mix(prev.yaw, v.yaw, alpha),
      roll: mix(prev.roll, v.roll, alpha),
      spin: mix(prev.spin, v.spin, alpha),
    };
  }
  pit: ReturnType<typeof pitScene>;
  wasInPit = false;
  marks = new T.InstancedMesh(
    new T.PlaneGeometry(0.24, 1.1).rotateX(-Math.PI / 2),
    mat(0x212127),
    360,
  );
  ptr = 0;
  markD = 0;
  rain?: T.LineSegments;
  smoke = new TireSmoke();
  sparks: Sparks[];
  constructor(r: Race) {
    this.ghost = vehicle(r.c.car, r.c.paint, false);
    this.race = r;
    this.world = track(
      r.route,
      r.c.weather,
      cars.map((_, i) => {
        const m = r.online?.members[i],
          car = cars[r.field[i]?.id ?? (r.c.car + i) % cars.length];
        return m
          ? { name: m.team, color: m.paint }
          : { name: (!i && r.c.teamName) || car.name, color: car.color };
      }),
    );
    this.models = r.field.map((v, i) => {
      const m = vehicle(
        v.id,
        r.online ? 6 : i ? 0 : r.c.paint,
        !i,
        r.online ? r.online.members[i].raceNumber : i ? i * 8 + 1 : undefined,
        r.online
          ? {
              ...r.c,
              ...r.online.members[i].design,
              pattern: r.online.members[i].pattern,
              primary: r.online.members[i].paint,
              secondary: r.online.members[i].accent,
              teamName: r.online.members[i].team,
              driver: r.online.members[i].name,
            }
          : i
            ? { ...defaults, teamName: "" }
            : r.c,
      );
      this.world.s.add(m.root);
      return m;
    });
    this.pit = pitScene(this.models[0], r.c);
    this.ghost.root.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material.transparent = true;
        o.material.opacity = 0.26;
        o.material.depthWrite = false;
      }
    });
    this.marks.count = 0;
    this.marks.frustumCulled = false;
    this.world.s.add(this.ghost.root, this.marks);
    if (r.c.weather === 2 || r.c.weather === 4) {
      const g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.BufferAttribute(
          Float32Array.from(
            { length: 2100 * 6 },
            () => Math.random() * 40 - 20,
          ),
          3,
        ),
      );
      this.rain = new T.LineSegments(
        g,
        new T.LineBasicMaterial({
          color: 0xd6ecff,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
        }),
      );
      this.world.s.add(this.rain);
    }
    this.sparks = this.models.map(() => new Sparks());
    this.world.s.add(this.smoke.root, ...this.sparks.map((s) => s.root));
  }
  draw(dt: number, brake: boolean, alpha = 1) {
    const { route: r, field, c, time, ghost, watching } = this.race,
      { s, sun } = this.world,
      p = field[watching],
      cam = watching ? 0 : c.cam;
    const player = this.pose(watching, alpha);
    const a =
        r.heading(player.d) +
        player.yaw +
        ([1, 2, 5].includes(cam) ? p.slip : 0),
      here = r.at(player.d, player.x);
    this.world.dome.position.copy(here);
    if (this.world.ferris) this.world.ferris.rotation.z = time * 0.062;
    this.models.forEach(({ root, wheels, body, helmet, brakes }, i) => {
      const v = field[i],
        pose = this.pose(i, alpha),
        dir = r.heading(pose.d) + pose.yaw;
      this.models[i].stripeColor.color.set(
        i ? compounds[v.compound].color : lineColor(c, v.compound),
      );
      this.models[i].applyTire(compounds[v.compound].color, v.compound);
      this.models[i].flame.visible = v.firing;
      this.models[i].flame.scale.z = 1 + 0.21 * Math.sin(time * 99);
      this.models[i].frontWing.rotation.z = (v.dents[0] - v.dents[2]) * 0.45;
      root.visible = v.finish !== dnf || !i;
      root.position.copy(r.at(pose.d, pose.x));
      root.rotation.y = -dir - v.slip + pose.spin * 5.02655;
      if (i && root.position.distanceToSquared(here) > 250 ** 2)
        root.visible = false;
      helmet.visible = !!i || cam !== 1;
      deform(this.models[i], v);
      wheels.forEach((w, j) => {
        const burst = v.punctures[j];
        if (i)
          w.scale.set(burst ? 1.13 : 1, burst ? 0.72 : 1, burst ? 0.72 : 1);
        else if (w.userData.burst !== burst || w.userData.tire !== v.compound) {
          w.userData.burst = burst;
          w.userData.tire = v.compound;
          for (const part of w.children) {
            if (part.userData.rubber) part.visible = !burst;
            if (part.name === "carcass") part.visible = burst;
          }
          if (!burst) fit(w, v.compound);
        }
        w.position.y = burst ? 0.257 : 0.36;
        // A bent rim wobbles as it turns.
        w.rotation.z = burst
          ? 0.055 * Math.sin(pose.roll * 2)
          : v.dents[j] * 0.5;
        w.rotation.order = "YXZ";
        w.rotation.x = -pose.roll * (burst ? 1.38 : 1);
        if (!(j % 2)) w.rotation.y = -v.steer * 0.25;
      });
      const braking = i ? v.braking : brake;
      const blend = 1 - Math.exp(-dt * 9);
      body.rotation.z +=
        (v.steer * v.speed * 0.00048 +
          (v.flat < 0 ? 0 : v.flat < 2 ? 0.048 : -0.048) -
          body.rotation.z) *
        blend;
      body.rotation.x +=
        ((braking && v.speed > 2 ? -0.022 * (i ? 1 : v.brakePressure) : 0) -
          body.rotation.x) *
        blend;
      body.position.y =
        (Math.abs(v.x) > 6.45 && !v.pit ? 0.009 * Math.sin(2.1 * v.d) : 0) +
        (v.flat >= 0 ? -0.04 : 0) +
        (i ? 0 : steps[c.ride] * 0.002) -
        Math.min(0.03, v.speed * v.speed * 0.0000048);
      brakes.forEach((m) =>
        m.emissive
          .setRGB(1, 0.095, 0.004)
          .multiplyScalar(
            i ? (braking ? 0.38 : 0) : clamp((v.discTemp - 400) / 500, 0, 1.5),
          ),
      );
    });
    this.sparks.forEach((sparks, i) =>
      sparks.draw(field[i], this.models[i].root, dt),
    );
    const elapsed = time - p.start;
    let lo = 0,
      hi = ghost.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (ghost[mid][0] < elapsed) lo = mid + 1;
      else hi = mid;
    }
    const sample = ghost[lo];
    this.ghost.root.visible = !!sample && p.d >= 0;
    if (sample) {
      const last = ghost[lo - 1] ?? sample;
      const fraction = clamp(
        (elapsed - last[0]) / Math.max(0.001, sample[0] - last[0]),
        0,
        1,
      );
      const at = (i: number) => T.MathUtils.lerp(last[i], sample[i], fraction);
      this.ghost.root.position.copy(r.at(at(1), at(2)));
      this.ghost.root.rotation.y = -r.heading(at(1)) - at(3);
    }
    if (this.rain) {
      const wet = this.race.wetness;
      this.rain.geometry.setDrawRange(0, 2 * Math.round(wet * 2100));
      if (c.weather === 4) {
        sun.intensity = 2.1 - 1.4 * wet;
        (s.fog as T.FogExp2).density = 0.00225 + 0.00375 * wet;
        this.world.dome.material.uniforms.tint.value
          .setHex(0x96bada)
          .lerp(new T.Color(0x758797), wet);
        for (const m of this.world.road) {
          m.roughness = 0.79 - 0.4 * wet;
          m.envMapIntensity = 0.65 - 0.53 * wet;
        }
      }
      this.rain.position.copy(here);
      const pos = this.rain.geometry.attributes.position;
      const dx = 0.032 - Math.sin(a) * p.speed * 0.003,
        dz = Math.cos(a) * p.speed * 0.003;
      for (let i = 0; i < pos.count; i += 2) {
        const y = ((pos.getY(i) + 60 - dt * 20) % 40) - 20;
        pos.setY(i, y);
        pos.setXYZ(i + 1, pos.getX(i) + dx, y - 0.19, pos.getZ(i) + dz);
      }
      pos.needsUpdate = true;
    }
    const lockup =
      !p.pit &&
      p.speed > 5 &&
      (p.skid || (p.impact > 0.26 && p.impactEnergy > 2000));
    this.smoke.draw(
      dt,
      here,
      a,
      lockup || (this.race.wetness > 0.35 && p.speed > 16),
      p.skid || p.impact > 0.26,
    );
    if (lockup) {
      if (Math.abs(p.d - this.markD) > 0.7) {
        this.markD = p.d;
        for (const x of [-0.83, 0.83]) {
          const m = new T.Matrix4().makeRotationY(-a);
          m.setPosition(r.at(p.d - 1.6, p.x + x, 0.032));
          this.marks.setMatrixAt(this.ptr++ % 360, m);
        }
        this.marks.count = Math.min(360, this.ptr);
        this.marks.instanceMatrix.needsUpdate = true;
      }
    }
    sun.position
      .copy(here)
      .add(new T.Vector3(36 * Math.cos(time * 0.002), 63, 31));
    sun.target.position.copy(here);
    const forward = new T.Vector3(Math.sin(a), 0, -Math.cos(a)),
      pos = (d: number, y: number) =>
        here.clone().addScaledVector(forward, d).setY(y);
    let eye = pos(-6.4, 2.62),
      look = pos(6, 0.64),
      f = c.fov + p.speed * 0.094 + (p.firing ? 6 : 0);
    if (cam === 1) {
      eye = pos(-0.012, 0.98);
      look = pos(15, 0.75);
      f += 12;
    }
    if (cam === 2) {
      eye = pos(2.68, 0.48);
      look = pos(14, 0.47);
    }
    if (cam === 3) {
      eye = r.at(p.d - 12, -9, 7);
      look = pos(3, 0.35);
      f = 44;
    }
    if (cam === 4) {
      eye = r.at(Math.floor(p.d / 55) * 55 + 59, 11, 4);
      look = pos(0, 0.52);
      f = clamp(600 / eye.distanceTo(look), 14, 54);
    }
    if (cam === 5) {
      eye = pos(-0.67, 1.31);
      look = pos(11, 0.14);
      f += 8;
    }
    if (cam === 6) {
      eye = pos(-9, 4.6);
      look = pos(7, 0.3);
    }
    if (cam === 7) {
      eye = r.at(p.d - 9, p.x, 26);
      look = r.at(p.d + 6);
      f = 57;
    }
    const shot = this.pit(field[0]);
    if (shot) {
      eye = shot.eye;
      look = shot.look;
      f = shot.fov;
    }
    const smooth =
      this.first ||
      (dt === 0 && !!shot) ||
      (!shot && !this.wasInPit && [1, 2, 5].includes(cam))
        ? 1
        : 1 - Math.exp(-dt * (shot ? 13 : 18));
    if (this.wasInPit !== !!shot) {
      const span = shot ? 5 : 48;
      Object.assign(sun.shadow.camera, {
        left: -span,
        right: span,
        bottom: -span,
        top: span,
      });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = shot ? 0.009 : 0.04;
    }
    this.wasInPit = !!shot;
    if (!shot && [0, 6].includes(cam)) {
      // Follow translation exactly so a variable frame rate cannot pump the chase distance.
      this.cam.position.copy(eye);
      this.target.copy(look);
    } else {
      this.cam.position.lerp(eye, smooth);
      this.target.lerp(look, smooth);
    }
    this.cam.lookAt(this.target);
    this.cam.aspect = aspect();
    f = widen(f);
    this.cam.fov +=
      (f - this.cam.fov) *
      (this.first || dt === 0 ? 1 : 1 - Math.exp(-dt * 10));
    this.cam.updateProjectionMatrix();
    this.first = false;
    this.models[0].engineBay.visible = this.models[0].cover.rotation.x > 0.025;
    renderer.render(s, this.cam);
  }
  destroy() {
    dispose(this.world.s);
    this.world.sun.shadow.dispose();
  }
}
