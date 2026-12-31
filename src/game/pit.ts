import * as T from "three";
import { box, mat, mesh, label } from "./render";
import { mechanic } from "./people";
import { fit as fitTire } from "./tires";
import { phases, compounds, progress } from "./strategy";
import { colors } from "./series";
import { lineColor } from "./parts";
import { cars, type Config } from "./data";
import type { vehicle } from "./car";
import type { Driver } from "./physics";
const V = T.Vector3;
type Car = ReturnType<typeof vehicle>;
type Frame = ReturnType<typeof phases>;
type Shot = { eye: T.Vector3; look: T.Vector3; fov: number };
function smooth(t: number, a: number, b: number) {
  const n = progress(t, a, b);
  return n * n * (3 - 2 * n);
}
function node(p: T.Group) {
  const g = new T.Group();
  p.add(g);
  return g;
}
function barrel(
  parent: T.Group,
  m: T.Material,
  x: number,
  r: number,
  len: number,
) {
  const o = mesh(parent, new T.CylinderGeometry(r, r, len, 20), m, x);
  o.rotation.z = Math.PI / 2;
  return o;
}
function hose(scene: T.Group, material: T.Material, radius: number) {
  const count = 28,
    parts = new T.InstancedMesh(
      new T.CylinderGeometry(radius, radius, 1, 9),
      material,
      count,
    );
  parts.frustumCulled = false;
  parts.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(parts);
  const o = new T.Object3D();
  const up = new V(0, 1, 0);
  return (points: T.Vector3[]) => {
    const curve = new T.CatmullRomCurve3(points),
      pts = curve.getPoints(count);
    for (let i = 0; i < count; i++) {
      const dir = pts[i + 1].clone().sub(pts[i]);
      o.position.lerpVectors(pts[i], pts[i + 1], 0.5);
      o.scale.y = dir.length() + 0.008;
      o.quaternion.setFromUnitVectors(up, dir.normalize());
      o.updateMatrix();
      parts.setMatrixAt(i, o.matrix);
    }
    parts.instanceMatrix.needsUpdate = true;
  };
}

