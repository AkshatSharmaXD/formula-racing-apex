import { colors, contrasts } from "./series";
import * as T from "three";
import { mat, mesh, box } from "./render";

// Shell, crown graphic, visor tint and edge piping, in team order.
const schemes = [
  ["#fbfbff", "#164cdb", "#ff8d13", "#05d8fa"],
  ["#bd0927", "#ffcb14", "#1665ad", "#faffef"],
  ["#111333", "#03ead6", "#ac50f7", "#f5f7ff"],
  ["#ff8100", "#101322", "#18aeed", "#ffe814"],
  ["#f0deff", "#7124ea", "#ff237c", "#16112c"],
  ["#19152d", "#ff2482", "#ec9438", "#efefff"],
  ["#1169e7", "#fcfdff", "#e93a27", "#62ffcc"],
  ["#055543", "#cbff34", "#1c91cb", "#fffeef"],
  ["#161923", "#c9d8e2", "#16e8c3", "#02dfae"],
  ["#ffda00", "#19172e", "#8430f3", "#ff4f13"],
];
export function driverHelmet(
  parent: T.Group,
  id: number,
  detail: boolean,
  skin = 0,
  glass = 0,
  identity?: { helmetColor: string; visorColor: string; helmetTrim: string },
) {
  const [original, graphic, , edge] = skin
    ? [colors[skin], contrasts[skin], "", "#ffffff"]
    : schemes[id];
  const base = (!skin && identity?.helmetColor) || original;
  const paint = (!skin && identity?.helmetTrim) || graphic;
  const tint = colors[glass] || identity?.visorColor || schemes[id][2];
  const root = new T.Group();
  parent.add(root);
  root.position.set(0, 0.806, 0.016);
  const enamel = mat(base, 0.34, 0.23),
    dark = mat(0x10121b, 0.39, 0.31);
  if (detail) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 512);
    const count = [4, 6, 3, 8, 5, 10, 2, 7, 12, 9][id];
    for (let i = 0; i < count; i++) {
      const a = (1024 * i) / count,
        w = 1024 / count;
      ctx.fillStyle = paint;
      ctx.beginPath();
      ctx.moveTo(a, 0);
      ctx.lineTo(a + w * 0.78, 0);
      ctx.lineTo(a + w * 0.84, 72);
      ctx.lineTo(a + w * (id % 2 ? 0.34 : 0.98), 193);
      ctx.lineTo(a + w * 0.2, 96);
      ctx.fill();
    }
    for (const [y, h, color] of [
      [64, 8, edge],
      [148, 11, edge],
      [164, 26, paint],
      [199, 7, "#121622"],
      [301, 13, edge],
      [320, 46, paint],
      [383, 8, edge],
    ] as const) {
      ctx.fillStyle = color;
      for (let i = 0; i < 1024; i++) {
        const phi = (i / 1024) * Math.PI * 2;
        const wave =
          Math.cos(phi * 2) * ((id % 3) + 1) * 6 +
          Math.sin(phi * count) * (id % 2 ? 7 : 2);
        ctx.fillRect(i, y + wave, 1, h);
      }
    }
    if (id % 3 === 0)
      for (let i = 0; i < 64; i++)
        for (let j = 0; j < 2; j++) {
          ctx.fillStyle = (i + j) % 2 ? "#111322" : "#fafaff";
          ctx.fillRect(i * 16, 327 + j * 16, 16, 16);
        }
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    enamel.color.set(0xffffff);
    enamel.map = tex;
  }
  const n = detail ? 64 : 16;
  mesh(root, new T.SphereGeometry(0.176, n, n / 2), enamel).scale.set(
    0.96,
    1,
    1.04,
  );
  box(
    root,
    mat(base, 0.34, 0.23),
    0,
    -0.087,
    -0.084,
    0.262,
    0.104,
    0.208,
    0.045,
  );
  const lens = mat(tint, 0.74, 0.11);
  lens.envMapIntensity = 1.65;
  for (const [r, w, h, m] of [
    [0.18, 2.98, 0.69, dark],
    [0.183, 2.84, 0.575, lens],
  ] as const) {
    const visor = mesh(
      root,
      new T.SphereGeometry(r, n, 12, 1.5 * Math.PI - w / 2, w, 1.49 - h / 2, h),
      m,
    );
    visor.scale.set(0.96, 1, 1.08);
  }
  if (detail) {
    for (const side of [-1, 1]) {
      for (const [radius, x, m] of [
        [0.029, 0.174, dark],
        [0.018, 0.183, mat(edge)],
        [0.009, 0.188, dark],
      ] as const)
        mesh(
          root,
          new T.CylinderGeometry(radius, radius, 0.011, 20),
          m,
          side * x,
          0.011,
          -0.011,
        ).rotation.z = Math.PI / 2;
      for (let k = 0; k < 3; k++)
        box(
          root,
          dark,
          side * (0.023 + 0.02 * k),
          -0.087,
          -0.189,
          0.012,
          0.027,
          0.008,
          0.003,
        ).rotation.z = -side * 0.24;
    }
    box(root, dark, 0, -0.126, -0.085, 0.255, 0.012, 0.215, 0.006);
    box(
      root,
      mat(edge),
      0,
      0.077,
      0.15,
      0.229,
      0.016,
      0.067,
      0.006,
    ).rotation.x = 0.27;
  }
  return root;
}
