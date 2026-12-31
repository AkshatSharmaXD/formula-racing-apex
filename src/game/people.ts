import * as T from "three";
import { box, mat, mesh, label } from "./render";
import { batchBody } from "./details";
const V = T.Vector3;
type Vec = T.Vector3;
const up = new V(0, 1, 0);
function ball(
  parent: T.Group,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const o = mesh(parent, new T.SphereGeometry(1, 18, 14), m, x, y, z);
  o.scale.set(w, h, d);
  return o;
}
function child(p: T.Group) {
  const g = new T.Group();
  p.add(g);
  return g;
}
function band(
  p: T.Group,
  m: T.Material,
  y: number,
  r: number,
  h: number,
  t = r,
) {
  return mesh(p, new T.CylinderGeometry(t, r, h, 18), m, 0, y);
}
function between(o: T.Group, a: Vec, b: Vec) {
  const dir = b.clone().sub(a);
  o.position.copy(a);
  o.scale.y = dir.length();
  o.quaternion.setFromUnitVectors(up, dir.normalize());
}
// Two-segment IK with the bend plane chosen by the elbow/knee pole.
function solve(a: Vec, b: Vec, pole: Vec, upper: number, lower: number) {
  const axis = b.clone().sub(a),
    length = Math.min(axis.length(), upper + lower - 0.002);
  axis.normalize();
  const reach =
    (upper * upper - lower * lower + length * length) /
    (2 * Math.max(0.01, length));
  const bend = pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  return a
    .clone()
    .addScaledVector(axis, reach)
    .addScaledVector(
      bend,
      Math.sqrt(Math.max(0, upper * upper - reach * reach)),
    );
}
function fabric(p: T.Group, m: T.Material, top: number, bottom: number) {
  // Tapered sleeves with soft folds and an inset cuff.
  const points = [
    [0.84, 0],
    [1, 0.08],
    [0.98, 0.27],
    [0.96, 0.47],
    [1, 0.54],
    [0.94, 0.59],
    [1, 0.65],
    [0.9, 0.71],
    [1, 0.78],
    [0.95, 0.9],
    [0.87, 1],
  ].map(([r, t]) => new T.Vector2(r * T.MathUtils.lerp(top, bottom, t), t));
  mesh(p, new T.LatheGeometry(points, 18), m);
}

