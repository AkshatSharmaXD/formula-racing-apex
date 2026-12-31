import * as T from "three";
import { vehicle } from "./car";
import { scene, renderer, dispose } from "./render";
import type { Race } from "./race";
import { compounds } from "./strategy";
import { fit } from "./tires";
import { lineColor } from "./parts";

// One orthographic plate per visit. Paused physics and menu edits need no render loop.
export function inspection(canvas: HTMLCanvasElement, r: Race) {
  const { c, p } = r;
  const s = scene();
  s.background = new T.Color(0x171a1e);
  s.environmentIntensity = 0.95;
  const camera = new T.OrthographicCamera(0, 16, 9, 0, 0.1, 45);
  camera.position.z = 15;
  const key = new T.DirectionalLight(0xfff7eb, 2.55);
  key.position.set(-4, 12, 6);
  const rim = new T.DirectionalLight(0xb4d4ff, 1.9);
  rim.position.set(11, 3, -2);
  s.add(key, rim, new T.HemisphereLight(0xe4ecff, 0x576582, 0.68));
  const model = vehicle(c.car, c.paint, true, undefined, { ...c, line: 1 });
  model.applyTire(compounds[p.compound].color, p.compound);
  model.stripeColor.color.set(lineColor(c, p.compound));
  model.root.rotation.set(Math.PI / 2, 0, Math.PI / 2, "ZXY");
  model.root.position.set(4.12, 4.72, 0);
  model.root.scale.setScalar(1.12);
  s.add(model.root);
  compounds.forEach(({ color }, i) => {
    const wheel = model.wheels[3].clone();
    fit(wheel, i);
    wheel.rotation.set(0.19, -1.04, -0.08, "ZXY");
    wheel.position.set(16 * (0.507 + (0.455 * (i + 0.5)) / 5), 9 * 0.707, 1);
    wheel.scale.multiplyScalar(1.36);
    const ink = new Map<T.Material, T.MeshBasicMaterial>();
    wheel.traverse((o) => {
      if (
        !(o instanceof T.Mesh) ||
        !(o.material instanceof T.MeshBasicMaterial)
      )
        return;
      const original = o.material;
      if (!ink.has(original)) {
        const m = original.clone();
        m.color.set(color);
        ink.set(original, m);
      }
      o.material = ink.get(original);
    });
    s.add(wheel);
  });
  const size = renderer.getSize(new T.Vector2()),
    ratio = renderer.getPixelRatio();
  try {
    renderer.setPixelRatio(1);
    const width = Math.min(
      2304,
      Math.max(1440, Math.floor(size.x * devicePixelRatio)),
    );
    renderer.setSize(width, Math.round((width * 9) / 16), false);
    renderer.render(s, camera);
    canvas.width = renderer.domElement.width;
    canvas.height = renderer.domElement.height;
    canvas.getContext("2d")!.drawImage(renderer.domElement, 0, 0);
  } finally {
    renderer.setSize(size.x, size.y, false);
    renderer.setPixelRatio(ratio);
    dispose(s);
  }
}
