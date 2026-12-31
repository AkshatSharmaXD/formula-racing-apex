import * as T from "three";
import type { Route } from "./path";
import { mesh, mat, box } from "./render";

export function asphalt() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d")!,
    pixels = ctx.createImageData(512, 512);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const shade = 147 + Math.random() * 92 + Math.random() * 16;
    pixels.data.set([shade, shade, shade, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  for (let j = 0; j < 185; j++) {
    ctx.fillStyle = "rgba(24,30,40,.035)";
    ctx.fillRect(
      Math.random() * 512,
      Math.random() * 512,
      1 + Math.random() * 3,
      Math.random() * 86,
    );
  }
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

export function hills(s: T.Scene, r: Route, rand: () => number) {
  // Keep a flat safety margin around the track, then raise the surrounding terrain.
  const n = 128,
    step = 10,
    dist = new Float32Array((n + 1) ** 2).fill(1000),
    inside = new Float32Array(dist.length);
  for (let i = 0; i < r.length; i += 6) {
    const v = r.points[i],
      u = (v.x - 170) / step + n / 2,
      w = v.z / step + n / 2;
    for (let x = Math.max(0, Math.floor(u) - 22); x <= Math.min(n, u + 22); x++)
      for (
        let z = Math.max(0, Math.floor(w) - 22);
        z <= Math.min(n, w + 22);
        z++
      ) {
        const index = z * (n + 1) + x;
        const d = Math.hypot(x - u, z - w) * step;
        if (d >= dist[index]) continue;
        dist[index] = d;
        // Every circuit runs clockwise, so the infield is on the right.
        const a = r.angles[i];
        inside[index] = (x - u) * Math.cos(a) + (z - w) * Math.sin(a);
      }
  }
  const geo = new T.PlaneGeometry(n * step, n * step, n, n).rotateX(
    -Math.PI / 2,
  );
  const pos = geo.getAttribute("position"),
    colors = [],
    alpine = r.id === 5,
    sand = r.id === 2,
    coast = r.id === 3,
    sea = [1, 3, 7].includes(r.id);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      d = dist[i];
    const amp = [0.44, 0.32, 0.27, 0.13, 0.69, 0.77, 0.44, 0.1][r.id];
    const ridge = sand
      ? // Long wind-blown crests instead of rock.
        0.5 +
        0.3 * (1 - Math.abs(Math.sin(x * 0.017 + z * 0.009))) +
        0.2 * Math.sin(z * 0.021 - x * 0.012)
      : 0.74 +
        0.22 * Math.sin(x * 0.032 + Math.cos(0.023 * z)) +
        0.16 * Math.cos(z * 0.051) +
        0.21 * Math.sin(0.071 * x + 0.038 * z) +
        rand() * 0.13;
    const h = Math.max(0, Math.min(238, d - 47)) * amp * ridge;
    // A beach or a quay meets open sea outside the lap. The infield is dry land.
    const beach = sea && inside[i] <= 0;
    pos.setY(
      i,
      beach
        ? -0.08 -
            Math.max(0, Math.min(60, d - (coast ? 27 : 17))) *
              (coast ? 0.11 : 0.6)
        : sea
          ? h - 0.08
          : h - 1,
    );
    const color = new T.Color(
      beach
        ? coast
          ? 0xe6cd98
          : 0x5a616b
        : coast
          ? 0x5f8f45
          : sand
            ? 0xd1925a
            : alpine
              ? 0x657384
              : r.id === 6
                ? 0x85572d
                : 0x465e51,
    );
    if ((h > 88 && r.id === 4) || (alpine && h > 58 + rand() * 32))
      color.set(0xe1f4ff);
    else if (!alpine && !sand && h > 43)
      color.lerp(new T.Color(0x68727f), Math.min(1, h / 110));
    colors.push(...color.multiplyScalar(0.84 + rand() * 0.27).toArray());
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const m = mat(0xffffff, 0, 1);
  m.vertexColors = true;
  m.flatShading = !sand;
  mesh(s, geo, m, 170).castShadow = false;
}

export function wheel(s: T.Scene, r: Route) {
  const root = new T.Group(),
    spokes = new T.Group(),
    frame = mat(0xe4edfa),
    lamp = new T.MeshBasicMaterial({ color: r.id === 7 ? 0xff579f : 0x1671ff });
  root.position.copy(r.at(90, -54, 27));
  s.add(root);
  root.add(spokes);
  for (const side of [-1, 1])
    box(root, frame, side * 6, -14, 0, 0.94, 33, 1.5).rotation.z = side * 0.41;
  mesh(spokes, new T.TorusGeometry(23, 0.48, 6, 72), lamp);
  mesh(spokes, new T.TorusGeometry(21, 0.22, 6, 72), frame);
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8;
    box(
      spokes,
      frame,
      Math.cos(a) * 11,
      Math.sin(a) * 11,
      0,
      22,
      0.18,
      0.18,
    ).rotation.z = a;
    box(
      spokes,
      lamp,
      Math.cos(a) * 23,
      Math.sin(a) * 23,
      0,
      2.8,
      2.4,
      3.2,
      0.45,
    );
  }
  return spokes;
}
