import * as T from "three";
import { mesh, box } from "./render";

// Span, element count, sweep, tip rise, midspan arch, plate height and rake.
const wings = [
  [1.0, 4, 0.137, 0.071, 0.108, 0.34, 0.19],
  [0.984, 3, -0.053, 0.112, -0.054, 0.263, 0.08],
  [0.94, 5, 0.06, 0.155, 0.021, 0.402, 0.255],
  [1.008, 3, 0.18, 0.032, 0.084, 0.229, 0.145],
  [0.965, 5, -0.076, 0.039, 0.129, 0.365, 0.026],
  [0.987, 4, 0.093, 0.126, -0.03, 0.351, 0.17],
  [1.01, 3, 0.032, 0.064, 0.138, 0.317, 0.239],
  [0.973, 4, -0.018, 0.095, 0.096, 0.366, 0.105],
  [0.952, 4, 0.163, 0.179, -0.049, 0.432, 0.21],
  [0.93, 3, 0.195, 0.024, 0.015, 0.196, 0.114],
];
export function aero(
  group: T.Group,
  id: number,
  detail: boolean,
  main: T.Material,
  accent: T.Material,
  carbon: T.Material,
) {
  const [span, count, sweep, rise, arch, height, rake] = wings[id];
  const slices = detail ? 32 : 10,
    ring = detail ? 14 : 8;
  // Each span station has a closed cambered section. The central roots bolt to the nose.
  for (const side of [-1, 1]) {
    for (let blade = 0; blade < count; blade++) {
      const pos: number[] = [],
        ix: number[] = [];
      const f = blade / (count - 1),
        root = blade === 0 ? 0 : 0.117;
      for (let i = 0; i <= slices; i++) {
        const t = i / slices,
          x = root + (span - root) * t;
        const wave = Math.sin(Math.PI * t);
        const chord =
          (blade === 0 ? 0.202 : 0.382 / (count - 1)) *
          (1 + 0.19 * wave - 0.14 * t);
        const z = -0.212 + sweep * (t * t - 0.27) + f * 0.404;
        const y =
          0.108 +
          f * (0.115 + count * 0.015) +
          rise * t * t * (0.28 + 0.72 * f) +
          wave * arch * (0.24 + 0.76 * f);
        for (let j = 0; j < ring; j++) {
          const a = (2 * Math.PI * j) / ring,
            u = Math.cos(a);
          pos.push(
            side * x,
            y +
              0.016 * Math.sin(a) +
              chord * (u * (0.08 + 0.17 * f) - 0.051 * (1 - u * u)),
            z + chord * u * 0.5,
          );
          if (i) {
            const k = i * ring + j,
              l = i * ring + ((j + 1) % ring);
            if (side > 0) ix.push(k - ring, k, l, k - ring, l, l - ring);
            else ix.push(k - ring, l, k, k - ring, l - ring, l);
          }
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      mesh(
        group,
        g,
        blade === count - 1 ? main : blade === 1 ? accent : carbon,
      );
    }
    // Swept, notched or rounded vertical wing tips.
    const tip = sweep * 0.73,
      front = tip - 0.32,
      rear = tip + 0.294;
    const plate = new T.Shape();
    plate.moveTo(front, 0.082);
    plate.lineTo(rear, 0.082);
    if (id % 3 === 0) plate.lineTo(rear - 0.088, 0.151);
    plate.lineTo(rear + 0.014, height + 0.09);
    if (id % 3 === 1)
      plate.quadraticCurveTo(front + 0.082, height + 0.145, front, 0.134);
    else if (id % 3 === 2) {
      plate.lineTo(front + rake, height + 0.061);
      plate.lineTo(front + 0.035, 0.208);
    } else {
      plate.lineTo(front + rake, height * 0.81 + 0.09);
      plate.lineTo(front, 0.16);
    }
    plate.closePath();
    const wall = new T.ExtrudeGeometry(plate, {
      depth: 0.027,
      bevelEnabled: detail,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    mesh(
      group,
      wall,
      id === 8 ? carbon : main,
      side * span + 0.0135,
    ).rotation.y = -Math.PI / 2;
    const fins = [1, 0, 2, 1, 2, 1, 0, 2, 2, 0][id];
    for (let j = 0; j < fins; j++) {
      box(
        group,
        j ? carbon : accent,
        side * (span + 0.024),
        0.149 + j * 0.078,
        tip + 0.048,
        0.086,
        0.014,
        0.267,
        0.005,
      ).rotation.x = -0.26;
    }
    if (detail)
      for (let j = 0; j < 2; j++) {
        const t = 0.24 + j * 0.45,
          h =
            0.115 +
            count * 0.015 +
            rise * t * t * 0.72 +
            Math.sin(Math.PI * t) * arch * 0.76;
        box(
          group,
          carbon,
          side * (0.117 + (span - 0.117) * t),
          0.112 +
            h * 0.5 +
            rise * t * t * 0.28 +
            Math.sin(Math.PI * t) * arch * 0.24,
          sweep * (t * t - 0.27),
          0.012,
          0.026,
          Math.hypot(h, 0.405),
        ).rotation.x = -Math.atan2(h, 0.405);
      }
  }
}
