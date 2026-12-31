import { coat, fairing, floor } from "./bodywork";
import { banks } from "./powertrain";
import { aero } from "./aero";
import { colors as seriesColors } from "./series";
import { driverHelmet } from "./helmet";
import { customRim, gearbox } from "./upgrades";
import { molds, fit, treadPattern, stripePattern } from "./tires";
import { batchBody, contact } from "./details";
import * as T from "three";
import { box, label, mat, mesh } from "./render";
import { install } from "./parts";
import { cars, livery, defaults, type Config } from "./data";
type P = [number, number, number];
export function vehicle(
  id: number,
  paint = 0,
  detail = true,
  num: number | string = cars[id].number,
  c: Config = defaults,
) {
  // Nose taper, inlet height, rear-wing pitch and louvre count.
  const [nose, inlet, pitch, vents] = [
    [0.14, 0.165, 0.24, 3],
    [0.099, 0.136, 0.16, 2],
    [0.173, 0.19, 0.32, 5],
    [0.142, 0.22, 0.2, 4],
    [0.186, 0.153, 0.35, 6],
    [0.116, 0.212, 0.19, 3],
    [0.174, 0.18, 0.29, 4],
    [0.2, 0.143, 0.39, 7],
    [0.145, 0.205, 0.26, 5],
    [0.085, 0.113, 0.135, 1],
  ][id];
  // Undercut, channel, slim and teardrop bodies share suspension hardpoints.
  const family = [0, 1, 2, 3, 1, 0, 3, 1, 2, 0][id];
  const width = [
    0.914, 0.978, 0.629, 0.936, 0.933, 0.878, 0.868, 0.99, 0.57, 0.821,
  ][id];
  const crest = [1.17, 1.08, 1.24, 1.11, 1.16, 1.09, 1.21, 1.135, 1.19, 1.13][
    id
  ];
  const spec = cars[id],
    root = new T.Group(),
    body = new T.Group(),
    wheels: T.Group[] = [],
    brakes: T.MeshStandardMaterial[] = [];
  root.add(body);
  const letters: T.MeshBasicMaterial[] = detail
    ? Array.from("PULSAR", (ch) => label(ch, "#ffffff", "", 128))
    : [];
  let fitted = -1;
  const applyTire = (color: string, index: number) => {
    if (index === fitted) return;
    fitted = index;
    letters.forEach((m) => m.color.set(seriesColors[c.lettering] || color));
    wheels.forEach((w) => fit(w, index));
  };

  const colors = livery(id, { ...c, paint });
  const main = mat(
      colors.paint,
      c.finish ? c.finish * 0.099 : 0.55,
      [0.195, 0.94, 0.71, 0.54, 0.36, 0.13, 0.54, 0.39, 0.28, 0.17, 0.065][
        c.finish
      ],
    ),
    accent = mat(colors.accent, 0.25, 0.23),
    carbon = mat(0x101319, 0.55, 0.38),
    steel = mat(0x727884, 0.8, 0.27),
    rubber = mat(0x101116, 0.04, 0.64),
    black = mat(0x050608),
    gold = mat(0xffba09),
    stripeColor = new T.MeshBasicMaterial({ color: 0xffffff }),
    rim = c.rimTint
      ? mat(seriesColors[c.rimTint], 0.68, 0.21)
      : c.rim === 3
        ? main
        : c.rim === 0
          ? carbon
          : mat(
              [
                0, 0xe9f0ff, 0xffad23, 0, 0x84deff, 0xcf7844, 0xb6c4df,
                0x38ebca, 0xffffff, 0xad78ff,
              ][c.rim],
              0.55,
              0.22,
            );
  function b(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) {
    return box(body, m, x, y, z, w, h, d, detail ? r : 0);
  }
  function rod(m: T.Material, a: P, c: P, r = 0.017) {
    const u = new T.Vector3(...a),
      v = new T.Vector3(...c),
      o = mesh(body, new T.CylinderGeometry(r, r, u.distanceTo(v), 8), m);
    o.position.lerpVectors(u, v, 0.5);
    o.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      v.sub(u).normalize(),
    );
    return o;
  }
  const painted = coat(main, colors.accent, c.pattern);
  function shell(m: T.Material, rows: number[][], offset = 0) {
    const g = new T.BufferGeometry(),
      pts: number[] = [],
      ix: number[] = [],
      n = detail ? 32 : 10;
    rows.forEach(([z, w, y, h, x = offset], i) => {
      for (let j = 0; j < n; j++) {
        const a = (j * 2 * Math.PI) / n,
          p = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), 0.55);
        pts.push(x + w * p(Math.cos(a)), y + h * p(Math.sin(a)), z);
        if (i) {
          const k = i * n + j,
            l = i * n + ((j + 1) % n);
          ix.push(k - n, l - n, k, k, l - n, l);
        }
      }
    });
    g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    return mesh(body, g, m === main ? painted : m);
  }
  const logo = label((c.teamName ? c.teamName : spec.name).toUpperCase()),
    number = label(
      String(detail && c.raceNumber ? c.raceNumber : num),
      "#fff",
      "",
      512,
      "#0a0d16",
    );
  function decal(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rot: number,
    tilt = 0,
  ) {
    const o = mesh(body, new T.PlaneGeometry(w, h), m, x, y, z);
    o.rotation.set(tilt, rot, 0, "YXZ");
    o.castShadow = false;
    return o;
  }
  // Blend the keel into the lower chassis, behind the sidepod undercut.
  const waist = width * [0.62, 0.72, 0.65, 0.68, 0.55, 0.71, 0.66][c.kit];
  shell(mat(0x060910, 0.08, 0.87), [
    [-0.83, 0.19, 0.29, 0.016],
    [-0.58, 0.268, 0.238, 0.112],
    [-0.21, waist * 0.86, 0.218, 0.102],
    [0.31, waist, 0.2, 0.095],
    [0.84, waist * 0.93, 0.18, 0.075],
    [1.24, 0.36, 0.171, 0.068],
    [1.57, 0.315, 0.161, 0.058],
    [1.82, 0.23, 0.169, 0.025],
  ]);
  floor(body, c, carbon, accent, detail);
  shell(main, [
    [-2.77, 0.002, 0.2, 0.01],
    [-2.7, nose * [0.86, 1.37, 0.68, 1.06][family], 0.214, 0.08],
    [-2.38, nose, 0.29, 0.096],
    [-1.52, [0.177, 0.244, 0.151, 0.214][family], 0.455, 0.13],
    [-0.78, 0.29, 0.47, 0.195],
    [-0.37, 0.335, 0.42, 0.23],
    [0.62, 0.36, 0.39, 0.21],
    [1.94, 0.15, 0.328, 0.105],
    [2.02, 0, 0.31, 0],
  ]);
  // Airbox width, crown height, cover width, tail height, duct count, engine bank spacing.
  const [neck, roof, hip, tail, ducts, bank] = [
    [0.241, 1.155, 0.293, 0.864, 1, 0.19],
    [0.312, 1.088, 0.355, 0.825, 2, 0.224],
    [0.193, 1.237, 0.274, 0.951, 1, 0.177],
    [0.295, 1.129, 0.336, 0.786, 3, 0.203],
    [0.265, 1.203, 0.319, 0.986, 2, 0.206],
    [0.207, 1.193, 0.284, 0.808, 1, 0.182],
    [0.32, 1.123, 0.38, 0.861, 2, 0.232],
    [0.343, 1.071, 0.394, 0.907, 3, 0.241],
    [0.186, 1.257, 0.276, 1.003, 1, 0.172],
    [0.272, 1.097, 0.314, 0.786, 2, 0.192],
  ][id];
  const shoulder = [0.55, neck, (roof + 0.305) / 2, (roof - 0.305) / 2];
  shell(main, [
    [0.204, 0.169, 0.626, 0.197],
    [0.331, neck, (roof + 0.341) / 2, (roof - 0.341) / 2],
    shoulder,
  ]);
  const portWidth = (neck * 1.72) / ducts,
    portHeight = roof - 0.935;
  for (let index = 0; index < ducts; index++) {
    const x = (index - (ducts - 1) / 2) * portWidth;
    const h = (ducts === 3 && index !== 1 ? 0.71 : 1) * portHeight;
    const y = roof - 0.039 - h * 0.5;
    const round = Math.min(portWidth, h) * 0.31;
    b(accent, x, y, 0.282, portWidth * 0.99, h + 0.024, 0.132, round);
    b(
      black,
      x,
      y,
      0.204,
      portWidth * 0.8,
      h * 0.81,
      0.046,
      Math.min(0.022, round),
    );
    if (detail)
      for (let j = -1; j < 2; j++)
        b(carbon, x + j * 0.189 * portWidth, y, 0.179, 0.007, h * 0.72, 0.007);
  }
  // A central roll camera sits above the air intake.
  b(carbon, 0, roof + 0.026, 0.411, 0.034, 0.073, 0.069);
  b(id % 2 ? accent : main, 0, roof + 0.062, 0.412, 0.225, 0.047, 0.063, 0.014);
  b(black, 0, roof + 0.062, 0.377, 0.077, 0.032, 0.019, 0.006);
  const engineBay = new T.Group();
  body.add(engineBay);
  engineBay.visible = false;
  const ignition = new T.Group();
  engineBay.add(ignition);
  const cover = new T.Group(),
    lid = new T.Group();
  cover.position.set(0, 0.66, 1.92);
  lid.position.copy(cover.position).negate();
  body.add(cover);
  cover.add(lid);
  const cowling = [
    shoulder,
    [0.69, c.motor ? 0.473 : hip, 0.675, c.motor ? 0.531 : roof - 0.675],
    [
      1.1,
      c.motor ? 0.537 : hip * (family === 2 ? 0.956 : 1.01),
      0.64,
      c.motor ? 0.57 : roof - 0.64 - [0.087, 0.078, 0.118, 0.135][family],
    ],
    [
      1.49,
      c.motor ? 0.435 : hip * 0.835,
      0.563,
      c.motor ? 0.511 : tail - 0.563,
    ],
    [1.94, 0.073, 0.47, 0.19],
    [2.05, 0, 0.42, 0],
  ];
  const skin = c.cover === 3 ? carbon : main;
  if (c.cover === 3 || c.cover === 4) {
    cowling[2][3] += c.cover === 3 ? 0.082 : -0.057;
    cowling[3][1] *= c.cover === 3 ? 0.85 : 1.19;
    cowling[3][3] += c.cover === 3 ? 0.071 : -0.045;
  }
  lid.add(shell(skin, cowling));
  if (detail) fairing(lid, c, cowling, main, accent, carbon, steel);
  for (const side of [-1, 1]) {
    const at = (z: number) => {
      const i = cowling.findIndex((row) => row[0] >= z);
      const [p, w, y, h] = cowling[i - 1],
        [q, W, Y, H] = cowling[i],
        t = (z - p) / (q - p);
      return { width: w + (W - w) * t, top: y + h + (Y + H - y - h) * t };
    };
    if (c.cover === 1 || c.cover === 5) {
      const count = c.cover === 1 ? 8 : 14;
      for (let j = 0; j < count; j++) {
        const z = 0.737 + j * (0.62 / count),
          { width } = at(z);
        box(
          lid,
          carbon,
          side * (width - 0.009),
          0.693,
          z,
          0.037,
          0.188,
          c.cover === 1 ? 0.052 : 0.029,
          0.006,
        ).rotation.x = 0.33;
        if (c.cover === 1)
          box(
            lid,
            accent,
            side * (width + 0.009),
            0.706,
            z + 0.019,
            0.012,
            0.158,
            0.01,
          ).rotation.x = 0.33;
      }
      if (c.cover === 5)
        for (let j = 0; j < 5; j++) {
          const path = new T.CatmullRomCurve3(
            [0.71, 0.87, 1.1, 1.335].map(
              (z) =>
                new T.Vector3(
                  side * (at(z).width + 0.013),
                  0.616 + 0.04 * j,
                  z,
                ),
            ),
          );
          mesh(lid, new T.TubeGeometry(path, 12, 0.006, 6), steel);
        }
    } else if (c.cover === 2) {
      const x = side * (at(0.76).width - 0.033),
        y = at(0.76).top - 0.147;
      lid.add(
        shell(main, [
          [0.724, 0.101, y, 0.105, x],
          [0.91, 0.116, y - 0.021, 0.126, x],
          [1.24, 0.089, y - 0.153, 0.085, x * 0.77],
          [1.42, 0, y - 0.265, 0, x * 0.64],
        ]),
      );
      box(lid, black, x, y, 0.721, 0.164, 0.154, 0.035, 0.017);
      box(lid, accent, x, y + 0.084, 0.717, 0.194, 0.026, 0.08, 0.011);
    } else if (c.cover === 3 || c.cover === 4) {
      const path = new T.CatmullRomCurve3(
        [0.64, 0.78, 1.1, 1.32, 1.49, 1.7].map((z) => {
          const { width, top } = at(z);
          return new T.Vector3(
            side * width * (c.cover === 3 ? 0.46 : 0.88),
            top - (c.cover === 3 ? 0.004 : 0.088),
            z,
          );
        }),
      );
      mesh(
        lid,
        new T.TubeGeometry(path, 24, c.cover === 3 ? 0.022 : 0.056, 10),
        c.cover === 3 ? main : accent,
      );
    }
  }
  if (!c.fin) {
    const ridge = new T.Shape();
    ridge.moveTo(0.52, 0.81);
    ridge.lineTo(0.59, roof - 0.035);
    ridge.lineTo(
      [0.96, 0.66, 1.52, 0.78][family],
      Math.max(crest, roof + 0.03),
    );
    ridge.lineTo(
      [1.84, 1.57, 1.78, 1.88][family],
      [0.82, 0.731, 1.05, 0.68][family],
    );
    ridge.lineTo(1.62, 0.56);
    ridge.closePath();
    mesh(
      lid,
      new T.ExtrudeGeometry(ridge, { depth: 0.036, bevelEnabled: false }),
      family === 2 ? carbon : accent,
      0.018,
    ).rotation.y = -Math.PI / 2;
  }
  if (detail) {
    box(engineBay, black, 0, 0.502, 1.149, hip * 1.88, 0.063, 1.192, 0.03);
    box(engineBay, carbon, 0, 0.539, 1.538, 0.412, 0.141, 0.247, 0.035);
    for (const side of [-1, 1]) {
      mesh(
        engineBay,
        new T.CylinderGeometry(0.052, 0.045, 0.216, 18),
        steel,
        side * 0.15,
        0.54,
        1.51,
      ).rotation.x = Math.PI / 2;
      for (let j = 0; j < 5; j++)
        box(
          engineBay,
          steel,
          side * 0.186,
          0.62,
          1.448 + 0.033 * j,
          0.038,
          0.019,
          0.012,
        );
    }
    box(engineBay, carbon, 0, 0.644, 1.04, 0.344, 0.175, 0.905, 0.024);
    for (const side of [-1, 1]) {
      const cylinders = banks[c.motor];
      const rail = mat([0x9faeb8, 0x16d2c6, 0xff3f33][c.injection], 0.55, 0.3);
      const jacket = mat([0x252733, 0x2876e5, 0x8722de][c.cooling], 0.38, 0.34);
      const coil = [gold, steel, accent][c.ignition];
      const manifold = mat(
        [0xc07a46, 0xb6d5ee, 0x826ee5][c.exhaust],
        0.73,
        0.25,
      );
      const x = side * 0.19;
      box(
        engineBay,
        rail,
        x,
        0.84,
        0.95,
        0.029,
        0.026 + c.injection * 0.006,
        0.62,
        0.006,
      );
      // Water jackets and coolant supply lines sit outside the cylinder banks.
      const outer = side * (c.motor ? 0.442 : 0.304);
      box(engineBay, jacket, outer, 0.717, 0.963, 0.074, 0.126, 0.548, 0.012);
      for (let n = 0; n < 10 + 4 * c.cooling; n++)
        box(
          engineBay,
          steel,
          outer,
          0.785,
          0.714 + (0.495 * n) / (9 + 4 * c.cooling),
          0.074,
          0.018,
          0.009,
        );
      for (let n = 0; n <= c.cooling; n++) {
        const path = new T.CatmullRomCurve3([
          new T.Vector3(outer, 0.78, 0.716 + n * 0.055),
          new T.Vector3(outer, 0.85, 0.67 + n * 0.032),
          new T.Vector3(x, 0.855, 0.638 + n * 0.032),
          new T.Vector3(x, 0.778, 0.645 + n * 0.032),
        ]);
        mesh(engineBay, new T.TubeGeometry(path, 12, 0.01, 8), jacket);
      }
      if (side === 1) {
        box(engineBay, carbon, 0, 0.812, 0.612, 0.232, 0.082, 0.115, 0.012);
        box(
          engineBay,
          [steel, accent, gold][c.ecu],
          0,
          0.858,
          0.612,
          0.204,
          0.012,
          0.091,
        );
        for (let n = -4; n <= 4; n++)
          box(engineBay, black, n * 0.02, 0.87, 0.612, 0.009, 0.013, 0.083);
      }
      for (let j = 0; j < 12; j++)
        b(
          steel,
          side * (family === 2 ? 0.408 : 0.55),
          0.43,
          -0.24 + j * 0.038,
          family === 2 ? 0.18 : 0.34,
          0.19,
          0.013,
        ).rotation.z = side * 0.14;
      for (let j = 0; j < cylinders; j++) {
        const z = 0.722 + Math.min(0.178, 0.493 / (cylinders - 1)) * j;
        engineBay.add(
          rod(
            rail,
            [x, 0.84, z],
            [side * 0.138, 0.775, z],
            0.012 + c.injection * 0.003,
          ),
        );
        const lead = new T.CatmullRomCurve3([
          new T.Vector3(side * 0.086, 0.82, z),
          new T.Vector3(side * 0.05, 0.863, z),
          new T.Vector3(side * (0.025 + j * 0.007), 0.87, 0.68),
          new T.Vector3(side * 0.075, 0.837, 0.63),
        ]);
        mesh(
          side === -1 && j === 0 ? ignition : engineBay,
          new T.TubeGeometry(lead, 14, 0.006 + c.ignition * 0.001, 7),
          c.ignition === 2 ? accent : black,
        );
        if (c.intake) {
          const r = cylinders > 4 ? 0.036 : 0.045;
          const height = c.intake === 1 ? 0.066 : 0.113;
          mesh(
            engineBay,
            new T.CylinderGeometry(r, r * 0.65, height, 18),
            c.intake === 1 ? steel : gold,
            side * 0.14,
            0.85 + height / 2,
            z,
          );
          mesh(
            engineBay,
            new T.CylinderGeometry(r * 0.8, r * 0.8, 0.005, 18),
            black,
            side * 0.14,
            0.85 + height,
            z,
          );
        }
        const tube = new T.CatmullRomCurve3([
          new T.Vector3(side * 0.138, 0.74, z),
          new T.Vector3(side * bank, 0.69, z + 0.04),
          new T.Vector3(
            side * (bank + 0.012 + c.exhaust * 0.023),
            0.575,
            z + 0.12,
          ),
          new T.Vector3(side * 0.15, 0.53, 1.49),
        ]);
        mesh(
          engineBay,
          new T.TubeGeometry(tube, 14, 0.022 + c.exhaust * 0.003, 9),
          manifold,
        );
        const head = side === -1 && j === 0 ? ignition : engineBay;
        box(
          head,
          steel,
          side * 0.086,
          0.754,
          z,
          0.143,
          0.052,
          Math.min(0.145, 0.47 / (cylinders - 1)),
          0.012,
        );
        if (head === ignition) {
          mesh(
            head,
            new T.CylinderGeometry(0.033, 0.029, 0.129, 16),
            steel,
            -0.086,
            0.67,
            z,
          );
          mesh(
            engineBay,
            new T.CylinderGeometry(0.041, 0.041, 0.008, 16),
            black,
            -0.086,
            0.734,
            z,
          );
        }
        mesh(
          head,
          new T.CylinderGeometry(0.035, 0.035, 0.049, 6),
          coil,
          side * 0.086,
          0.797,
          z,
        );
      }
      engineBay.add(
        rod(
          main,
          [side * 0.151, 0.789, 0.662],
          [side * 0.151, 0.789, 1.342],
          0.012,
        ),
      );
      const z = 1.268 + 0.019 * (id % 5);
      // Aft compressor or twin charge coolers. Leave the first ignition coil clear for pit service.
      if (family === 0 || family === 2) {
        const x = side * (family === 0 ? 0.158 : 0.116);
        mesh(
          engineBay,
          new T.TorusGeometry(0.077, 0.028, 10, 24),
          steel,
          x,
          0.766,
          z,
        ).rotation.x = Math.PI / 2;
        mesh(
          engineBay,
          new T.CylinderGeometry(0.052, 0.052, 0.064, 20),
          black,
          x,
          0.758,
          z,
        );
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          box(
            engineBay,
            steel,
            x + 0.024 * Math.sin(a),
            0.793,
            z + 0.024 * Math.cos(a),
            0.009,
            0.011,
            0.048,
          ).rotation.y = a + 0.24;
        }
      } else {
        box(
          engineBay,
          steel,
          side * bank,
          0.733,
          1.073,
          0.117,
          0.114,
          0.607,
          0.019,
        );
        for (let k = 0; k < 11; k++)
          box(
            engineBay,
            carbon,
            side * bank,
            0.792,
            0.818 + 0.05 * k,
            0.119,
            0.012,
            0.021,
          );
      }
      const pipe = new T.CatmullRomCurve3([
        new T.Vector3(side * bank, 0.689, z),
        new T.Vector3(side * bank, 0.845, 1.18),
        new T.Vector3(side * 0.116, 0.872, 0.979),
        new T.Vector3(side * 0.074, 0.786, 0.922),
      ]);
      mesh(
        engineBay,
        new T.TubeGeometry(pipe, 16, 0.022, 8),
        family === 1 ? main : steel,
      );
    }
  }

  b(carbon, 0, 0.62, 0.01, 0.51, 0.136, 0.71, 0.06);
  const helmet = driverHelmet(body, id, detail, c.helmetSkin, c.visor, c);
  if (detail) {
    for (const side of [-1, 1]) {
      rod(
        main,
        [side * 0.193, 0.715, 0.09],
        [side * 0.159, 0.733, -0.264],
        0.049,
      );
      mesh(
        body,
        new T.SphereGeometry(0.054, 12, 10),
        black,
        side * 0.162,
        0.734,
        -0.267,
      );
    }
    b(carbon, 0, 0.756, -0.282, 0.345, 0.114, 0.044, 0.012);
  }
  const cockpitGuard = new T.Group();
  body.add(cockpitGuard);
  cockpitGuard.add(rod(carbon, [0, 0.63, -0.49], [0, 0.913, -0.385], 0.027));
  const halo = new T.CatmullRomCurve3(
    [
      [-0.314, 0.64, 0.34],
      [-0.305, 0.888, 0.04],
      [-0.22, 0.91, -0.3],
      [0, 0.916, -0.388],
      [0.22, 0.91, -0.3],
      [0.305, 0.888, 0.04],
      [0.314, 0.64, 0.34],
    ].map((p) => new T.Vector3(...p)),
  );
  mesh(cockpitGuard, new T.TubeGeometry(halo, 32, 0.032, 8), carbon);
  const frontWing = new T.Group();
  frontWing.position.set(0, 0, -2.44);
  body.add(frontWing);
  const mount = (o: T.Mesh) => {
    o.position.z += 2.44;
    frontWing.add(o);
  };
  aero(frontWing, id, detail, main, accent, carbon);
  for (const side of [-1, 1]) {
    box(frontWing, steel, side * 0.125, 0.183, 0.09, 0.064, 0.16, 0.14, 0.012);
    mesh(
      frontWing,
      new T.CylinderGeometry(0.033, 0.033, 0.04, 6),
      gold,
      side * 0.125,
      0.27,
      0.09,
    );
  }
  b(carbon, 0, 0.924, 2.08, 1.49, 0.1, 0.36, 0.03).rotation.x = -0.25;
  b(
    main,
    0,
    1.071,
    2.23,
    c.wing === 0 ? 1.26 : 1.5,
    0.163,
    0.058,
    0.015,
  ).rotation.x = -pitch;
  decal(logo, 0, 1.075, 2.19, 1.19, 0.148, Math.PI, pitch);
  if (!detail || !c.driver)
    decal(logo, 0, 1.082, 2.269, 1.19, 0.148, 0, -pitch);
  // Above the nose stripes, which would otherwise cover the digits.
  decal(number, 0, 0.505, -1.994, 0.71, 0.43, Math.PI, -1.344);
  if (id === 0)
    shell(mat(0xffca16), [
      [-2.776, 0.001, 0.2, 0.002],
      [-2.705, 0.126, 0.214, 0.086],
      [-2.5, 0.14, 0.267, 0.096],
      [-2.41, 0.144, 0.286, 0.099],
    ]);
  for (const s of [-1, 1]) {
    if (c.kit) {
      // Carry outboard add-ons on contoured lower pods, including narrow chassis.
      const span = [0, 0.87, 0.88, 0.83, 0.88, 0.93, 0.88][c.kit];
      const inner = waist * 0.72,
        mid = (inner + span) / 2,
        half = (span - inner) / 2;
      const support = c.kit === 2 || c.kit === 5;
      shell(c.kit === 3 ? carbon : main, [
        [-0.53, 0.005, 0.31, 0.005, s * waist],
        [-0.34, half * 0.96, 0.273, support ? 0.127 : 0.086, s * mid],
        [0.16, half, 0.24, 0.081, s * mid],
        [0.74, half, 0.208, 0.063, s * mid],
        [1.15, 0.06, 0.178, 0.036, s * 0.58],
        [1.28, 0, 0.171, 0, s * 0.47],
      ]);
      if (support)
        for (const z of [-0.28, 0.24])
          rod(carbon, [s * 0.75, 0.2, z], [s * 0.96, 0.42, z], 0.02);
    }
    if (c.kit === 3) {
      shell(
        carbon,
        [
          [-0.615, 0.083, 0.173, 0.046],
          [-0.488, 0.139, 0.187, 0.103],
          [0.399, 0.138, 0.159, 0.065],
          [1.196, 0.129, 0.205, 0.106],
          [1.255, 0.104, 0.206, 0.108],
        ],
        s * 0.848,
      );
      b(black, s * 0.848, 0.175, -0.6, 0.168, 0.092, 0.055, 0.02);
      b(accent, s * 0.957, 0.148, 0.278, 0.027, 0.051, 1.754, 0.009);
    } else if (c.kit === 4) {
      shell(
        main,
        [
          [-0.67, 0.024, 0.223, 0.015],
          [-0.434, 0.087, 0.224, 0.068],
          [0.62, 0.069, 0.166, 0.049],
          [1.19, 0.022, 0.166, 0.013],
        ],
        s * 0.866,
      );
      rod(accent, [s * 0.938, 0.232, -0.467], [s * 0.919, 0.167, 1.164], 0.014);
    } else if (c.kit === 5) {
      for (let j = 0; j < 3; j++)
        b(
          j === 2 ? accent : carbon,
          s * (0.844 + j * 0.055),
          0.286 + j * 0.061,
          -0.434,
          0.123,
          0.029,
          0.442,
          0.012,
        ).rotation.x = -0.415;
      for (let j = 0; j < 4; j++)
        b(
          j === 3 ? main : carbon,
          s * (0.755 + j * 0.071),
          0.234,
          0.923,
          0.021,
          0.239,
          0.541,
          0.01,
        ).rotation.y = 0.24 * s;
      b(main, s * 0.953, 0.15, 0.182, 0.124, 0.061, 1.561, 0.012);
    } else if (c.kit === 6) {
      for (const k of [-1, 1])
        shell(
          k === 1 ? main : carbon,
          [
            [-0.636, 0.02, 0.257 + 0.067 * k, 0.016],
            [-0.424, 0.119, 0.257 + 0.067 * k, 0.055],
            [0.332, 0.111, 0.223 + 0.061 * k, 0.052],
            [1.116, 0.066, 0.171 + 0.036 * k, 0.034],
            [1.225, 0, 0.173, 0],
          ],
          s * 0.894,
        );
      b(
        accent,
        s * 0.999,
        0.299,
        -0.041,
        0.025,
        0.028,
        0.739,
        0.009,
      ).rotation.x = 0.041;
    }
    const slim = family === 2,
      channel = family === 1;
    const span = (width - 0.252) * 0.5,
      x = s * (width - span);
    // The four cross-section schedules control the inlet shelf, waist and exit ramp.
    const sections = [
      [
        [-0.53, 0.54, 0.523, 0.072],
        [-0.4, 0.97, 0.49, 0.136],
        [-0.16, 1, 0.475, 0.165],
        [0.42, 1, 0.417, 0.174],
        [0.85, 0.79, 0.298, 0.121],
        [1.26, 0.44, 0.203, 0.067],
      ],
      [
        [-0.49, 0.64, 0.459, 0.115],
        [-0.35, 0.94, 0.427, 0.17],
        [-0.2, 1, 0.42, 0.184],
        [0.52, 1, 0.397, 0.182],
        [0.99, 0.95, 0.316, 0.155],
        [1.27, 0.68, 0.231, 0.092],
      ],
      [
        [-0.4, 0.67, 0.422, 0.145],
        [-0.325, 0.94, 0.423, 0.216],
        [-0.15, 1, 0.41, 0.241],
        [0.47, 1, 0.393, 0.228],
        [0.98, 0.925, 0.355, 0.169],
        [1.29, 0.75, 0.281, 0.126],
      ],
      [
        [-0.51, 0.62, 0.452, 0.123],
        [-0.36, 0.98, 0.44, 0.18],
        [-0.22, 1, 0.418, 0.218],
        [0.35, 1, 0.392, 0.194],
        [0.75, 0.68, 0.33, 0.14],
        [1.24, 0.33, 0.253, 0.098],
      ],
    ][family];
    const rows = sections.map(([z, w, y, h]) => [z, span * w, y, h]);
    shell(
      main,
      [
        ...rows,
        [1.47, 0.073, 0.2, 0.067, s * 0.443],
        [1.68, 0, 0.15, 0, s * 0.395],
      ],
      x,
    );
    const [z0, , y0] = rows[0];
    const intakeHeight = slim ? 0.293 : family === 0 ? 0.138 : inlet + 0.024;
    b(
      black,
      x,
      y0,
      z0,
      span * (slim ? 1.07 : 1.34),
      intakeHeight,
      0.078,
      0.035,
    );
    b(accent, x, y0 + intakeHeight / 2, z0, span * 1.53, 0.029, 0.1, 0.013);
    if (channel || slim) {
      const lip = rows.map(([z, w, y, h], i) => [
        z,
        (0.064 * w) / span,
        y + h - 0.014,
        i === 0 ? 0.015 : 0.065,
        s * (Math.abs(x) + w * 0.79),
      ]);
      shell(channel ? main : accent, lip);
    }
    if (slim) {
      b(carbon, s * 0.726, 0.166, 0.29, 0.339, 0.055, 1.44, 0.024);
      for (let i = 0; i < 3; i++)
        b(
          i === 2 ? accent : carbon,
          s * (0.648 + i * 0.093),
          0.234,
          -0.118,
          0.017,
          0.157,
          0.65,
          0.008,
        ).rotation.y = s * 0.111;
    }
    for (let j = 0; j < vents + 2; j++) {
      const k = j / (vents + 1),
        z = rows[2][0] + (rows[3][0] - rows[2][0]) * k;
      const top =
        (1 - k) * (rows[2][2] + rows[2][3]) + k * (rows[3][2] + rows[3][3]);
      b(
        carbon,
        x + s * 0.17 * span,
        top + 0.003,
        z,
        span * 0.77,
        0.013,
        0.032,
        0.004,
      ).rotation.y = 0.19 * s;
    }
    decal(
      logo,
      s * (width + 0.005),
      slim ? 0.398 : family === 0 ? 0.45 : 0.41,
      0.09,
      slim ? 0.603 : 0.709,
      0.152,
      (s * Math.PI) / 2,
    );
    const railY = family === 0 ? 0.377 : 0.309;
    rod(
      accent,
      [s * (width - 0.01), railY, -0.146],
      [s * (width - 0.01), railY - 0.049, 0.354],
      0.019,
    );
    if (family === 0 || slim) {
      rod(accent, [s * 0.118, 0.302, -2.56], [s * 0.158, 0.56, -1.52], 0.012);
      rod(accent, [s * 0.158, 0.56, -1.52], [s * 0.277, 0.624, -0.72], 0.012);
    }
    if (channel || (family === 3 && s === 1)) {
      const stripeWidth = channel ? 0.044 : 0.088;
      shell(
        accent,
        [
          [-2.69, stripeWidth * 0.6, 0.291, 0.009],
          [-2.38, stripeWidth, 0.39, 0.009],
          [-1.52, stripeWidth, 0.588, 0.009],
          [-0.78, stripeWidth, 0.666, 0.009],
          [-0.52, stripeWidth, 0.66, 0.008],
        ],
        s * (channel ? 0.062 : 0),
      );
    }
    b(carbon, s * 0.736, 0.839, 2.116, 0.037, 0.63, 0.47, 0.018);
    b(slim ? accent : main, s * 0.739, 1.013, 2.115, 0.044, 0.303, 0.48, 0.019);
    if (family === 1 || family === 0)
      b(accent, s * 0.739, 0.817, 2.115, 0.046, 0.042, 0.47, 0.009);
    if (slim || family === 3)
      b(main, s * 0.408, 0.812, 2.127, 0.649, 0.037, 0.227, 0.012).rotation.x =
        -pitch;
    decal(number, s * 0.766, 1, 2.115, 0.65, 0.203, (s * Math.PI) / 2);
    rod(carbon, [s * 0.121, 0.31, 1.86], [s * 0.13, 0.93, 2.048], 0.036);
    rod(carbon, [s * 0.29, 0.55, -0.55], [s * 0.536, 0.713, -0.43]);
    b(main, s * 0.537, 0.714, -0.439, 0.176, 0.075, 0.094, 0.023);
    for (const front of [true, false]) {
      const z = front ? -1.68 : 1.65,
        width = front ? 0.332 : 0.409;
      const wheel = new T.Group();
      wheel.position.set(s * 0.83, 0.36, z);
      wheels.push(wheel);
      root.add(wheel);
      for (const h of [0.235, 0.456])
        for (const dz of [-0.34, 0.42])
          rod(
            carbon,
            [s * 0.14, h - 0.035, z + dz],
            [s * 0.806, h - 0.039, z],
            0.021,
          );
      if (!detail) {
        mesh(
          wheel,
          new T.CylinderGeometry(0.36, 0.36, width, 48),
          rubber,
        ).rotation.z = Math.PI / 2;
        mesh(
          wheel,
          new T.CylinderGeometry(0.22, 0.22, width + 0.01, 32),
          carbon,
        ).rotation.z = Math.PI / 2;
        mesh(
          wheel,
          new T.TorusGeometry(0.297, 0.009, 5, 44),
          stripeColor,
          s * (width / 2 + 0.003),
        ).rotation.y = Math.PI / 2;
        continue;
      }
      molds(wheel, width, rubber, black);
      treadPattern(wheel, width, c.tread, black);
      const edge = s * (width / 2 + 0.002);
      function ring(m: T.Material, r: number, t: number, x = edge) {
        mesh(wheel, new T.TorusGeometry(r, t, 8, 64), m, x).rotation.y =
          Math.PI / 2;
      }
      if (c.line >= 4 && c.line <= 6)
        stripePattern(wheel, edge, c.line, stripeColor, accent);
      else if (c.line !== 3)
        ring(stripeColor, 0.316, c.line === 0 ? 0.015 : 0.009);
      if (c.line === 2 || c.line === 1 || c.line === 8) {
        ring(stripeColor, 0.247, 0.006);
        if (c.line === 1) wheel.children.at(-1)!.name = "innerRing";
      }

      // A torn carcass replaces the tread and sidewall, leaving the metal rim full size.
      for (const child of wheel.children) child.userData.rubber = true;
      const carcass = new T.LatheGeometry(
        [
          [0.221, -0.49],
          [0.247, -0.59],
          [0.259, -0.37],
          [0.259, 0.37],
          [0.247, 0.59],
          [0.221, 0.49],
          [0.221, -0.49],
        ].map(([r, y]) => new T.Vector2(r, y * width)),
        64,
      );
      const vertices = carcass.attributes.position;
      for (let i = 0; i < vertices.count; i++) {
        const theta = (Math.floor(i / 7) * Math.PI) / 32;
        if (i % 7 === 0 || i % 7 >= 5) continue;
        const bulge =
          1 +
          0.03 * Math.sin(theta * 13) +
          0.047 * Math.sin(theta * 21 + (i % 7));
        vertices.setXYZ(
          i,
          vertices.getX(i) * bulge,
          vertices.getY(i),
          vertices.getZ(i) * bulge,
        );
      }
      carcass.computeVertexNormals();
      const torn = mesh(wheel, carcass, rubber);
      torn.rotation.z = Math.PI / 2;
      torn.visible = false;
      torn.name = "carcass";
      ring(rim, 0.223, 0.012);
      ring(carbon, 0.204, 0.024);
      const brake = mat(0x3b3941, 0.72);
      brakes.push(brake);
      mesh(
        body,
        new T.CylinderGeometry(0.182, 0.182, 0.077, 32),
        brake,
        s * 0.824,
        0.36,
        z,
      ).rotation.z = Math.PI / 2;
      for (const [radius, depth, m, d] of [
        [0.116, 0.098, steel, 0.83],
        [0.066, 0.159, carbon, 0.84],
        [0.036, 0.231, steel, 0.865],
      ] as const) {
        mesh(
          body,
          new T.CylinderGeometry(radius, radius, depth, 24),
          m,
          s * d,
          0.36,
          z,
        ).rotation.z = Math.PI / 2;
      }
      b(gold, s * 0.825, 0.44, z + 0.11, 0.094, 0.139, 0.083, 0.019);
      if (c.rim >= 4) customRim(wheel, edge, c.rim, rim, carbon, accent);
      const spokes = [14, 5, 10, 12][c.rim] ?? 0;
      for (let j = 0; j < spokes; j++) {
        const a =
          (j * Math.PI * 2) / spokes + (c.rim === 3 && j % 2 ? 0.25 : 0);
        box(
          wheel,
          rim,
          edge * 0.97,
          0.12 * Math.cos(a),
          0.12 * Math.sin(a),
          0.034,
          0.19,
          [0.019, 0.043, 0.027, 0.019][c.rim],
        ).rotation.x = a + [0.17, 0, 0.34, 0][c.rim];
      }
      mesh(
        wheel,
        new T.CylinderGeometry(0.055, 0.055, width + 0.023, 12),
        steel,
      ).rotation.z = Math.PI / 2;
      ring(gold, 0.046, 0.006, edge * 1.07);
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 6; i++) {
          const a = (i - 2.5) * 0.176 + j * Math.PI;
          const o = mesh(
            wheel,
            new T.PlaneGeometry(0.16, 0.048),
            letters[i],
            edge,
            0.277 * Math.cos(a),
            -0.277 * Math.sin(a) * s,
          );
          o.userData.rubber = true;
          o.rotation.order = "YXZ";
          o.rotation.y = (s * Math.PI) / 2;
          o.rotation.z = -a;
        }
    }
  }
  if (detail && c.driver)
    decal(
      label(c.driver.toUpperCase()),
      0,
      1.081,
      2.276,
      1.22,
      0.145,
      0,
      -0.24,
    );
  b(
    new T.MeshBasicMaterial({ color: 0xff1730 }),
    0,
    0.33,
    2.021,
    0.105,
    0.118,
    0.04,
  );
  const flame = detail
    ? install(body, c, main, accent, carbon, id, engineBay)
    : new T.Group();
  for (const o of [...body.children]) {
    if (
      o instanceof T.Mesh &&
      o.position.z < -2.26 &&
      Math.abs(o.position.x) > 0.55
    )
      mount(o);
  }
  const spinGears = detail ? gearbox(engineBay, c.transmission) : undefined;
  batchBody(engineBay, helmet);
  batchBody(frontWing, helmet);
  batchBody(body, helmet);
  contact(root);
  return {
    root,
    body,
    cover,
    frontWing,
    ignition,
    engineBay,
    spinGears,
    wheels,
    helmet,
    cockpitGuard,
    brakes,
    stripeColor,
    flame,
    applyTire,
  };
}
