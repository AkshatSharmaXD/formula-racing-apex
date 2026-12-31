import { asphalt, hills, wheel } from "./landscape";
import { skyDome } from "./details";
import * as T from "three";
import { Route } from "./path";
import { cars } from "./data";
import { pitBox, pitWidth } from "./strategy";
import { mat, mesh, label, scene, box, env } from "./render";
export function track(
  r: Route,
  weather: number,
  teams: { name: string; color: string }[] = cars,
) {
  const s = scene(),
    night = weather === 3,
    coast = r.id === 3,
    port = r.id === 1,
    sea = coast || port || r.id === 7,
    sand = r.id === 2,
    snow = r.id === 5,
    autumn = r.id === 6,
    marina = r.id === 7,
    city = port || marina;
  const sky = [0x81bcf6, 0xc4ced8, 0x758797, 0x122345, 0x96bada][weather];
  s.background = new T.Color(sky);
  s.fog = new T.FogExp2(sky, weather === 2 ? 0.006 : 0.00225);
  s.environmentIntensity = night ? 0.26 : 0.65;
  const sun = new T.DirectionalLight(
    night ? 0xb3d7ff : 0xfff4dc,
    [2.5, 1.25, 0.74, 0.8, 2.1][weather],
  );
  s.add(
    sun,
    sun.target,
    new T.HemisphereLight(sky, 0x888888, night ? 0.4 : 1.14),
  );
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -48,
    right: 48,
    bottom: -48,
    top: 48,
    far: 175,
  });
  sun.shadow.normalBias = 0.04;
  const base = mesh(
    s,
    new T.PlaneGeometry(1750, 1750, 56, 56).rotateX(-Math.PI / 2),
    mat(
      sea
        ? 0x127c99
        : snow
          ? 0xdfeaf4
          : autumn
            ? 0xb58942
            : sand
              ? 0xdaaf78
              : 0x689041,
      0,
      sea ? 0.23 : 0.95,
    ),
    0,
    sea ? -0.35 : -0.16,
    0,
  );
  if (sea) {
    // The studio lights in the shared environment would show as white patches.
    base.material = Object.assign(mat(0x127c99, 0, 0.23), {
      envMap: env,
      envMapIntensity: 0.15,
    });
  }
  base.castShadow = false;
  base.receiveShadow = true;
  const road: T.MeshStandardMaterial[] = [];
  function surface(color: number) {
    const m = mat(color, 0.06, weather === 2 ? 0.39 : 0.79);
    // A wet road reflects the sky, not the lights of the shared studio environment.
    if (weather === 2 || weather === 4) {
      m.envMap = env;
      m.envMapIntensity = weather === 2 ? 0.12 : 0.65;
    }
    m.side = T.DoubleSide;
    road.push(m);
    return m;
  }
  function strip(
    a: number,
    b: number,
    y: number,
    color: number,
    period = 0,
    offset = 0,
  ) {
    const pts: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= r.length; i++) {
      for (const x of [a, b]) pts.push(...r.at(i, x, y).toArray());
      const n = i * 2;
      if (i && (!period || Math.floor((i + offset) / period) % 2 === 0))
        idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = surface(color);
    if (a === -12) {
      const uv = [];
      for (let i = 0; i <= r.length; i++) uv.push(0, i * 0.115, 3, i * 0.115);
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      m.map = asphalt();
    }
    mesh(s, g, m).castShadow = false;
  }
  strip(-12, 12, 0, 0x414549);
  for (const side of [-1, 1]) {
    strip(side * 7, side * 11.8, 0.007, 0x717780);
    strip(side * 7, side * 7.94, 0.012, 0xfafafa);
    strip(side * 7.18, side * 7.94, 0.016, 0xee2536, 3);
    strip(
      side * 8,
      side * 8.65,
      0.012,
      [
        0x00a492, 0x058692, 0xeda522, 0x1871e9, 0x2d6147, 0x267eae, 0xac3825,
        0xab2bce,
      ][r.id],
    );
  }
  if (port || marina) strip(-33, -12, -0.045, port ? 0x8a9097 : 0x4a515c);
  let seed = 517 + r.id * 71;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cube = new T.BoxGeometry(),
    cone = new T.ConeGeometry(0.5, 1, 8),
    batch = new Map<
      string,
      { g: T.BufferGeometry; m: T.Material; poses: T.Matrix4[] }
    >();
  const mats = new Map<number, T.Material>();
  function add(
    d: number,
    x: number,
    y: number,
    w: number,
    h: number,
    l: number,
    color: number | T.Material,
    g: T.BufferGeometry = cube,
    angle = 0,
  ) {
    if (typeof color === "number" && !mats.has(color))
      mats.set(color, mat(color, 0.1, 0.65));
    const m = typeof color === "number" ? mats.get(color)! : color,
      key = g.id + "-" + m.id;
    if (!batch.has(key)) batch.set(key, { g, m, poses: [] });
    batch
      .get(key)!
      .poses.push(
        new T.Matrix4().compose(
          r.at(d, x, y),
          new T.Quaternion().setFromAxisAngle(
            new T.Vector3(0, 1, 0),
            -r.heading(d) + angle,
          ),
          new T.Vector3(w, h, l),
        ),
      );
  }
  const leaves = new T.IcosahedronGeometry(0.5, 0),
    flag = new T.MeshBasicMaterial({ color: 0x97faff }),
    rose = new T.MeshBasicMaterial({ color: 0xff438c }),
    gold = new T.MeshBasicMaterial({ color: 0xffc963 });
  const ad = label(" A P E X ", "white", "#0756df"),
    white = 0xe8ebef,
    blue = [
      0x155bd4, 0x0c8688, 0xd85523, 0x1078c9, 0x274235, 0x2b539a, 0xb52a16,
      0x8624dc,
    ][r.id],
    light = new T.MeshBasicMaterial({ color: 0xfffbea });
  for (let i = 0; i < r.length; i += 4)
    for (const side of [-1, 1]) {
      const pit = side === 1 && (i < 142 || i > r.length - 179);
      if (pit) continue;
      add(i, side * 12, 0.54, 0.44, 1.08, 4.24, i % 24 < 12 ? white : blue);
      if (i % 8 === 0) {
        add(i, side * 12, 2, 0.092, 2.35, 0.12, 0x555861);
        add(i, side * 12, 3, 0.08, 0.07, 8.22, 0x43474e);
      }
      if (i % 40 === 0) {
        add(i, side * 13, 4, 0.19, 8, 0.19, 0x434957);
        add(i, side * 13, 8, 0.58, 0.48, 2.2, light);
        add(i + 8, side * 11.69, 1.58, 4.6, 1.08, 0.09, ad, cube, Math.PI / 2);
      }
      if (i % 8 === 0) {
        for (let row = 0; row < 3; row++)
          add(i, side * 12, 1.52 + 0.52 * row, 0.036, 0.029, 8.18, 0x8a969d);
      }
      if (marina && i % 4 === 0)
        add(i, side * 11.75, 1.09, 0.08, 0.085, 4.09, side > 0 ? rose : flag);
      if (i < 122 || i > r.length - 105) {
        add(i, -12.89, 7.6, 0.46, 0.46, 4.08, blue);
        add(i, -15.36, 6.9, 0.08, 0.045, 3.8, light);
        add(i, side * 20, 2.6, 10, 5.2, 4, 0x344564);
        add(i, side * 14.95, 2.3, 0.2, 4.25, 3.8, 0x1e2b39);
        add(i, side * 19, 7.45, 13, 0.29, 4.01, white);
        add(i, side * 24, 6, 1, 3, 4, 0x3c4653);
        for (let j = 0; j < 6; j++) {
          add(i, side * (15 + j), 4 + j * 0.424, 1, 0.51, 4, 0x555565);
          for (let t = 0; t < 5; t++) {
            const d = i + t * 0.77,
              x = side * (15 + j),
              y = 4.24 + j * 0.424,
              col = [blue, white, 0xec2134, 0xffaa12, 0x171b24][
                Math.floor(rand() * 5)
              ];
            const h = 0.47 + rand() * 0.15;
            add(d, x, y + h * 0.48, 0.35, h, 0.49, col, leaves);
            add(
              d,
              x + 0.04,
              y + h + 0.055,
              0.25,
              0.29,
              0.23,
              [0xf6bf8f, 0xb36d45, 0x784133][t % 3],
              leaves,
            );
            add(
              d,
              x,
              y + h + 0.141,
              0.278,
              0.163,
              0.26,
              t % 2 ? 0x241b1c : col,
              leaves,
            );
            add(d, x + 0.185, y + 0.043, 0.43, 0.18, 0.399, 0x18223c);
            if (t % 3 === 0)
              for (const k of [-1, 1])
                add(
                  d + 0.19 * k,
                  x + 0.036,
                  y + 0.53,
                  0.115,
                  0.58,
                  0.126,
                  col,
                  leaves,
                );
          }
        }
      } else if (!sea || side > 0 || (coast && rand() < 0.5)) {
        if (city && i % 16 === 0) {
          const h = (marina ? 28 : 10) + rand() * (marina ? 96 : 46);
          if (marina) {
            const neon = rand() > 0.5 ? rose : flag;
            add(i, side * 33, h, 14.6, 0.88, 13.5, neon);
            add(i - 6, side * 25.85, h / 2, 0.4, h, 0.54, neon);
            add(i, side * 33, h + 4, 0.24, 8, 0.24, light);
          }
          add(i, side * 33, h / 2, 14, h, 13, white);
          for (let y = 3; y < h; y += 3)
            add(
              i,
              side * 33,
              y,
              14.2,
              1.86,
              13.2,
              night && rand() < 0.35 ? gold : 0x344d69,
            );
        } else if (rand() < 0.55) {
          const h = 4 + rand() * 8,
            x = side * (18 + rand() * (coast && side < 0 ? 5 : 21));
          add(i, x, h * 0.32, 0.44, h * 0.7, 0.44, 0x58443a);
          if (sand || coast) {
            for (let j = 0; j < 6; j++)
              add(
                i + Math.cos(j * 1.047) * 1.4,
                x + Math.sin(j * 1.047) * 1.4,
                h * 0.68,
                1.7,
                1.35,
                4.5,
                0x5f7d36,
                leaves,
                j * 1.047,
              );
          } else if (autumn || r.id === 0 || city) {
            const palette = autumn
              ? [0xc23b12, 0xf39122, 0xe1ab23, 0xb3321e]
              : [0x3e761d, 0x225e39, 0x609334];
            for (let j = 0; j < 3; j++)
              add(
                i + rand() * 2,
                x + rand() * 2 - 1,
                h * (0.59 + j * 0.16),
                h * 0.56,
                h * 0.58,
                h * 0.53,
                palette[Math.floor(rand() * palette.length)],
                leaves,
              );
          } else {
            for (let j = 0; j < 3; j++) {
              const w = h * (0.64 - j * 0.13);
              add(
                i,
                x,
                h * (0.51 + j * 0.21),
                w,
                h * 0.56,
                w,
                j === 1 ? 0x225c42 : 0x164533,
                cone,
              );
              if (snow)
                add(
                  i,
                  x,
                  h * (0.622 + j * 0.21),
                  w * 0.65,
                  h * 0.363,
                  w * 0.65,
                  0xf3faff,
                  cone,
                );
            }
          }
        }
      } else if (port && i % 16 === 0) {
        // Quayside: container stacks, a gantry crane and the ship it loads.
        for (let k = 0; k < 1 + Math.floor(rand() * 3); k++)
          add(
            i,
            -19 - rand() * 1.5,
            1.2 + k * 2.6,
            2.5,
            2.55,
            12,
            [0xc8442e, 0x1d6fa5, 0xe0a32e, 0x2f8f6b, 0xd9dde2][
              Math.floor(rand() * 5)
            ],
          );
        if (i % 160 === 0) {
          for (const z of [-6, 6]) {
            for (const x of [-24, -31])
              add(i + z, x, 11, 0.8, 22, 0.8, 0xd8452c);
            add(i + z, -27.5, 21, 8, 0.9, 0.9, 0xd8452c);
          }
          add(i, -36, 22.4, 34, 1, 1.6, 0xd8452c);
          add(i, -27.5, 26, 0.7, 8, 0.7, 0xd8452c);
          add(i, -50, 1.4, 13, 5, 62, 0x263447);
          add(i, -50, 4.1, 13.2, 0.5, 62.4, 0xc23b2e);
          add(i + 25, -50, 9, 10, 10, 6, white);
          for (let z = -22; z < 18; z += 13)
            for (const x of [-53, -50.2, -47.4])
              add(
                i + z,
                x,
                6 + rand() * 2.4,
                2.6,
                5,
                12,
                [0xc8442e, 0x1d6fa5, 0xe0a32e, 0x2f8f6b][
                  Math.floor(rand() * 4)
                ],
              );
        }
      }
      if (sea && side < 0 && i > 122 && i < r.length - 105 && i % 100 === 0) {
        const x = -72 - rand() * 25;
        add(i, x, 0.1, 4, 1.4, 12, white, leaves);
        add(i, x, 6, 0.13, 12, 0.13, white);
        add(i + 1.6, x, 6, 0.14, 10, 4, rand() > 0.5 ? white : blue, cone);
      }
    }
  if (marina) {
    for (let i = 144; i < r.length - 180; i += 4)
      add(i, 26, -0.22, 28, 0.42, 4.6, 0x303745);
    const towers = new T.InstancedMesh(cube, mat(0x213352), 96),
      windows = new T.InstancedMesh(cube, new T.MeshBasicMaterial(), 96 * 16);
    for (let j = 0; j < 96; j++) {
      const a = (j * Math.PI) / 48,
        x = 180 + Math.cos(a) * 477,
        z = Math.sin(a) * 477,
        h = 35 + rand() * 105;
      const matrix = new T.Matrix4()
        .makeScale(23, h, 23)
        .setPosition(x, h / 2, z);
      towers.setMatrixAt(j, matrix);
      for (let w = 0; w < 16; w++) {
        windows.setMatrixAt(
          j * 16 + w,
          new T.Matrix4()
            .makeScale(23.4, 1, 23.4)
            .setPosition(x, h * (1 - w / 19), z),
        );
        windows.setColorAt(
          j * 16 + w,
          new T.Color(
            [0x274669, 0xf5a83b, 0x50dfef, 0xee4689][
              w === 0 ? 3 : Math.floor(rand() * 3)
            ],
          ),
        );
      }
    }
    s.add(towers, windows);
  }
  hills(s, r, rand);
  if (port || marina) add(90, -54, -0.4, 36, 1.2, 14, 0x6f7780);
  const ferris = [0, 1, 7].includes(r.id) ? wheel(s, r) : undefined;

  // Separate apron, protected fast lane and marked service stalls.
  const yellow = 0xffbc12;
  const pitSign = label("PIT IN  ↗", "#171b22", "#ffcb24");
  const limit = label("72 km/h", "white", "#ad2418");
  // The pit road leaves the track, widens beside the boxes and joins the track again.
  const outer = (d: number) => 12 + 11.55 * pitWidth(d);
  const inner = (d: number) =>
    d < -91
      ? 6.95 + (3.5 * (d + 177)) / 86
      : d > 45
        ? 6.95 + (3.5 * (141 - d)) / 96
        : 10.8;
  function ribbon(
    from: (d: number) => number,
    to: (d: number) => number,
    y: number,
    color: number,
  ) {
    const pts: number[] = [],
      idx: number[] = [];
    for (let d = -177; d <= 141; d += 2) {
      const n = pts.length / 3,
        h = d < -91 || d > 45 ? y : y - 0.026;
      pts.push(...r.at(d, from(d), h), ...r.at(d, to(d), h));
      if (n) idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    mesh(s, g, surface(color)).castShadow = false;
  }
  ribbon(inner, outer, 0.023, 0x505661);
  ribbon(
    (d) => outer(d) - 1.95,
    (d) => outer(d) - 1.8,
    0.034,
    0xe8ebef,
  );
  for (let d = -177; d <= 141; d += 2) {
    const slope = Math.atan((outer(d + 1) - outer(d - 1)) / 2);
    add(d, outer(d), 0.49, 0.42, 1, 2.24 / Math.cos(slope), blue, cube, -slope);
    if (d >= -91 && d <= 45) {
      add(d, 10.5, 0.55, 0.64, 1.1, 2.16, (d + 91) % 12 < 6 ? white : blue);
      add(d, 10.5, 1.115, 0.68, 0.05, 2.14, yellow);
      if ((d + 91) % 6 === 0) add(d, 10.5, 1.72, 0.09, 1.2, 0.09, 0x343940);
      add(d, 10.5, 2.26, 0.08, 0.05, 2.22, 0x485766);
    }
    const ramp = d < -91 || d > 45;
    if (!ramp) add(d, 12.25, 0.014, 0.15, 0.012, 2.12, white);
    if ((d + 177) % 6 === 0)
      add(
        d,
        ramp ? (inner(d) + outer(d)) / 2 : 15.1,
        0.032,
        0.16,
        0.012,
        2.8,
        yellow,
        cube,
        -slope / 2,
      );
    if (ramp) {
      add(
        d,
        inner(d),
        0.03,
        0.23,
        0.01,
        2.16,
        yellow,
        cube,
        d < -91 ? -0.041 : 0.036,
      );
    }
  }
  const others = ["RACE CONTROL", "MEDICAL", "MARSHALS"];
  for (let d = -84; d < 64; d += 12) {
    const own = d === -36,
      team = teams.find((_, i) => pitBox(i) === d),
      paint = team ? new T.Color(team.color).getHex() : blue,
      title = team ? team.name.toUpperCase() : others[(d - 36) / 12];
    if (team) {
      // Name flag across the lane side of the box, bay lines and a colored floor bar.
      add(
        d - 5.7,
        21.2,
        3.35,
        3.2,
        0.8,
        0.08,
        label(title, "#fff", team.color, 256, "#0a0d16"),
      );
      add(d, 20.6, 0.012, 0.5, 0.014, 9, paint);
      if (!own)
        for (const z of [-4, 4]) add(d + z, 17, 0.012, 5, 0.014, 0.18, paint);
    }
    add(d, 29, 3.35, 11.6, 6.7, 11.98, 0x242f40);
    add(d, 23.05, 2.25, 0.42, 4.5, 11.94, 0x111826);
    for (let j = 0; j < 3; j++)
      add(d - 5.8 + j * 4, 22.77, 2.15, 0.47, 4.4, 0.23, white);
    add(d, 23, 5.55, 0.17, 1.5, 11.89, paint);
    add(d, 27, 6.6, 14, 0.26, 12, white);
    add(d, 22, 4.32, 2.4, 0.18, 12, paint);
    add(d, 20.79, 4.25, 0.12, 0.09, 10.88, light);
    add(
      d,
      20.71,
      5.2,
      6.4,
      1.6,
      0.08,
      own
        ? label("YOUR BOX", "black", "#ffce32")
        : label(title, "#fff", team?.color ?? "#142540", 512, "#0a0d16"),
      cube,
      -Math.PI / 2,
    );
  }
  for (const d of [-40, -32]) add(d, 17, 0.032, 5, 0.014, 0.25, yellow);
  for (const x of [14.5, 19.5]) add(-36, x, 0.032, 0.19, 0.014, 8, yellow);
  for (const d of [-173, -126, -89]) {
    const post = outer(d) + 0.5;
    add(d, post, 2.5, 0.18, 5, 0.16, 0x333846);
    add(d, post - 4.1, 4.7, 8.2, 0.16, 0.14, white);
    add(d, post - 6, 4.7, 5.2, 1.25, 0.18, d === -89 ? limit : pitSign);
  }
  add(-36, 17, 4.65, 5.4, 1.25, 0.16, label("STOP  01", "black", "#ffca26"));
  add(-36, 20.3, 4.7, 2, 0.12, 0.14, 0x464e54);
  add(52, 17, 4.4, 5.4, 1.3, 0.15, label("↖  EXIT", "white", "#16804f"));
  add(52, 20, 2.24, 0.18, 4.48, 0.18, white);
  // Braking boards mark the approach to major bends.
  const boards = [150, 100, 50].map((n) =>
    label(String(n), "#131721", "#ffffff"),
  );
  let previousTurn = -300;
  for (let d = 180; d < r.length - 180; d += 5) {
    const bend = r.curvature(d, 10);
    if (Math.abs(bend) < 0.012 || d - previousTurn < 195) continue;
    previousTurn = d;
    for (let k = 0; k < 3; k++)
      add(
        d - 150 + k * 50,
        -Math.sign(bend) * 10.8,
        1.59,
        1.9,
        0.92,
        0.12,
        boards[k],
      );
  }
  const trackName = label(
    [
      "APEX GP",
      "PORT AZURE",
      "DUNE GP",
      "COASTAL",
      "SUMMIT",
      "GLACIER",
      "MAPLE",
      "MARINA",
    ][r.id],
    "white",
    "#101a2b",
  );
  for (const d of [168, Math.round(r.length * 0.57)]) {
    for (const x of [-11, 11]) add(d, x, 3, 0.46, 6, 0.45, blue);
    add(d, 0, 6, 23, 1.75, 0.7, blue);
    add(d - 0.42, 0, 6, 8, 1.6, 0.12, trackName);
  }
  for (let j = 0; j < r.length; j += 10) {
    if (
      Math.abs(r.curvature(j + 20, 12)) < 0.014 ||
      Math.abs(r.curvature(j + 10, 12)) >= 0.014
    )
      continue;
    const side = Math.sign(r.curvature(j + 20, 12));
    add(
      j - 20,
      -side * 11.2,
      1.8,
      2.1,
      1,
      0.1,
      label(side > 0 ? ">>>" : "<<<", "#0a111a", "#ffca28"),
    );
  }
  for (let i = 0; i < 40; i++)
    for (let j = 0; j < 3; j++)
      add(
        j * 0.36,
        -6.82 + i * 0.35,
        0.022,
        0.35,
        0.012,
        0.36,
        (j + i) % 2 ? white : 0x101010,
      );
  for (let i = 0; i < 10; i++) {
    const d = -7 * i,
      x = i % 2 ? 2.7 : -2.7;
    add(d, x, 0.024, 3, 0.012, 0.14, white);
    for (const j of [-1, 1])
      add(d - 0.63, x + j * 1.46, 0.024, 0.08, 0.012, 1.25, white);
  }
  for (const i of [
    4,
    Math.floor(r.length / 3),
    Math.floor((2 * r.length) / 3),
  ]) {
    for (const side of [-1, 1])
      add(i, side * (i === 4 ? 10.45 : 11.6), 3, 0.38, 6, 0.44, 0x31323a);
    add(i, 0, 6, 24, 1.35, 0.5, blue);
    for (let j = -1; j <= 1; j++) add(i - 0.31, j * 7, 6, 5.5, 1.22, 0.05, ad);
  }

  for (const { g, m, poses } of batch.values()) {
    const o = new T.InstancedMesh(g, m, poses.length);
    poses.forEach((v, i) => o.setMatrixAt(i, v));
    o.castShadow = o.receiveShadow = true;
    s.add(o);
  }
  return { s, sun, ferris, road, dome: skyDome(s, sky) };
}
