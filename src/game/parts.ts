import * as T from "three";
import { box, mesh, mat, label } from "./render";
import { fins, boosts, bodyKits, type Config } from "./data";
import { compounds } from "./strategy";

export const rimNames = [
  "Graphite mesh",
  "Silver star",
  "Gold turbine",
  "Team split",
  "Ice fork",
  "Bronze Y",
  "Carbon disc",
  "Helix",
  "White rally",
  "Violet lattice",
];
export const lineNames = [
  "Whitewall",
  "Compound",
  "Twin white",
  "None",
  "Dash ring",
  "Checkered",
  "Team arcs",
  "Ice blue",
  "Twin neon",
];
export const kitNames = bodyKits.map((k) => k.name);
export const treadNames = [
  "Factory",
  "Ribbed",
  "Chevron",
  "Cross cut",
  "Block",
];
export const coverNames = [
  "Factory",
  "Louvred",
  "Twin scoop",
  "Carbon spine",
  "Venturi",
  "Open mesh",
];
export const finNames = fins.map((f) => f.name);
import { banks, engineOptions } from "./powertrain";
export const motors = [...engineOptions[0].items];
export const nitroNames = ["None", "Single tank", "Twin tanks"];
export function lineColor(c: Config, tire: number) {
  return c.line === 1 || c.line === 4
    ? compounds[tire].color
    : c.line === 7
      ? "#56eaff"
      : c.line === 8
        ? "#ccff33"
        : "#ffffff";
}