// All work stations are in vehicle coordinates. The two sides share mirrored motions.
export function pitScene(car: Car, c: Config) {
  const work = node(car.root),
    wheels = node(work),
    fuel = node(work),
    shop = node(work);
  const rubber = mat(0x10131c, 0.14, 0.65),
    silver = mat(0xcad1d8, 0.77, 0.23),
    gold = mat(0xffb012, 0.36, 0.3),
    red = mat(0xe81c29),
    blue = mat(0x1681ff),
    black = mat(0x050609);
  const color = cars[c.car].color;
  const jacks = [-1, 1].map((k) => {
    const jack = node(wheels);
    jack.position.z = k < 0 ? -2.53 : 1.96;
    box(jack, rubber, 0, 0.041, 0, 0.52, 0.074, 0.41, 0.023);
    const piston = mesh(
      jack,
      new T.CylinderGeometry(0.075, 0.09, 1, 16),
      silver,
    );
    const cap = box(jack, gold, 0, 0.1, 0, 0.39, 0.046, 0.19, 0.018);
    box(jack, red, 0, 0.081, k * 0.24, 0.35, 0.078, 0.088, 0.012);
    return (rise: number) => {
      piston.scale.y = 0.06 + rise;
      piston.position.y = 0.047 + rise * 0.5;
      cap.position.y = 0.085 + rise;
    };
  });
  const stations = car.wheels.map((old, index) => {
    const side = Math.sign(old.position.x),
      axle = old.position.z;
    const frame = node(wheels);
    frame.scale.x = -side;
    frame.position.z = axle;
    const tech = mechanic(frame, color, index + 1);
    const fresh = old.clone();
    wheels.add(fresh);
    const lettering: T.MeshBasicMaterial[] = [];
    const stripes: T.MeshBasicMaterial[] = [];
    fresh.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.MeshBasicMaterial) {
        const m = o.material.clone();
        if (o.material === car.stripeColor) stripes.push(m);
        else if (m.map) lettering.push(m);
        o.material = m;
      }
    });

    const gun = node(frame);
    barrel(gun, gold, -0.169, 0.079, 0.193);
    barrel(gun, rubber, -0.283, 0.074, 0.051);
    barrel(gun, silver, -0.071, 0.048, 0.077);
    const socket = barrel(gun, black, -0.016, 0.038, 0.063);
    box(socket, silver, 0.03, 0.01, 0, 0.014, 0.03, 0.038);
    box(gun, rubber, -0.218, -0.083, 0, 0.075, 0.183, 0.06, 0.013).rotation.z =
      -0.16;
    const air = hose(frame, rubber, 0.012);
    const base = old.position.clone();
    return (p: Driver, t: number, rise: number) => {
      const inPit = p.service > 0;
      if (!inPit) {
        old.position.copy(base);
        return;
      }
      const removed = smooth(t, 1.06, 1.68),
        stow = smooth(t, 1.55, 2.17);
      const bring = smooth(t, 2.36, 2.98),
        fit = smooth(t, 2.94, 3.54);
      // Bare hub between the outgoing and incoming sets. Wheels roll on their tread once lowered.
      old.position.set(
        side * (0.83 + 0.54 * removed),
        0.36 + rise * (1 - stow) + 0.036 * Math.sin(removed * Math.PI),
        axle + stow * 0.93,
      );
      old.rotation.set(-p.roll - 2.58 * stow, 0, 0);
      fresh.position.set(
        side * (1.37 - 0.54 * fit),
        0.36 + rise * bring + 0.036 * Math.sin(fit * Math.PI),
        axle - 0.93 * (1 - bring),
      );
      fresh.rotation.x = -2.58 * bring;
      fitTire(fresh, p.next);
      lettering.forEach((m) =>
        m.color.set(colors[c.lettering] || compounds[p.next].color),
      );
      stripes.forEach((m) => m.color.set(lineColor(c, p.next)));
      const toolIn =
        smooth(t, 0.03, 0.45) -
        smooth(t, 0.74, 1.07) +
        smooth(t, 3.49, 3.84) -
        smooth(t, 4, 4.36);
      const contact = -(axle > 0 ? 1.053 : 1.016);
      const park = 1 - toolIn;
      gun.position.set(
        contact - 0.43 * park,
        0.36 + rise - 0.194 * park,
        -0.29 * park,
      );
      gun.rotation.y = -0.17 * park;
      socket.rotation.x = 90 * (smooth(t, 0.43, 0.73) - smooth(t, 3.81, 4.04));
      air([
        gun.position.clone().add(new V(-0.22, -0.055, 0)),
        new V(-1.72, 0.048, -0.24),
        new V(-1.97, 0.06, -0.51),
        new V(-2.09, 0.06, -0.81),
      ]);
      const handling = smooth(t, 0.92, 1.15) - smooth(t, 3.4, 3.63);
      const swap = smooth(t, 2.07, 2.46);
      // Move hands from the impact gun to opposite shoulders of the tire.
      const xold = -Math.abs(old.position.x),
        xnew = -Math.abs(fresh.position.x);
      const grip = new V(xold, old.position.y, old.position.z - axle).lerp(
        new V(xnew, fresh.position.y, fresh.position.z - axle),
        swap,
      );
      const dz = grip.z * -side;
      const handTargets = [-1, 1].map((k) => {
        const rim = new V(
          grip.x - 0.112,
          grip.y + 0.207 + 0.224 * Math.sin(swap * Math.PI),
          dz + k * 0.251,
        );
        const handle = gun.position
          .clone()
          .add(new V(k > 0 ? -0.2 : -0.121, k > 0 ? -0.087 : 0, k * 0.058));
        return handle.lerp(rim, handling);
      });
      tech.pose(
        new V(
          -1.89 + 0.23 * handling * (1 - removed + fit),
          0.54,
          0.69 * dz * handling,
        ),
        handTargets,
        0.51 + 0.224 * (1 - removed + fit) * handling,
      );
    };
  });
  const refueler = mechanic(fuel, 0xbc2028, 5),
    pipe = hose(fuel, rubber, 0.057),
    nozzle = node(fuel);
  // Dry break coupling on the sidepod.
  const port = node(car.body);
  port.position.set(-0.851 - c.car * 0.009, 0.476, -0.247);
  barrel(port, silver, -0.007, 0.093, 0.037);
  barrel(port, rubber, -0.03, 0.071, 0.025);
  const latch = barrel(port, gold, -0.052, 0.063, 0.018);
  barrel(nozzle, silver, -0.05, 0.062, 0.13);
  barrel(nozzle, red, -0.161, 0.088, 0.148);
  barrel(nozzle, black, -0.268, 0.069, 0.128);
  barrel(nozzle, gold, -0.32, 0.08, 0.032);
  box(nozzle, rubber, -0.19, 0.105, 0, 0.214, 0.039, 0.054, 0.01);
  const rack = node(fuel);
  rack.position.set(-1.99, 0, 0.809);
  box(rack, black, 0, 0.08, 0, 0.417, 0.121, 0.483, 0.029);
  box(rack, red, 0, 0.623, 0, 0.31, 1.04, 0.319, 0.046);
  box(rack, rubber, 0, 1.233, 0, 0.38, 0.333, 0.382, 0.042);
  mesh(
    rack,
    new T.PlaneGeometry(0.34, 0.112),
    label("FUEL"),
    0,
    1.259,
    -0.195,
  ).rotation.y = Math.PI;
  const lamp = box(
    rack,
    new T.MeshBasicMaterial({ color: 0x54ffcb }),
    0,
    1.451,
    0,
    0.29,
    0.069,
    0.24,
    0.03,
  );
  function refuel(f: Frame) {
    const t = f.fuel,
      attach =
        smooth(t, 0.04, 0.62) - smooth(t, f.j.fuel - 0.62, f.j.fuel - 0.04);
    const x = port.position.x - 0.036 - 0.345 * (1 - attach),
      y = 0.476 + 0.245 * (1 - attach);
    nozzle.position.set(x, y, -0.247);
    nozzle.rotation.z = -0.31 * (1 - attach);
    latch.visible = attach < 0.96;
    const flow = progress(t, 0.65, f.j.fuel - 0.65);
    lamp.visible = flow > 0 && flow < 1;
    pipe([
      new V(x - 0.315, y + 0.1 * (1 - attach), -0.247),
      new V(x - 0.524, y + 0.16, 0.082),
      new V(-1.53, 0.79, 0.45),
      new V(-1.764, 1.08, 0.698),
      new V(-1.934, 1.21, 0.808),
    ]);
    refueler.pose(
      new V(-1.74, 0.52, -0.165),
      [new V(x - 0.176, y + 0.114, -0.29), new V(x - 0.304, y + 0.005, -0.15)],
      0.47 + 0.27 * attach,
    );
  }
  // The damaged assembly slides off the locating pins. A second wing comes in from the other side.
  const nose = node(work),
    newWing = car.frontWing.clone(),
    fitter = node(nose);
  nose.add(newWing);
  fitter.position.z = -4.02;
  fitter.rotation.y = -Math.PI / 2;
  const crew = mechanic(fitter, color, 8);
  const pin = mesh(nose, new T.CylinderGeometry(0.032, 0.032, 0.16, 10), gold);
  const handlers = [-1, 1].map((s) => {
    const station = node(nose);
    station.rotation.y = s > 0 ? Math.PI : 0;
    const worker = mechanic(station, color, 9 + s);
    return (wing: T.Group) => {
      station.position.copy(wing.position);
      station.position.y = 0;
      const grip = wing.position.y + 0.295;
      worker.pose(
        new V(-1.64, 0.51, 0),
        [new V(-0.957, grip, -0.205), new V(-0.957, grip, 0.204)],
        0.85,
      );
    };
  });
  function replaceWing(t: number) {
    const release = smooth(t, 0.1, 0.34),
      discard = smooth(t, 0.33, 0.58);
    const offer = smooth(t, 0.37, 0.64),
      seat = smooth(t, 0.65, 0.88);
    const old = car.frontWing;
    old.position.set(2.48 * discard, 0.146 * release, -2.44 - 0.87 * release);
    old.rotation.z = 0.077 * (1 - release);
    newWing.position.set(
      -2.48 * (1 - offer),
      0.146 * (1 - seat),
      -3.31 + 0.87 * seat,
    );
    handlers[0](newWing);
    handlers[1](old);
    const pull = smooth(t, 0.02, 0.11) - smooth(t, 0.89, 0.99);
    pin.position.set(
      0,
      0.325 + pull * 0.075 + 0.15 * Math.sin(Math.PI * smooth(t, 0.37, 0.62)),
      -2.34 - 0.86 * release * (1 - seat),
    );
    const change = smooth(t, 0.37, 0.62);
    const reach = 1.53 - 0.86 * release * (1 - seat);
    const offset =
      -0.34 * Math.sin(Math.PI * discard) + 0.34 * Math.sin(Math.PI * offer);
    crew.pose(
      new V(reach - 0.87, 0.51, offset),
      [-1, 1].map(
        (s) =>
          new V(
            reach - 0.12,
            0.23 +
              0.14 * release * (1 - seat) +
              0.15 * Math.sin(change * Math.PI),
            s * 0.31 + offset,
          ),
      ),
      0.94,
    );
  }
  const specialist = mechanic(shop, 0x29354c, 6),
    tool = node(shop);
  const socketTool = mesh(
    tool,
    new T.CylinderGeometry(0.025, 0.026, 0.192, 16),
    silver,
    0,
    0.091,
  );
  const handle = node(tool);
  handle.position.y = 0.191;
  barrel(handle, silver, -0.105, 0.022, 0.239);
  barrel(handle, blue, -0.249, 0.034, 0.167);
  box(handle, red, -0.017, 0.005, 0, 0.086, 0.053, 0.066, 0.015);
  function fix(f: Frame) {
    const t = f.engine,
      d = f.j.overhaul;
    const engage = smooth(t, 0.49, 0.84) - smooth(t, d - 0.86, d - 0.52);
    const lift = smooth(t, d * 0.34, d * 0.44) - smooth(t, d * 0.52, d * 0.61);
    car.ignition.position.set(-0.14 * lift, 0.29 * lift, 0);
    const move = smooth(t, d * 0.62, d * 0.73);
    const stroke = Math.sin(t * 15) * engage;
    const tip = new V(
      -0.086 - 0.67 * (1 - engage),
      0.818 + 0.52 * (1 - engage) + Math.sin(Math.PI * move) * 0.18,
      0.722 + 0.36 * move,
    );
    tip.add(car.ignition.position);
    tool.position.copy(tip);
    handle.rotation.y = stroke * 0.7;
    socketTool.rotation.y = t * 9;
    const hand = tip
      .clone()
      .add(
        new V(
          -0.249 * Math.cos(stroke * 0.7),
          0.2,
          0.249 * Math.sin(stroke * 0.7),
        ),
      );
    specialist.pose(
      new V(-1.115, 0.881, tip.z - 0.14),
      [hand, tip.clone().add(new V(-0.015, 0.154, 0.034))],
      0.62 + 0.45 * engage,
      true,
    );
  }
  work.visible = false;
  return (p: Driver): Shot | undefined => {
    if (!p.service || !p.job) {
      if (work.visible) {
        work.visible = false;
        car.ignition.position.set(0, 0, 0);
        car.cover.rotation.x = 0;
        car.frontWing.position.set(0, 0, -2.44);
        car.frontWing.rotation.z = 0;
        latch.visible = true;
        stations.forEach((update) => update(p, 0, 0));
      }
      return;
    }
    const f = phases(p),
      { j, stage, tire } = f;
    work.visible = true;
    wheels.visible = !!j.tires && f.fuel < 0;
    fuel.visible = stage === "Fuel";
    shop.visible = stage === "Engine";
    nose.visible = stage === "Bodywork";
    car.frontWing.position.set(0, 0, -2.44);
    car.frontWing.rotation.z = p.damage * 0.12;
    const rise = wheels.visible
      ? 0.142 * (smooth(tire, 0, 0.42) - smooth(tire, 4, 4.4))
      : 0;
    car.body.position.y = rise;
    car.body.rotation.set(0, 0, 0);
    car.helmet.visible = true;
    latch.visible = true;
    car.ignition.position.set(0, 0, 0);
    car.cover.rotation.x = 0;
    let eye = new V(-4.1, 2.25, -4.93),
      look = new V(0, 0.54, 0),
      fov = 48;
    if (wheels.visible) {
      jacks.forEach((update) => update(rise));
      car.applyTire(compounds[j.old].color, j.old);
      car.stripeColor.color.set(lineColor(c, j.old));
      stations.forEach((update) => update(p, tire, rise));
      if (tire > 0.15) {
        eye.set(-2.88 - (0.32 * tire) / 4, 1.98, -3.81 + (0.27 * tire) / 4);
        look.set(-1.2, 0.615, -1.7);
        fov = 40;
      }
    } else {
      car.wheels.forEach((w) => {
        w.position.x = Math.sign(w.position.x) * 0.83;
        w.position.y = 0.36;
        w.position.z = w.position.z < 0 ? -1.68 : 1.65;
        w.rotation.set(j.tires ? -2.58 : -p.roll, 0, 0);
      });
    }
    if (fuel.visible) {
      refuel(f);
      eye.set(-2.49, 1.53, -2.43);
      look.set(-1.29, 0.687, -0.002);
      fov = 39;
    }
    if (nose.visible) {
      const t = f.repair / j.repair;
      replaceWing(t);
      eye.set(2.18, 3.86, -5.32);
      look.set(0, 0.35, -2.75);
      fov = 44;
    }
    if (shop.visible) {
      fix(f);
      const lift =
        smooth(f.engine, 0, 0.56) -
        smooth(f.engine, j.overhaul - 0.55, j.overhaul);
      car.cover.rotation.x = 1.36 * lift;
      car.cover.position.y = 0.66 + 0.12 * lift;
      eye.set(0.98, 2.61, -0.66 + 0.39 * lift);
      look.set(-0.21, 0.868, 0.973);
      fov = 48 - 11 * lift;
    } else car.cover.position.y = 0.66;
    return {
      eye: eye.applyQuaternion(car.root.quaternion).add(car.root.position),
      look: look.applyQuaternion(car.root.quaternion).add(car.root.position),
      fov,
    };
  };
}
