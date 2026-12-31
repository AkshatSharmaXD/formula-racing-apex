import * as T from "three";
import type { Driver } from "./physics";
import type { vehicle } from "./car";

// Derive deformation from pristine vertices, so repeated hits and pit repairs are reversible.
export function deform(car: ReturnType<typeof vehicle>, driver: Driver) {
  const key = driver.dents.join();
  if (car.root.userData.dentKey === key) return;
  car.root.userData.dentKey = key;
  const clean = driver.dents.every((d) => !d);
  // The engine cover sits in body space: its lid cancels the hinge offset.
  for (const group of [car.body, car.frontWing, car.cover?.children[0]])
    for (const o of group?.children ?? []) {
      // Rear lettering bends with its panel. The nose number stays readable.
      if (!(o instanceof T.Mesh) || (o.material.map && o.position.z < 1))
        continue;
      const g = o.geometry as T.BufferGeometry;
      const positions = g.getAttribute("position");
      if (!positions || (!o.userData.base && clean)) continue;
      if (!o.userData.base) o.userData.base = positions.array.slice();
      const base = o.userData.base;
      o.updateMatrix();
      const inv = o.matrix.clone().invert(),
        pt = new T.Vector3();
      for (let i = 0; i < positions.count; i++) {
        pt.fromArray(base, i * 3).applyMatrix4(o.matrix);
        const z = pt.z + (group === car.frontWing ? -2.44 : 0);
        const side = pt.x > 0 ? 1 : -1,
          rear = z > 0;
        const depth = driver.dents[(side > 0 ? 2 : 0) + (rear ? 1 : 0)];
        if (depth) {
          const dx = pt.x - side * 0.76,
            dz = z - (rear ? 2.1 : -2.49);
          const collapse =
            depth *
            (Math.exp(-dx * dx * 3 - dz * dz * 2.6) +
              1.1 *
                Math.exp(-dx * dx * 9 - (z - (rear ? 0.75 : -0.1)) ** 2 * 3));
          pt.x -= side * collapse * 0.54;
          pt.z += (rear ? -1 : 1) * collapse;
          pt.y += collapse * (0.28 * Math.sin(19 * z + pt.x * 10) - 0.18);
          // A rear hit drops that end of the wing, which the chase camera sees.
          if (z > 1.7 && pt.y > 0.7) pt.y -= depth * Math.abs(pt.x) * 1.2;
        }
        pt.applyMatrix4(inv);
        positions.setXYZ(i, pt.x, pt.y, pt.z);
      }
      positions.needsUpdate = true;
      g.computeVertexNormals();
    }
}

export class Sparks {
  private points = new Float32Array(180 * 6);
  private colors = new Float32Array(this.points.length);
  private particles = Array.from({ length: 180 }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    life: 0,
  }));
  private pointer = 0;
  private carry = 0;
  private lastImpact = 0;
  private geometry = new T.BufferGeometry();
  root = new T.LineSegments(
    this.geometry,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  constructor() {
    this.geometry.setAttribute(
      "position",
      new T.BufferAttribute(this.points, 3),
    );
    this.geometry.setAttribute("color", new T.BufferAttribute(this.colors, 3));
    this.root.frustumCulled = false;
  }
  draw(d: Driver, root: T.Group, dt: number) {
    const hit = d.impact > this.lastImpact && d.impactEnergy > 3000;
    this.lastImpact = d.impact;
    const flat = d.flat;
    const corner = hit ? d.hitCorner : flat;
    const side = corner < 0 ? 0 : corner < 2 ? -1 : 1;
    this.carry += hit
      ? Math.min(76, Math.sqrt(d.impactEnergy) * 0.24)
      : d.scrape * dt * 210;
    while (this.carry >= 1) {
      this.carry--;
      const spark = this.particles[this.pointer++ % this.particles.length];
      const rand = Math.random;
      spark.life = 0.12 + rand() * 0.34;
      spark.p
        .set(
          side * 0.85 + (rand() - 0.5) * 0.18,
          hit ? 0.28 : 0.04,
          corner < 0 ? 1.35 : corner % 2 ? 1.65 : -1.68,
        )
        .applyQuaternion(root.quaternion)
        .add(root.position);
      spark.v
        .set(
          (rand() - 0.5) * 6 - side * 1.5,
          rand() * (hit ? 5 : 2.2),
          -d.speed * (0.28 + 0.53 * rand()),
        )
        .applyQuaternion(root.quaternion);
    }
    let count = 0;
    for (const sp of this.particles) {
      if (sp.life <= 0) continue;
      sp.life -= dt;
      sp.p.addScaledVector(sp.v, dt);
      sp.p.y -= 4.905 * dt * dt;
      sp.v.y -= 9.81 * dt;
      sp.v.multiplyScalar(Math.exp(-dt * 3));
      if (sp.p.y < 0.015) {
        sp.p.y = 0.015;
        sp.v.y = Math.abs(sp.v.y) * 0.45;
      }
      const i = count++ * 6,
        l = Math.max(0, Math.min(1, sp.life * 5));
      sp.p.toArray(this.points, i);
      this.points[i + 3] = sp.p.x - 0.012 * sp.v.x;
      this.points[i + 4] = sp.p.y - 0.012 * sp.v.y;
      this.points[i + 5] = sp.p.z - 0.012 * sp.v.z;
      this.colors.set([2 * l, l * 0.83, l * 0.22, l * 0.6, l * 0.13, 0], i);
    }
    this.geometry.setDrawRange(0, count * 2);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }
}