export function install(
  body: T.Group,
  c: Config,
  paint: T.Material,
  trim: T.Material,
  dark: T.Material,
  id: number,
  engineBay: T.Group,
) {
  const chrome = mat(0xb9cbdf, 0.78, 0.19),
    bronze = mat(0xc6772e, 0.64, 0.22),
    black = mat(0x06070b, 0.21, 0.41);
  const gas = mat(boosts[c.boostType].color, 0.54, 0.16),
    valve = mat(0xeb273a, 0.41, 0.23);
  const flame = new T.Group();
  body.add(flame);
  flame.position.set(0, 0.52, 2.24);
  flame.visible = false;
  const nitro = label("N₂O");
  // The engine bank runs along the spine, aft of the air intake.
  for (const s of [-1, 1]) {
    const x = s * 0.28;
    if (c.motor) {
      for (const y of [0.645, 0.681, 0.717, 0.753])
        box(engineBay, chrome, s * 0.408, y, 1.021, 0.015, 0.009, 0.736);
      for (const z of [0.636, 0.885, 1.141, 1.39])
        mesh(
          engineBay,
          new T.CylinderGeometry(0.019, 0.019, 0.028, 6),
          chrome,
          s * 0.405,
          0.782,
          z,
        ).rotation.z = Math.PI / 2;

      box(engineBay, dark, x, 0.705, 1.02, 0.25, 0.22, 0.86, 0.05);
      const count = banks[c.motor],
        scale = 4 / count;
      for (let i = 0; i < count; i++) {
        const z = 0.74 + (i * 0.56) / (count - 1);
        if (c.motor !== 2) {
          const intake = mesh(
            engineBay,
            new T.CylinderGeometry(0.082 * scale, 0.057 * scale, 0.276, 20),
            chrome,
            x + s * 0.064,
            0.902,
            z,
          );
          intake.rotation.z = -s * 0.33;
          mesh(
            engineBay,
            new T.CylinderGeometry(0.064 * scale, 0.064 * scale, 0.011, 20),
            black,
            x + s * 0.109,
            1.033,
            z,
          ).rotation.z = -s * 0.33;
        } else {
          const pipe = new T.CatmullRomCurve3([
            new T.Vector3(x, 0.77, z),
            new T.Vector3(x + s * 0.173, 0.88, z),
            new T.Vector3(x + s * 0.183, 0.66, 1.32),
          ]);
          mesh(engineBay, new T.TubeGeometry(pipe, 10, 0.043, 8), bronze);
        }
      }
      if (c.motor === 2) {
        mesh(
          engineBay,
          new T.TorusGeometry(0.137, 0.056, 10, 26),
          chrome,
          s * 0.454,
          0.739,
          1.385,
        ).rotation.y = Math.PI / 2;
        mesh(
          engineBay,
          new T.CylinderGeometry(0.104, 0.104, 0.18, 16),
          dark,
          s * 0.427,
          0.739,
          1.385,
        ).rotation.z = Math.PI / 2;
        for (let j = 0; j < 9; j++) {
          const a = (j * Math.PI * 2) / 9;
          box(
            engineBay,
            chrome,
            s * 0.522,
            0.739 + 0.055 * Math.cos(a),
            1.385 + 0.055 * Math.sin(a),
            0.018,
            0.095,
            0.014,
          ).rotation.x = a + 0.25;
        }
      }
    }
    if (c.kit === 1) {
      box(body, paint, s * 0.854, 0.212, 0.405, 0.22, 0.183, 1.69, 0.075);
      box(body, trim, s * 0.962, 0.244, 0.38, 0.023, 0.049, 1.59, 0.011);
      for (let j = 0; j < 4; j++)
        box(
          body,
          dark,
          s * 0.811,
          0.308,
          0.645 + j * 0.116,
          0.148,
          0.057,
          0.083,
          0.021,
        ).rotation.x = 0.3;
      box(
        body,
        trim,
        s * 0.85,
        0.222,
        -2.48,
        0.37,
        0.047,
        0.44,
        0.016,
      ).rotation.x = -0.3;
    } else if (c.kit === 2) {
      for (let j = 0; j < 3; j++) {
        box(
          body,
          j === 2 ? trim : dark,
          s * (0.838 + j * 0.057),
          0.238 + j * 0.058,
          0.283,
          0.078,
          0.03,
          1.38,
          0.012,
        ).rotation.x = -0.16;
        box(
          body,
          j === 2 ? trim : paint,
          s * (0.692 + j * 0.088),
          0.254,
          -2.438,
          0.022,
          0.258,
          0.438,
          0.01,
        ).rotation.x = -0.19;
      }
      box(
        body,
        paint,
        s * 0.732,
        0.381,
        -0.484,
        0.1,
        0.58,
        0.436,
        0.029,
      ).rotation.z = s * 0.25;
    }
    if (c.wing === 2)
      box(
        body,
        trim,
        s * 0.43,
        1.22,
        2.23,
        0.84,
        0.044,
        0.184,
        0.012,
      ).rotation.x = -0.27;
    if (c.nitro === 2 || (c.nitro === 1 && s === -1)) {
      const a = s * 0.59;
      mesh(
        body,
        new T.CapsuleGeometry(0.105, 0.411, 6, 20),
        gas,
        a,
        0.641,
        0.685,
      ).rotation.x = Math.PI / 2;
      for (const z of [0.508, 0.862])
        mesh(
          body,
          new T.CylinderGeometry(0.114, 0.114, 0.041, 24),
          chrome,
          a,
          0.641,
          z,
        ).rotation.x = Math.PI / 2;
      mesh(
        body,
        new T.CylinderGeometry(0.044, 0.044, 0.107, 14),
        bronze,
        a,
        0.641,
        1.024,
      ).rotation.x = Math.PI / 2;
      box(body, valve, a, 0.69, 1.056, 0.105, 0.033, 0.036);
      mesh(
        body,
        new T.PlaneGeometry(0.272, 0.092),
        nitro,
        a + s * 0.107,
        0.641,
        0.684,
      ).rotation.y = (s * Math.PI) / 2;
      const line = new T.CatmullRomCurve3([
        new T.Vector3(a, 0.641, 1.08),
        new T.Vector3(a, 0.539, 1.185),
        new T.Vector3(s * 0.29, 0.49, 1.12),
      ]);
      mesh(body, new T.TubeGeometry(line, 14, 0.015, 8), black);
    }
  }
  // Matching exhaust tips and flame origins for single, twin and triple collectors.
  const [gap, radius, height] = [
    [0, 0.119, 0.568],
    [0.231, 0.083, 0.502],
    [0.147, 0.074, 0.535],
    [0.212, 0.065, 0.48],
    [0.272, 0.073, 0.542],
    [0, 0.104, 0.507],
    [0.283, 0.064, 0.477],
    [0.188, 0.069, 0.514],
    [0, 0.112, 0.601],
    [0.154, 0.077, 0.495],
  ][id];
  const exits =
    gap === 0 ? [0] : [3, 7].includes(id) ? [-gap, 0, gap] : [-gap, gap];
  for (const outlet of exits) {
    const y = height + (outlet === 0 && gap > 0 ? 0.115 : 0);
    const r = radius * (outlet === 0 && gap > 0 ? 1.33 : 1);

    mesh(
      body,
      new T.CylinderGeometry(r, r * 0.81, 0.49, 24),
      chrome,
      outlet,
      y,
      2,
    ).rotation.x = Math.PI / 2;
    mesh(
      body,
      new T.CylinderGeometry(r * 0.84, r * 0.84, 0.01, 24),
      black,
      outlet,
      y,
      2.246,
    ).rotation.x = Math.PI / 2;
    for (const hot of [false, true]) {
      const len = hot ? 0.72 : 1.34;
      const fire = mesh(
        flame,
        new T.LatheGeometry(
          [
            [0.074, -0.5],
            [0.083, -0.415],
            [0.058, -0.266],
            [0.073, -0.18],
            [0.052, -0.03],
            [0.061, 0.06],
            [0.033, 0.13],
            [0.038, 0.2],
            [0.003, 0.5],
          ].map(([x, y]) => new T.Vector2(x * (hot ? 0.85 : 1.35), y * len)),
          20,
        ),
        new T.MeshBasicMaterial({
          color: hot
            ? new T.Color(boosts[c.boostType].color).lerp(
                new T.Color(0xffffff),
                0.32,
              )
            : boosts[c.boostType].color,
          transparent: true,
          opacity: 0.92,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
        outlet,
        y - 0.52,
        len * 0.5,
      );
      fire.scale.x = fire.scale.z = r / 0.092;
      fire.rotation.x = Math.PI / 2;
      fire.castShadow = false;
    }
  }
  return flame;
}
