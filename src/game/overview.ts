import * as T from "three";
import type { Route } from "./path";
import { track } from "./track";
import { aspect, renderer, dispose } from "./render";

// Use the same meshes as a race, framed to the visible portion of the records screen.
export function overview(route: Route) {
  const { s, sun, dome } = track(route, route.id === 7 ? 3 : 0);
  dome.visible = false;
  s.fog = null;
  const center = new T.Box3()
    .setFromPoints(route.points)
    .getCenter(new T.Vector3());
  sun.position.copy(center).add(new T.Vector3(-350, 680, -320));
  sun.target.position.copy(center);
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  const points = route.points
    .filter((_, i) => i % 5 === 0)
    .map((p) => p.clone().setY(0.8));
  const line = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points, true),
      540,
      1.45,
      5,
      true,
    ),
    new T.MeshBasicMaterial({ color: 0xffdf48 }),
  );
  s.add(line);
  const marker = new T.Mesh(
    new T.ConeGeometry(9, 23, 4),
    new T.MeshBasicMaterial({ color: 0xffffff }),
  );
  marker.position.set(0, 28, 0);
  marker.rotation.x = Math.PI;
  s.add(marker);
  let angle = -1.22;
  function draw() {
    cam.position
      .copy(center)
      .add(new T.Vector3(Math.sin(angle) * 1100, 1030, Math.cos(angle) * 1100));
    cam.lookAt(center);
    cam.updateMatrixWorld();
    const bounds = new T.Box3();
    for (const p of points)
      bounds.expandByPoint(p.clone().applyMatrix4(cam.matrixWorldInverse));
    const size = bounds.getSize(new T.Vector3()),
      mid = bounds.getCenter(new T.Vector3());
    const w = Math.max(size.x / 0.44, ((size.y / 0.41) * 16) / 9),
      h = (w * 9) / 16;
    cam.left = mid.x - w * 0.732;
    cam.right = cam.left + w;
    cam.top = mid.y + h * 0.526;
    cam.bottom = cam.top - h;
    // Extend the 16:9 frame evenly to the edges of the screen.
    const wide = Math.max(0, h * aspect() - w) / 2,
      tall = Math.max(0, w / aspect() - h) / 2;
    cam.left -= wide;
    cam.right += wide;
    cam.top += tall;
    cam.bottom -= tall;
    cam.updateProjectionMatrix();
    renderer.render(s, cam);
  }
  draw();
  window.addEventListener("resize", draw);
  return {
    rotate(dx: number) {
      angle += dx;
      draw();
    },
    destroy() {
      window.removeEventListener("resize", draw);
      dispose(s);
      sun.shadow.dispose();
    },
  };
}
