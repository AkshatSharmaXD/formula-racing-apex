import * as T from "three";
import { mesh, box, mat } from "./render";
import type { Config } from "./data";

// Project the graphics in shell space so the paint remains attached under steering and damage.
export function coat(
  base: T.MeshStandardMaterial,
  accent: string,
  style: number,
) {
  if (!style) return base;
  const paint = base.clone();
  paint.customProgramCacheKey = () => "apexShell";
  paint.onBeforeCompile = (s) => {
    s.uniforms.apexStyle = { value: style };
    s.uniforms.apexInk = { value: new T.Color(accent) };
    s.vertexShader =
      "varying vec3 shellPoint;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nshellPoint=position;",
      );
    s.fragmentShader =
      "varying vec3 shellPoint; uniform float apexStyle; uniform vec3 apexInk;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 float x=abs(shellPoint.x), y=shellPoint.y,z=shellPoint.z;
 float lane=x+.45*y;
 float u=z+1.45*y+.7*x;
 float mask=0.;
 if(apexStyle<1.5)mask=1.-smoothstep(.028,.033,abs(mod(lane,.27)-.135));
 else if(apexStyle<2.5)mask=step(.65,fract((z-1.8*x+.45*y)*1.7));
 else if(apexStyle<3.5)mask=mod(floor(z*8.)+floor((x+y)*8.),2.)*step(.45,fract(u*.5));
 else if(apexStyle<4.5)mask=step(.58,y-.19*x+.15*z);
 else mask=step(.72,fract(1.24*u+abs(fract(2.*lane)-.5)*1.85));
 diffuseColor.rgb=mix(diffuseColor.rgb,apexInk,mask);
 `,
      );
  };
  return paint;
}
type Pt = [number, number, number];
function rail(
  group: T.Group,
  material: T.Material,
  points: Pt[],
  radius: number,
) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  mesh(group, new T.TubeGeometry(path, 24, radius, 6), material);
}
function blade(
  group: T.Group,
  material: T.Material,
  outline: number[][],
  x: number,
  d: number,
) {
  const shape = new T.Shape(outline.map(([z, y]) => new T.Vector2(z, y)));
  const geo = new T.ExtrudeGeometry(shape, {
    depth: d,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 2,
  });
  mesh(group, geo, material, x + d / 2).rotation.y = -Math.PI / 2;
}
export function floor(
  body: T.Group,
  c: Config,
  carbon: T.Material,
  accent: T.Material,
  detail: boolean,
) {
  const graphite = mat(0x161d26, 0.51, 0.38);
  const mode = c.diffuser;
  const depth = [0.52, 0.78, 0.74, 0.72, 0.62, 0.83][mode],
    rise = [0.11, 0.16, 0.225, 0.2, 0.145, 0.24][mode];
  const end = 2.16 + depth * 0.22,
    start = end - depth,
    n = [6, 8, 6, 4, 10, 8][mode];
  const height = (t: number) => 0.112 + rise * t * t;
  for (let j = 0; j < 6; j++) {
    const a = j / 6,
      b = (j + 1) / 6;
    const dy = height(b) - height(a);
    box(
      body,
      graphite,
      0,
      (height(a) + height(b)) / 2,
      start + (depth * (a + b)) / 2,
      1.18,
      0.024,
      Math.hypot(depth / 6, dy) + 0.005,
    ).rotation.x = -Math.atan2(dy, depth / 6);
  }
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * 1.16;
    const h = height(1) - (mode === 4 && i % 2 ? 0.067 : 0);
    const z = end - (mode === 4 && i % 2 ? 0.08 : 0);
    blade(
      body,
      carbon,
      [
        [start, 0.113],
        [start + depth * 0.45, height(0.45)],
        [z, h],
        [z - 0.02, 0.052],
        [start, 0.072],
      ],
      x,
      mode === 3 ? 0.046 : 0.017,
    );
    if (detail)
      rail(
        body,
        accent,
        [
          [x, 0.06, z - 0.016],
          [x, h * 0.66, z - 0.004],
          [x, h, z],
        ],
        0.005,
      );
  }
  if (mode === 5)
    box(body, carbon, 0, 0.19, end - 0.175, 1.17, 0.02, 0.36).rotation.x =
      -0.14;
  if (mode === 3)
    box(body, graphite, 0, 0.14, end - 0.3, 0.13, 0.14, 0.6, 0.03);
}
export function fairing(
  lid: T.Group,
  c: Config,
  rows: number[][],
  paint: T.Material,
  accent: T.Material,
  dark: T.Material,
  steel: T.Material,
) {
  const at = (z: number) => {
    const i = rows.findIndex((r) => r[0] >= z);
    const a = rows[i - 1],
      b = rows[i],
      t = (z - a[0]) / (b[0] - a[0]);
    return a.map((x, j) => T.MathUtils.lerp(x, b[j], t));
  };
  const surface = (z: number, s: number, f: number): Pt => {
    const [, w, y, h] = at(z);
    return [
      s * w * f,
      y + h * Math.pow(1 - Math.pow(f, 2 / 0.55), 0.55 / 2),
      z,
    ];
  };
  for (const side of [-1, 1]) {
    const line = [0.57, 0.69, 0.88, 1.1, 1.32, 1.49, 1.71, 1.86];
    rail(
      lid,
      dark,
      line.map((z) => surface(z, side, 0.68)),
      0.009,
    );
    rail(
      lid,
      accent,
      line.map((z) => surface(z, side, 0.61)),
      0.005,
    );
    for (const z of [0.65, 0.95, 1.32, 1.61]) {
      const p = surface(z, side, 0.68);
      mesh(lid, new T.SphereGeometry(0.012, 8, 6), steel, ...p);
    }
    if (c.cover === 0 || c.cover === 3 || c.cover === 4) {
      for (let i = 0; i < 5; i++) {
        const z = 0.78 + i * 0.078;
        rail(
          lid,
          dark,
          [0.75, 0.82, 0.91, 0.97].map((f) =>
            surface(z + 0.13 * (f - 0.75), side, f),
          ),
          0.016,
        );
      }
    }
  }
  if (!c.fin) return;
  const twin = c.fin === 2;
  for (const side of twin ? [-1, 1] : [0]) {
    const x = side * Math.min(0.145, rows[1][1] * 0.57);
    const top = Math.max(...rows.map((r) => r[2] + r[3]));
    const profiles: number[][][] = [
      [],
      [
        [0.59, top - 0.04],
        [0.83, top + 0.08],
        [1.69, top + 0.1],
        [1.8, 0.83],
      ],
      [
        [0.65, top - 0.04],
        [1.13, top + 0.14],
        [1.52, top + 0.02],
        [1.62, 0.79],
      ],
      [
        [0.57, top - 0.03],
        [0.93, top + 0.054],
        [1.4, top - 0.09],
        [1.85, 0.72],
      ],
      [
        [0.62, top - 0.04],
        [0.81, top + 0.13],
        [1.13, top + 0.12],
        [1.21, top + 0.04],
        [1.57, top + 0.04],
        [1.75, 0.77],
      ],
      [
        [0.62, top - 0.05],
        [1.43, top + 0.17],
        [1.78, 0.79],
      ],
    ];
    const tip = profiles[c.fin];
    blade(
      lid,
      c.fin === 4 ? dark : paint,
      [[0.59, 0.65], ...tip, [1.44, 0.63]],
      x,
      0.023,
    );
    for (let i = 1; i < tip.length; i++) {
      const [z, y] = tip[i - 1],
        [q, h] = tip[i];
      rail(
        lid,
        accent,
        [
          [x, y, z],
          [x, (y + h) / 2, (z + q) / 2],
          [x, h, q],
        ],
        0.014,
      );
    }
  }
}
