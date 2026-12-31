import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
export const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
document.body.prepend(renderer.domElement);
export const aspect = () =>
  renderer.domElement.width / renderer.domElement.height;
// Scenes are framed for 16:9. Narrower screens need a taller view to keep both sides visible.
export function widen(fov: number) {
  const narrow = Math.min(1.5, Math.max(1, 16 / 9 / aspect()));
  return (Math.atan(Math.tan((fov * Math.PI) / 360) * narrow) * 360) / Math.PI;
}
renderer.shadowMap.type = T.PCFShadowMap;
const pm = new T.PMREMGenerator(renderer),
  room = new RoomEnvironment();
export const env = pm.fromScene(room).texture;
room.dispose();
pm.dispose();
export function scene() {
  const s = new T.Scene();
  s.environment = env;
  s.environmentIntensity = 0.65;
  return s;
}
export const mat = (
  color: T.ColorRepresentation,
  metalness = 0.25,
  roughness = 0.38,
) => new T.MeshStandardMaterial({ color, metalness, roughness });
export function mesh(
  parent: T.Object3D,
  g: T.BufferGeometry,
  m: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const o = new T.Mesh(g, m);
  parent.add(o);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}
export function box(
  p: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) {
  return mesh(
    p,
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
    m,
    x,
    y,
    z,
  );
}
export function label(
  text: string,
  color = "#fff",
  bg = "",
  size = 512,
  outline = "",
) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size / 4;
  const a = c.getContext("2d")!;
  if (bg) {
    a.fillStyle = bg;
    a.fillRect(0, 0, size, size / 4);
  }
  a.textAlign = "center";
  a.textBaseline = "middle";
  a.font = "italic 1000 " + size * 0.25 + "px Arial";
  if (outline) {
    a.strokeStyle = outline;
    a.lineWidth = size * 0.022;
    a.lineJoin = "round";
    a.strokeText(text, size / 2, size * 0.136, size * 0.97);
  }
  a.fillStyle = color;
  a.fillText(text, size / 2, size * 0.136, size * 0.97);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map, transparent: !bg, depthWrite: !!bg });
}
export function dispose(group: T.Object3D) {
  group.traverse((o) => {
    if (o instanceof T.Sprite) {
      o.material.map?.dispose();
      o.material.dispose();
    }
    if (o instanceof T.Mesh || o instanceof T.LineSegments) {
      o.geometry.dispose();
      o.material.map?.dispose();
      o.material.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
    }
  });
  group.removeFromParent();
}
