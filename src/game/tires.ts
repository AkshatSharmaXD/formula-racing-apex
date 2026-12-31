import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mesh } from "./render";

// The rim bead and rolling radius are shared. Mold width, shoulders and drainage differ.
export function molds(
  wheel: T.Group,
  width: number,
  rubber: T.Material,
  channel: T.Material,
) {
  for (let i = 0; i < 5; i++) {
    const shoulder = [0.42, 0.36, 0.31, 0.33, 0.39][i];
    const section = [
      [0.219, -0.5],
      [0.31, -0.5],
      [0.349, -0.475],
      [0.36, -shoulder],
      [0.36, shoulder],
      [0.349, 0.475],
      [0.31, 0.5],
      [0.219, 0.5],
      [0.219, -0.5],
    ];
    const group = new T.Group();
    group.name = "mold" + i;
    wheel.add(group);
    mesh(
      group,
      new T.LatheGeometry(
        section.map(([r, w]) => new T.Vector2(r, w * width)),
        64,
      ),
      rubber,
    ).rotation.z = Math.PI / 2;
    if (i < 3) continue;
    const cuts: T.BufferGeometry[] = [];
    const full = i === 3;
    for (const x of full ? [-0.28, -0.095, 0.095, 0.28] : [-0.17, 0.17])
      cuts.push(
        new T.TorusGeometry(0.359, full ? 0.007 : 0.004, 5, 64)
          .rotateY(Math.PI / 2)
          .translate(x * width, 0, 0),
      );
    const count = full ? 38 : 23;
    for (let j = 0; j < count; j++)
      for (const side of [-1, 1]) {
        const a = (j * Math.PI * 2) / count;
        cuts.push(
          new T.BoxGeometry(width * 0.42, 0.007, full ? 0.016 : 0.009)
            .rotateY(side * (full ? 0.35 : 0.53))
            .translate(side * width * 0.193, 0.36, 0)
            .rotateX(a),
        );
      }
    mesh(group, mergeGeometries(cuts), channel);
    cuts.forEach((g) => g.dispose());
  }
}
export function fit(wheel: T.Group, index: number) {
  wheel.scale.x = [1.055, 1, 0.975, 0.94, 0.99][index];
  for (const part of wheel.children) {
    if (part.name.startsWith("mold"))
      part.visible = part.name === "mold" + index;
    if (part.name === "innerRing") part.visible = index === 1 || index === 3;
  }
}

// Raised rubber blocks and recessed-looking grooves sit on the common rolling surface.
export function treadPattern(
  wheel: T.Group,
  width: number,
  style: number,
  channel: T.Material,
) {
  if (!style) return;
  const parts: T.BufferGeometry[] = [];
  const grooves =
    style === 1
      ? [-0.29, -0.095, 0.095, 0.29]
      : style === 4
        ? [-0.21, 0, 0.21]
        : [0];
  for (const x of grooves)
    parts.push(
      new T.TorusGeometry(0.359, 0.005, 6, 72)
        .rotateY(Math.PI / 2)
        .translate(x * width, 0, 0),
    );
  if (style !== 1) {
    const count = style === 4 ? 32 : 26;
    for (let i = 0; i < count; i++)
      for (const s of [-1, 1]) {
        const theta = (2 * Math.PI * i) / count;
        if (style === 4)
          parts.push(
            new T.BoxGeometry(0.377 * width, 0.008, 0.009)
              .translate(s * 0.186 * width, 0.359, 0)
              .rotateX(theta + s * 0.032),
          );
        else
          for (const angle of style === 3 ? [0.51, -0.51] : [0.68])
            parts.push(
              new T.BoxGeometry(width * 0.465, 0.008, 0.012)
                .rotateY(s * angle)
                .translate(s * 0.177 * width, 0.359, 0)
                .rotateX(theta),
            );
      }
  }
  mesh(wheel, mergeGeometries(parts), channel);
  parts.forEach((g) => g.dispose());
}

export function stripePattern(
  wheel: T.Group,
  edge: number,
  style: number,
  ink: T.Material,
  trim: T.Material,
) {
  const pieces: T.BufferGeometry[] = [];
  const count = style === 4 ? 22 : style === 5 ? 48 : 3;
  for (let j = 0; j < count; j++) {
    const arc = (2 * Math.PI) / count;
    const r = style === 5 ? (j % 2 ? 0.306 : 0.319) : 0.306;
    pieces.push(
      new T.RingGeometry(
        r,
        style === 5 ? r + 0.013 : 0.33,
        style === 6 ? 38 : 6,
        1,
        j * arc,
        arc * (style === 5 ? 1 : style === 4 ? 0.58 : 0.83),
      ),
    );
  }
  const geo = mergeGeometries(pieces);
  geo.rotateY((Math.sign(edge) * Math.PI) / 2);
  mesh(wheel, geo, style === 6 ? trim : ink, edge);
  pieces.forEach((g) => g.dispose());
}
