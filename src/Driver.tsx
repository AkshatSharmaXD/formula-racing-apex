import React, { useRef, useLayoutEffect, useState } from "react";
import * as T from "three";
import { ArrowLeft, Check } from "lucide-react";
import { mat, mesh, box, label, dispose } from "./game/render";
import { driverHelmet } from "./game/helmet";
import { cars, defaults, type Config } from "./game/data";
import type { Race } from "./game/race";
import { get, config, set, flush } from "./store";

export type Design = Pick<
  Config,
  "suit" | "helmetColor" | "visorColor" | "visor" | "helmetSkin"
>;
type Pilot = {
  id: number;
  design: Design;
  number: string | number;
  rank: number;
  self: boolean;
};
function racer(scene: T.Scene, p: Pilot, x: number, y: number) {
  const root = new T.Group();
  scene.add(root);
  root.position.set(x, y, 0);
  const fabric = mat(p.design.suit || cars[p.id].color, 0.04, 0.68),
    rubber = mat(0x0c111f, 0.12, 0.57),
    trim = mat(0xf4f6ff, 0.22, 0.34);
  const helmet = driverHelmet(
    root,
    p.id,
    true,
    p.design.helmetSkin,
    p.design.visor,
    p.design,
  );
  helmet.position.set(0, 1.68, 0.03);
  helmet.rotation.y = Math.PI;
  const torso = mesh(
    root,
    new T.LatheGeometry(
      [
        [0.01, 0.84],
        [0.17, 0.88],
        [0.155, 1.04],
        [0.208, 1.31],
        [0.199, 1.405],
        [0.107, 1.47],
        [0.01, 1.48],
      ].map(([r, h]) => new T.Vector2(r, h)),
      32,
    ),
    fabric,
  );
  torso.scale.z = 0.69;
  mesh(root, new T.CylinderGeometry(0.116, 0.127, 0.095, 26), rubber, 0, 1.48);
  mesh(
    root,
    new T.CylinderGeometry(0.164, 0.17, 0.085, 26),
    rubber,
    0,
    0.984,
  ).scale.z = 0.72;
  box(root, trim, 0, 0.986, 0.122, 0.12, 0.045, 0.012, 0.004);
  box(root, rubber, 0, 1.23, 0.134, 0.009, 0.35, 0.01);
  box(root, rubber, 0, 1.267, 0.146, 0.34, 0.103, 0.019, 0.009);
  mesh(
    root,
    new T.PlaneGeometry(0.34, 0.087),
    label("APEX  /  " + p.number),
    0,
    1.267,
    0.158,
  );
  const arms: T.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = new T.Group();
    root.add(leg);
    leg.position.set(s * 0.089, 0.91, 0);
    leg.rotation.z = s * 0.086;
    mesh(
      leg,
      new T.CapsuleGeometry(0.094, 0.276, 6, 16),
      fabric,
      0,
      -0.183,
    ).scale.x = 0.91;
    mesh(leg, new T.CapsuleGeometry(0.079, 0.26, 6, 16), fabric, 0, -0.594);
    box(leg, rubber, 0, -0.397, 0.044, 0.154, 0.18, 0.09, 0.039);
    box(leg, trim, s * 0.083, -0.187, 0, 0.01, 0.316, 0.036, 0.004);
    box(leg, rubber, 0, -0.754, 0, 0.153, 0.176, 0.16, 0.035);
    box(leg, rubber, 0, -0.851, 0.047, 0.164, 0.119, 0.314, 0.047);
    box(leg, trim, 0, -0.89, 0.047, 0.165, 0.021, 0.31, 0.01);
    box(root, trim, s * 0.145, 1.374, 0.09, 0.064, 0.035, 0.018);
    const arm = new T.Group();
    root.add(arm);
    arms.push(arm);
    arm.position.set(s * 0.215, 1.354, 0);
    const up =
      p.rank === 1 || (p.rank === 2 && s < 0) || (p.rank === 3 && s > 0);
    arm.rotation.z = s * (up ? 2.49 : 0.35);
    mesh(arm, new T.CapsuleGeometry(0.073, 0.183, 6, 16), fabric, 0, -0.094);
    mesh(arm, new T.CylinderGeometry(0.075, 0.075, 0.035, 20), trim, 0, -0.085);
    const elbow = new T.Group();
    arm.add(elbow);
    elbow.position.y = -0.245;
    elbow.rotation.z = s * (up ? 0.46 : -0.71);
    elbow.rotation.x = up ? -0.26 : -0.47;
    mesh(elbow, new T.CapsuleGeometry(0.063, 0.185, 5, 16), fabric, 0, -0.099);
    mesh(
      elbow,
      new T.CylinderGeometry(0.068, 0.065, 0.086, 20),
      rubber,
      0,
      -0.192,
    );
    mesh(
      elbow,
      new T.CylinderGeometry(0.069, 0.069, 0.016, 20),
      trim,
      0,
      -0.17,
    );
    box(elbow, rubber, 0, -0.283, 0.01, 0.122, 0.139, 0.119, 0.04);
    for (let j = 0; j < 4; j++)
      box(
        elbow,
        trim,
        (j - 1.5) * 0.026,
        -0.31,
        0.061,
        0.02,
        0.044,
        0.015,
        0.006,
      );
  }
  return (t: number) => {
    root.rotation.y = p.rank ? -0.19 * x : Math.sin(t * 0.54) * 0.44;
    helmet.rotation.y = Math.PI + 0.14 * Math.sin(t * 1.4 + x);
    helmet.rotation.x = 0.035 * Math.sin(t * 2);
    arms.forEach(
      (arm, i) => (arm.rotation.x = 0.09 * Math.sin(t * 2.9 + i + x)),
    );
  };
}
function Stage({ pilots }: { pilots: Pilot[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef(new T.Scene());
  const animations = useRef<Array<(t: number) => void>>([]);
  const podium = pilots.length > 1 || pilots[0].rank > 0;
  useLayoutEffect(() => {
    const canvas = ref.current!,
      s = scene.current;
    const renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    });
    const cam = new T.PerspectiveCamera(28, 1, 0.1, 35);
    const key = new T.DirectionalLight(0xfff7ed, 2.35);
    key.position.set(-3, 5, 4);
    const rim = new T.DirectionalLight(0xa1cfff, 3.2);
    rim.position.set(2, 2, -2);
    s.add(key, rim, new T.HemisphereLight(0xedf6ff, 0x9da8ba, 1.64));
    const observer = new ResizeObserver(() => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.position.set(
        0,
        podium ? 1.63 : 1.1,
        Math.max(podium ? 5.7 : 4.2, (podium ? 6.55 : 1.95) / cam.aspect),
      );
      cam.lookAt(0, podium ? 1.27 : 0.94, 0);
      cam.updateProjectionMatrix();
    });
    observer.observe(canvas);
    renderer.setAnimationLoop((t) => {
      animations.current.forEach((fn) => fn(t * 0.001));
      renderer.render(s, cam);
    });
    return () => {
      observer.disconnect();
      renderer.setAnimationLoop(null);
      renderer.dispose();
      dispose(s);
      s.clear();
    };
  }, [podium]);
  useLayoutEffect(() => {
    const s = scene.current;
    animations.current = pilots.map((p) => {
      const x = [0, 0, -1, 1][p.rank],
        h = [0, 0.59, 0.38, 0.24][p.rank];
      if (p.rank) {
        const color = ["", "#ffd83b", "#c6dcfa", "#e89360"][p.rank];
        box(s, mat(0x121d33), x, h / 2, 0, 0.99, h, 0.79, 0.019);
        box(s, mat(color), x, h - 0.023, 0, 0.99, 0.046, 0.8, 0.007);
        mesh(
          s,
          new T.PlaneGeometry(0.7, 0.178),
          label(String(p.rank), color),
          x,
          h / 2,
          0.4,
        );
      } else
        mesh(
          s,
          new T.CylinderGeometry(0.56, 0.59, 0.045, 64),
          mat(0x202d45),
          0,
          -0.026,
        );
      const update = racer(s, p, x, h);
      if (p.self)
        box(
          s,
          mat(0xffd628),
          x,
          0.004,
          0.407,
          p.rank ? 0.96 : 0.42,
          0.018,
          0.024,
        );
      return update;
    });
    return () => {
      for (const o of [...s.children]) if (!(o instanceof T.Light)) dispose(o);
    };
  }, [pilots]);
  return (
    <canvas
      ref={ref}
      className="driverCanvas"
      aria-label={podium ? "Podium" : "Driver preview"}
    />
  );
}
export function Designer() {
  const dialog = useRef<HTMLDialogElement>(null);
  const c = get().c;
  const [design, setDesign] = useState<Design>(() => ({
    suit: c.suit || cars[c.car].color,
    helmetColor: c.helmetColor || "#f0f3ff",
    visorColor: c.visorColor || "#ff911b",
    helmetSkin: 0,
    visor: 0,
  }));
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="designDialog"
      aria-label="Driver design"
      onClose={() => set({ driverSetup: false })}
    >
      <div className="pilotGrid">
        <section>
          <button
            type="button"
            className="back"
            onClick={() => dialog.current?.close()}
          >
            <ArrowLeft aria-hidden="true" /> Back
          </button>
          <h2>Driver design</h2>
          {(["suit", "helmetColor", "visorColor"] as const).map((k, i) => (
            <label key={k}>
              {["Race suit", "Helmet", "Visor"][i]}
              <input
                type="color"
                value={design[k]}
                onChange={(e) => setDesign({ ...design, [k]: e.target.value })}
              />
            </label>
          ))}
          <button
            type="button"
            className="launch"
            onClick={() => {
              config(design);
              void flush();
              dialog.current?.close();
            }}
          >
            Apply design <Check />
          </button>
        </section>
        <div>
          <Stage
            pilots={[
              {
                id: c.car,
                number: c.raceNumber || cars[c.car].number,
                self: true,
                rank: 0,
                design,
              },
            ]}
          />
        </div>
      </div>
    </dialog>
  );
}
export function Ceremony({ race: r }: { race: Race }) {
  const order = r.order,
    pos = order.indexOf(r.p) + 1,
    dnf = r.p.finish === 999999,
    podium = pos <= 3 && !dnf;
  const pilots = (
    podium ? order.slice(0, 3).filter((v) => v.finish !== 999999) : [r.p]
  ).map((v, i) => {
    const m = r.online?.members.find((m) => m.name === v.name);
    return {
      id: v.id,
      self: v === r.p,
      rank: podium ? i + 1 : 0,
      design: m?.design || (v === r.p ? r.c : defaults),
      number:
        m?.raceNumber ??
        (v === r.p ? r.c.raceNumber || cars[v.id].number : cars[v.id].number),
    };
  });
  return (
    <section className="ceremony">
      <small>{podium ? "PODIUM CEREMONY" : "PARC FERMÉ"}</small>
      <h2>
        {dnf ? "DNF" : "P" + pos}　{r.c.driver || "You"}
      </h2>
      <div>
        <Stage pilots={pilots} />
      </div>
      <div className="finishLabels">
        {podium
          ? [1, 0, 2].map((i) => (
              <span key={i} className={pilots[i]?.self ? "pilotSelf" : ""}>
                {pilots[i] &&
                  (pilots[i].self ? r.c.driver || "You" : order[i].name)}
              </span>
            ))
          : "Laps " + r.p.lap + "　/　Penalty +" + r.p.penalty + " s"}
      </div>
    </section>
  );
}