export function mechanic(
  parent: T.Group,
  color: T.ColorRepresentation,
  number: number,
) {
  const root = child(parent),
    torso = child(root),
    head = child(torso);
  const suit = mat(color, 0.06, 0.63),
    panel = mat(0x111928, 0.1, 0.53),
    leather = mat(0x0c1018, 0.04, 0.7),
    rubber = mat(0x06090e),
    reflect = mat(0xe9eef8, 0.28, 0.32),
    silver = mat(0x7f93a9, 0.75, 0.24),
    accent = mat(0xffba28, 0.25, 0.4),
    visor = mat(0x122338, 0.83, 0.115);
  const white = mat(0xe1e7ed, 0.37, 0.22);
  // Tailored torso with a contrasting yoke, radio pack and safety harness.
  const torsoMesh = mesh(
    torso,
    new T.LatheGeometry(
      [
        [0.122, 0],
        [0.132, 0.055],
        [0.128, 0.106],
        [0.143, 0.17],
        [0.139, 0.19],
        [0.161, 0.318],
        [0.146, 0.383],
        [0.116, 0.427],
        [0.092, 0.45],
      ].map(([x, y]) => new T.Vector2(x, y)),
      28,
    ),
    suit,
  );
  torsoMesh.scale.z = 1.43;
  const shadeCanvas = document.createElement("canvas");
  shadeCanvas.width = shadeCanvas.height = 64;
  const a = shadeCanvas.getContext("2d")!,
    g = a.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, "#000a");
  g.addColorStop(1, "#0000");
  a.fillStyle = g;
  a.fillRect(0, 0, 64, 64);
  const shade = mesh(
    root,
    new T.PlaneGeometry(1.32, 1.28),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadeCanvas),
      transparent: true,
      depthWrite: false,
    }),
    0,
    0.062,
  );
  shade.rotation.x = -Math.PI / 2;
  shade.castShadow = false;
  ball(torso, panel, 0, 0.015, 0, 0.15, 0.113, 0.201);
  band(torso, leather, 0.068, 0.144, 0.056).scale.z = 1.39;
  box(torso, silver, 0.143, 0.071, 0, 0.021, 0.05, 0.066, 0.008);
  ball(torso, panel, -0.008, 0.386, 0, 0.146, 0.075, 0.24);
  band(torso, panel, 0.451, 0.106, 0.103);
  band(torso, reflect, 0.458, 0.109, 0.013);
  box(torso, panel, -0.146, 0.194, 0.105, 0.068, 0.136, 0.074, 0.009);
  box(torso, rubber, -0.16, 0.308, 0.114, 0.011, 0.133, 0.012);
  for (const k of [-1, 1]) {
    box(
      torso,
      panel,
      0.137,
      0.261,
      0.092 * k,
      0.025,
      0.296,
      0.042,
      0.01,
    ).rotation.z = -0.065;
    box(torso, reflect, 0.152, 0.26, 0.092 * k, 0.004, 0.26, 0.006).rotation.z =
      -0.065;
    ball(torso, suit, 0, 0.372, 0.174 * k, 0.11, 0.103, 0.099);
  }
  const logo = label("APEX");
  mesh(
    torso,
    new T.PlaneGeometry(0.27, 0.069),
    logo,
    -0.172,
    0.31,
    0,
  ).rotation.y = -Math.PI / 2;
  mesh(
    torso,
    new T.PlaneGeometry(0.143, 0.046),
    logo,
    0.166,
    0.317,
    0,
  ).rotation.y = Math.PI / 2;
  // Composite helmet, mirror visor, chin guard and radio ear cups.
  head.position.set(0.035, 0.579, 0);
  ball(head, white, 0, 0, 0, 0.154, 0.163, 0.142);
  ball(head, suit, 0, 0.002, 0, 0.156, 0.164, 0.052);
  ball(head, panel, 0.061, -0.008, 0, 0.135, 0.089, 0.141);
  ball(head, visor, 0.074, -0.006, 0, 0.127, 0.073, 0.138);
  ball(head, white, 0.097, -0.094, 0, 0.099, 0.049, 0.124);
  box(head, panel, 0.19, -0.086, 0, 0.025, 0.036, 0.114, 0.009);
  for (let i = -2; i <= 2; i++)
    box(head, silver, 0.203, -0.086, i * 0.018, 0.006, 0.022, 0.006);
  for (const k of [-1, 1]) {
    ball(head, panel, -0.018, -0.013, k * 0.139, 0.062, 0.068, 0.024);
    ball(head, silver, -0.018, -0.013, k * 0.157, 0.043, 0.045, 0.009);
    ball(head, leather, -0.018, -0.013, k * 0.164, 0.032, 0.032, 0.007);
    ball(head, accent, 0.081, 0.062, k * 0.1, 0.049, 0.009, 0.015);
    mesh(
      head,
      new T.PlaneGeometry(0.082, 0.035),
      label(String(number).padStart(2, "0"), "#152335"),
      -0.015,
      0.082,
      k * 0.122,
    ).rotation.y = k > 0 ? 0 : Math.PI;
  }
  const radio = new T.CatmullRomCurve3([
    new V(-0.019, -0.02, 0.17),
    new V(0.093, -0.109, 0.154),
    new V(0.2, -0.11, 0.072),
  ]);
  mesh(head, new T.TubeGeometry(radio, 12, 0.006, 6), rubber);
  ball(head, leather, 0.2, -0.11, 0.072, 0.021, 0.014, 0.02);
  batchBody(head, root);
  batchBody(torso, head);
  const limbs = [-1, 1].map((k) => {
    const arm = child(root),
      sleeve = child(root),
      glove = child(root),
      thigh = child(root),
      shin = child(root),
      shoe = child(root);
    fabric(arm, suit, 0.097, 0.069);
    band(arm, reflect, 0.27, 0.097, 0.067);
    band(arm, panel, 0.34, 0.095, 0.039);
    ball(arm, panel, 0, 0.994, 0, 0.078, 0.235, 0.078);
    fabric(sleeve, suit, 0.079, 0.054);
    band(sleeve, reflect, 0.66, 0.07, 0.057);
    band(sleeve, leather, 0.859, 0.066, 0.274, 0.057);
    ball(glove, leather, 0, 0, 0, 0.068, 0.085, 0.047);
    ball(glove, panel, 0, 0.014, k * 0.028, 0.058, 0.05, 0.025);
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.028;
      ball(glove, rubber, x, 0.069, 0, 0.017, 0.043, 0.027);
      ball(glove, silver, x, 0.04, k * 0.036, 0.013, 0.017, 0.01);
    }
    ball(
      glove,
      leather,
      0.058,
      0.019,
      -k * 0.027,
      0.027,
      0.053,
      0.025,
    ).rotation.z = -0.4;
    fabric(thigh, suit, 0.119, 0.093);
    ball(thigh, panel, 0, 1, 0, 0.105, 0.245, 0.103);
    fabric(shin, panel, 0.095, 0.064);
    band(shin, reflect, 0.72, 0.078, 0.052);
    ball(shoe, leather, 0.052, 0.076, 0, 0.157, 0.071, 0.08);
    ball(shoe, panel, 0, 0.131, 0, 0.085, 0.1, 0.079);
    box(shoe, rubber, 0.05, 0.029, 0, 0.29, 0.04, 0.151, 0.018);
    box(
      shoe,
      reflect,
      0.064,
      0.082,
      k * 0.073,
      0.154,
      0.019,
      0.009,
      0.004,
    ).rotation.z = 0.18;
    batchBody(glove, root);
    batchBody(shoe, root);
    return { k, arm, sleeve, glove, thigh, shin, shoe };
  });
  // Coordinates are car-local, mirrored per side. Feet stay planted during the reach.
  function pose(hip: Vec, hands: Vec[], lean: number, standing = false) {
    shade.position.set(hip.x, 0.062, hip.z);
    torso.position.copy(hip);
    torso.rotation.z = -lean;
    const focus = hands[0].clone().lerp(hands[1], 0.5);
    torso.rotation.y = Math.atan2(hip.z - focus.z, focus.x - hip.x) * 0.52;
    head.rotation.z =
      lean * 0.64 +
      Math.atan2(focus.y - hip.y - 0.48, Math.max(0.1, focus.x - hip.x)) * 0.63;
    head.rotation.y = torso.rotation.y * 0.42;
    torso.updateMatrix();
    limbs.forEach(({ k, arm, sleeve, glove, thigh, shin, shoe }, i) => {
      const start = new V(0, 0.372, k * 0.19).applyMatrix4(torso.matrix);
      const hand = hands[i],
        elbow = solve(start, hand, new V(-0.48, -1, k * 0.98), 0.345, 0.37);
      between(arm, start, elbow);
      between(sleeve, elbow, hand);
      glove.position.copy(hand);
      glove.quaternion.copy(sleeve.quaternion);
      const pelvis = hip.clone().add(new V(0, 0, k * 0.111));
      const ankle = new V(
        hip.x + (standing ? k * 0.158 : k === 1 ? -0.319 : 0.299),
        0.137,
        hip.z + k * 0.215,
      );
      const knee =
        standing || k === -1
          ? solve(pelvis, ankle, new V(1, 0, k * 0.24), 0.435, 0.423)
          : new V(hip.x + 0.11, 0.132, ankle.z);
      between(thigh, pelvis, knee);
      between(shin, knee, ankle);
      shoe.position.copy(ankle);
      shoe.position.y = 0;
      shoe.rotation.y = -k * 0.21;
    });
  }
  return { root, pose };
}
