import * as T from "three";
import { mesh, box, mat } from "./render";
import { batchBody } from "./details";
import { transmissions } from "./data";

export function customRim(
  wheel: T.Group,
  edge: number,
  index: number,
  metal: T.Material,
  carbon: T.Material,
  accent: T.Material,
) {
  const face = new T.Group();
  wheel.add(face);
  face.position.x = edge;
  const sign = Math.sign(edge);
  const beam = (
    r: number,
    a: number,
    R: number,
    b: number,
    width: number,
    m = metal,
  ) => {
    const y = r * Math.cos(a),
      z = r * Math.sin(a),
      dy = R * Math.cos(b) - y,
      dz = R * Math.sin(b) - z;
    box(
      face,
      m,
      0,
      y + dy / 2,
      z + dz / 2,
      0.026,
      Math.hypot(dy, dz) + 0.006,
      width,
      0.003,
    ).rotation.x = Math.atan2(dz, dy);
  };
  const count = [5, 7, 12, 9, 6, 12][index - 4];
  if (index === 6) {
    mesh(
      face,
      new T.CylinderGeometry(0.214, 0.214, 0.017, 64),
      carbon,
    ).rotation.z = Math.PI / 2;
    mesh(
      face,
      new T.TorusGeometry(0.153, 0.005, 6, 64),
      accent,
      sign * 0.011,
    ).rotation.y = Math.PI / 2;
  }
  for (let j = 0; j < count; j++) {
    const a = (j * 2 * Math.PI) / count;
    if (index === 4 || index === 5) {
      const r = index === 4 ? 0.094 : 0.128,
        tilt = index === 4 ? 0.175 : 0;
      beam(0.039, a, r, a + tilt, 0.04);
      for (const s of [-1, 1])
        beam(
          r,
          a + tilt,
          0.213,
          a + tilt + s * (index === 4 ? 0.29 : 0.204),
          0.018,
        );
    } else if (index === 6) {
      const vent = mesh(
        face,
        new T.RingGeometry(0.162, 0.2, 9, 1, a, 0.33),
        metal,
        sign * 0.012,
      );
      vent.rotation.y = (sign * Math.PI) / 2;
    } else if (index === 7) {
      beam(0.038, a, 0.134, a + 0.31, 0.036);
      beam(0.134, a + 0.31, 0.21, a + 0.6, 0.021);
    } else if (index === 8) {
      beam(0.046, a, 0.205, a, 0.058);
      mesh(
        face,
        new T.CylinderGeometry(0.009, 0.009, 0.01, 10),
        carbon,
        sign * 0.015,
        0.164 * Math.cos(a),
        0.164 * Math.sin(a),
      ).rotation.z = Math.PI / 2;
    } else {
      for (const s of [-1, 1])
        beam(0.045, a, 0.213, a + s * 0.785, 0.012, s === 1 ? metal : accent);
    }
  }
  batchBody(face, face);
}

export function gearbox(parent: T.Group, preset: number) {
  const assembly = new T.Group();
  parent.add(assembly);
  assembly.position.set(0, 0.613, 1.602);
  const steel = mat(0xa3b5cd, 0.78, 0.24),
    hub = mat(0x262c38, 0.57, 0.36),
    brass = mat(0xf4b65a, 0.61, 0.29);
  box(assembly, hub, 0, -0.06, 0, 0.405, 0.047, 0.418, 0.014);
  const wheels: T.Mesh[] = [];
  for (const s of [-1, 1])
    mesh(
      assembly,
      new T.CylinderGeometry(0.018, 0.018, 0.424, 16),
      steel,
      s * 0.087,
      0.049,
      0,
    ).rotation.x = Math.PI / 2;
  transmissions[preset].speeds.forEach((speed, i) => {
    const z = (i - 3.5) * 0.047,
      driver = Math.round((36 * speed) / (speed + 49));
    for (const [side, teeth] of [
      [-1, driver],
      [1, 36 - driver],
    ]) {
      const pitch = (0.174 * teeth) / 36;
      const shape = new T.Shape();
      for (let j = 0; j < teeth; j++)
        for (const [t, h] of [
          [-0.5, -0.005],
          [-0.31, -0.005],
          [-0.18, 0.004],
          [0.18, 0.004],
          [0.31, -0.005],
        ]) {
          const a = ((j + t) * Math.PI * 2) / teeth,
            x = Math.cos(a) * (pitch + h),
            y = Math.sin(a) * (pitch + h);
          if (j === 0 && t === -0.5) shape.moveTo(x, y);
          else shape.lineTo(x, y);
        }
      shape.closePath();
      const bore = new T.Path();
      bore.absarc(0, 0, 0.019, 0, Math.PI * 2, true);
      shape.holes.push(bore);
      const gear = mesh(
        assembly,
        new T.ExtrudeGeometry(shape, { depth: 0.027, bevelEnabled: false }),
        i === preset * 2 + 1 ? brass : steel,
        side * 0.087,
        0.049,
        z - 0.0135,
      );
      gear.userData.speed = side === -1 ? 1 : -driver / teeth;
      gear.userData.phase = side === -1 ? 0 : Math.PI + Math.PI / teeth;
      wheels.push(gear);
    }
  });
  return (time: number) => {
    for (const g of wheels)
      g.rotation.z = g.userData.phase + time * g.userData.speed;
  };
}
