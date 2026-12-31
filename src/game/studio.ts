import { compounds } from "./strategy";
import { lineColor } from "./parts";
import type { Config } from "./data";
import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { vehicle } from "./car";
import {
  aspect,
  dispose,
  scene,
  box,
  mat,
  mesh,
  renderer,
  widen,
} from "./render";
export class Studio {
  s = scene();
  camera = new T.PerspectiveCamera(29, 1, 0.05, 80);
  model?: ReturnType<typeof vehicle>;
  key = "";
  angle = 0;
  private orbit = 0;
  private lastView = -1;
  focus = 0;
  first = true;
  lastFrame = "";
  movingUntil = 0;
  offset = 0.202;
  constructor() {
    const s = this.s;
    s.background = new T.Color(0x040811);
    const wall = mat(0x02050d, 0.02, 0.93);
    for (let i = -18; i <= 18; i++) {
      box(s, wall, i * 1.22, 2, -5, 1.205, 5, 0.09);
      box(s, mat(0x141821), i * 1.22, 0.28, -4.86, 1.21, 0.53, 0.22);
      for (let j = 0; j < 2; j++)
        box(
          s,
          new T.MeshBasicMaterial({ color: j ? 0x79a5bf : 0xe3faff }),
          i * 1.22,
          1.17 + j * 0.104,
          -4.92,
          1.195,
          j ? 0.022 : 0.062,
          0.04,
        );
      if (i % 3 === 0)
        box(
          s,
          new T.MeshBasicMaterial({ color: 0x576677 }),
          i * 1.22,
          2.7,
          -4.91,
          0.039,
          2.46,
          0.04,
        ).rotation.z = -0.59;
    }
    const floor = new Reflector(new T.PlaneGeometry(60, 60), {
      textureWidth: 768,
      textureHeight: 512,
      multisample: 0,
    });
    floor.rotation.x = -Math.PI / 2;
    s.add(floor);
    const shader = floor.material as T.ShaderMaterial;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "vec4 base = texture2DProj( tDiffuse, vUv );",
        `
 vec2 uv=vUv.xy/vUv.w;
 float noise=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
 vec4 base=vec4(0.);
 for(int i=0;i<14;i++){float t=(float(i)+noise-7.)*.004;base+=texture2D(tDiffuse,uv+vec2(t*.29,t*1.6))/14.;}
 `,
      )
      .replace(
        "blendOverlay( base.rgb, color )",
        "base.rgb*.19+vec3(.008,.013,.023)*(.64+noise*.48)",
      );
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!,
      g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "white");
    g.addColorStop(0.5, "#ffffff85");
    g.addColorStop(1, "#ffffff00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const map = new T.CanvasTexture(c);
    for (const [y, h, opacity] of [
      [1.18, 3, 0.44],
      [1.17, 0.39, 0.65],
    ]) {
      mesh(
        s,
        new T.PlaneGeometry(32, h),
        new T.MeshBasicMaterial({
          map,
          color: 0x6597ce,
          transparent: true,
          opacity,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
        0,
        y,
        -4.59,
      );
    }
    for (const [x, y, z, color, i] of [
      [-3, 5, 4, 0xffffff, 1.6],
      [4, 3, -4, 0xa4ceff, 3],
      [1, 5, 0, 0xffffff, 0.7],
    ]) {
      const l = new T.DirectionalLight(color, i);
      l.position.set(x, y, z);
      s.add(l);
    }
    s.environmentIntensity = 0.84;
    const shadow = mesh(
      s,
      new T.PlaneGeometry(3.55, 6.9),
      new T.MeshBasicMaterial({ map, transparent: true, color: 0 }),
      0,
      0.009,
      0,
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.name = "shade";
  }
  draw(
    id: number,
    paint: number,
    time: number,
    garage: boolean,
    c: Config,
    dt: number,
    teamCamera = 0,
    teamScreen = false,
  ) {
    const key = [
      id,
      paint,
      c.teamName,
      c.rimTint,
      c.special,
      c.helmetSkin,
      c.helmetColor,
      c.visorColor,
      c.helmetTrim,
      c.visor,
      c.finish,
      c.lettering,
      c.driver,
      c.primary,
      c.secondary,
      c.boostType,
      c.diffuser,
      c.raceNumber,
      c.pattern,
      c.line,
      c.rim,
      c.tread,
      c.cover,
      c.transmission,
      c.kit,
      c.fin,
      c.motor,
      c.intake,
      c.injection,
      c.ecu,
      c.cooling,
      c.exhaust,
      c.ignition,
      c.nitro,
      c.wing,
    ].join();
    // The turntable runs only inside the garage. Close-ups stay on the visible side.
    const mode = garage ? this.focus : -1;
    if (this.lastView !== mode) {
      this.orbit = 0;
      this.lastView = mode;
    }
    if (garage && !document.hidden) this.orbit += dt;
    const frame = [
      key,
      c.tire,
      teamCamera,
      garage ? this.focus : 0,
      garage ? this.orbit : this.angle,
    ].join();
    if (frame !== this.lastFrame) {
      this.lastFrame = frame;
      this.movingUntil = this.first ? time : time + 1.65;
    } else if (
      time > this.movingUntil &&
      !(garage && (this.focus === 4 || this.focus === 5))
    )
      return;
    if (this.key !== key) {
      if (this.model) dispose(this.model.root);
      const heading = this.model?.root.rotation.y;
      const open = this.model?.cover.rotation.x ?? 0;
      this.model = vehicle(id, paint, true, undefined, c);
      this.model.cover.rotation.x = open;
      if (heading !== undefined) this.model.root.rotation.y = heading;
      this.s.add(this.model.root);
      this.key = key;
    }
    this.model!.stripeColor.color.set(lineColor(c, c.tire));
    this.model!.applyTire(compounds[c.tire].color, c.tire);
    const view = garage ? this.focus : teamCamera === 2 ? 2 : 0;
    const helmetView = teamCamera === 3 || view === 7;
    const wingView = teamCamera === 1;
    const yaw = wingView
      ? 2.81
      : teamCamera === 2
        ? 1.84
        : helmetView
          ? 2.28 + (garage ? 0.13 * Math.sin(this.orbit * 0.6) : 0)
          : [2.34, 1.91, 1.84, 0.24, 0.39, 1.02, 1.19][view] +
            (garage
              ? view === 0
                ? this.orbit * 0.24
                : Math.sin(this.orbit * 0.63) * 0.19
              : this.angle);
    this.model!.cover.visible = view !== 5;
    this.model!.cockpitGuard.visible = !helmetView;
    this.model!.flame.visible = view === 4 && c.nitro > 0;
    this.model!.flame.scale.z = 1 + 0.21 * Math.sin(33 * time);
    const blend = this.first ? 1 : 1 - Math.exp(-dt * 10);
    this.model!.cover.rotation.x +=
      ((view === 2 || view === 5 ? 1.74 : 0) - this.model!.cover.rotation.x) *
      (1 - Math.exp(-dt * 5));
    const delta = yaw - this.model!.root.rotation.y;
    this.model!.root.rotation.y +=
      blend * Math.atan2(Math.sin(delta), Math.cos(delta));
    this.s.getObjectByName("shade")!.rotation.z = this.model!.root.rotation.y;
    const cam = this.camera,
      width = 900 * aspect();
    const from = cam.position.clone(),
      orientation = cam.quaternion.clone();
    cam.aspect = aspect();
    cam.fov = widen(29);
    cam.position.set(0, 2.17, 9.92);
    if (view === 3) {
      const target = new T.Vector3(0, 0.27, 2).applyQuaternion(
        this.model!.root.quaternion,
      );
      cam.position.copy(target).add(new T.Vector3(0, 0.32, 2.75));
      cam.lookAt(target);
    } else if (view === 5 || view === 6) {
      const target = (
        view === 5
          ? new T.Vector3(0, 0.755, 1.59)
          : new T.Vector3(0, 0.814, 1.02)
      ).applyQuaternion(this.model!.root.quaternion);
      cam.position
        .copy(target)
        .add(
          view === 5
            ? new T.Vector3(0, 1.29, 0.86)
            : new T.Vector3(0, 1.39, 2.94),
        );
      cam.lookAt(target);
    } else if (wingView) {
      const target = new T.Vector3(0, 0.225, -2.38).applyQuaternion(
        this.model!.root.quaternion,
      );
      cam.position.copy(target).add(new T.Vector3(0, 1.42, 4.46));
      cam.lookAt(target);
    } else if (helmetView) {
      const target = new T.Vector3(0, 0.84, 0.035).applyQuaternion(
        this.model!.root.quaternion,
      );
      cam.position.copy(target).add(new T.Vector3(0, 0.55, 1.24));
      cam.lookAt(target);
    } else if (view === 1 || view === 2) {
      const target = (
        view === 1
          ? new T.Vector3(-0.73, 0.406, -1.68)
          : new T.Vector3(-0.14, 0.775, 1.04)
      ).applyQuaternion(this.model!.root.quaternion);
      cam.position
        .copy(target)
        .add(
          new T.Vector3(
            0,
            view === 1 ? 0.48 : 2.05,
            teamCamera === 2 ? 2.39 : view === 1 ? 2.61 : 2.42,
          ),
        );
      cam.lookAt(target);
    } else cam.lookAt(0, 0.56, 0);
    cam.position.lerp(from, 1 - blend);
    cam.quaternion.slerp(orientation, 1 - blend);
    this.offset +=
      ((wingView
        ? 0.176
        : view === 4
          ? 0.148
          : !helmetView && !view
            ? 0.204
            : 0.202) -
        this.offset) *
      blend;
    this.first = false;
    cam.setViewOffset(
      width,
      900,
      -width * this.offset,
      900 * 0.031,
      width,
      900,
    );
    this.model!.engineBay.visible = this.model!.cover.rotation.x > 0.025;
    this.model!.spinGears?.(time * 1.6);
    renderer.render(this.s, cam);
  }
}
