import * as T from "three";

// World-space puffs stay behind as the wheels move away.
export class TireSmoke {
  root = new T.Group();
  cursor = 0;
  timer = 0;
  puffs: { sprite: T.Sprite; age: number; side: number; strength: number }[] =
    [];
  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    for (let i = 0; i < 54; i++) {
      const a = Math.random() * Math.PI * 2,
        d = Math.random() * 32,
        x = 64 + d * Math.cos(a),
        y = 64 + d * Math.sin(a);
      const cloud = ctx.createRadialGradient(
        x,
        y,
        0,
        x,
        y,
        16 + Math.random() * 16,
      );
      cloud.addColorStop(0, "rgba(239,242,246,.24)");
      cloud.addColorStop(1, "rgba(239,242,246,0)");
      ctx.fillStyle = cloud;
      ctx.fillRect(0, 0, 128, 128);
    }
    const map = new T.CanvasTexture(canvas);
    for (let i = 0; i < 60; i++) {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({ map, transparent: true, depthWrite: false }),
      );
      sprite.visible = false;
      this.root.add(sprite);
      this.puffs.push({ sprite, age: 1, side: 0, strength: 0 });
    }
  }
  draw(dt: number, here: T.Vector3, a: number, emit: boolean, heavy: boolean) {
    this.timer -= dt;
    if (emit && this.timer <= 0) {
      this.timer = 0.032;
      for (const side of [-1, 1]) {
        const p = this.puffs[this.cursor++ % this.puffs.length];
        p.age = 0;
        p.side = side;
        p.strength = heavy ? 0.46 : 0.24;
        p.sprite.visible = true;
        p.sprite.material.rotation = Math.random() * 6;
        p.sprite.position
          .set(side * 0.83, 0.15, 1.76)
          .applyAxisAngle(new T.Vector3(0, 1, 0), -a)
          .add(here);
      }
    }
    for (const p of this.puffs) {
      const s = p.sprite;
      if (!s.visible) continue;
      p.age += dt * 1.22;
      if (p.age >= 1) {
        s.visible = false;
        continue;
      }
      s.position.y += dt * (0.52 + p.age * 0.59);
      s.position.x += dt * (0.28 + p.side * 0.23);
      s.material.rotation += dt * p.side * 0.61;
      s.material.opacity = (1 - p.age) ** 1.6 * p.strength;
      s.scale.setScalar(0.78 + 2.9 * p.age);
    }
  }
}
