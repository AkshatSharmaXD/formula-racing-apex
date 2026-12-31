import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5199, strictPort: true, watch: null, hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const errors = [];
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).evaluate((b) => b.click());
try {
  for (const custom of [true, false]) {
    const pages = await Promise.all(
      [0, 1].map(async () => {
        const p = await browser.newPage({
          viewport: { width: 400, height: 225 },
        });
        p.setDefaultTimeout(90000);
        p.on("pageerror", (e) => errors.push(e.message));
        await p.addInitScript(() => {
          window.decoded = 0;
          const decode = AudioContext.prototype.decodeAudioData;
          AudioContext.prototype.decodeAudioData = async function (...args) {
            const buffer = await decode.apply(this, args);
            if (buffer.duration > 0) window.decoded++;
            return buffer;
          };
          const connect = AudioNode.prototype.connect;
          AudioNode.prototype.connect = function (node, ...rest) {
            if (
              this instanceof DynamicsCompressorNode &&
              node === this.context.destination
            ) {
              const meter = (window.meter = this.context.createAnalyser());
              connect.call(this, meter);
            }
            return connect.call(this, node, ...rest);
          };
        });
        await p.goto("http://localhost:5199/");
        for (const name of ["Play as guest", "Select team", "Multiplayer"])
          await click(p, name);
        await p.evaluate(async () => {
          (await import("/src/store.ts")).config({
            autoFull: false,
            scale: 40,
            quality: 0,
          });
          window.engine = await import("/src/engine.ts");
          // Keep both software WebGL contexts responsive while the server runs in real time.
          const { renderer } = await import("/src/game/render.ts");
          const render = renderer.render.bind(renderer);
          let frames = 0;
          renderer.render = (...args) => {
            if (!window.engine.race || frames++ % 240 === 0) render(...args);
          };
        });
        return p;
      }),
    );
    const [a, b] = pages;
    if (custom) {
      await click(a, "1 lap");
      await click(a, "Create party");
      await b
        .getByLabel("Party code")
        .fill((await a.locator(".code").textContent()).trim());
      await click(b, "Join");
      await a.locator(".member").nth(1).waitFor();
      await click(a, "Start race");
    } else await Promise.all(pages.map((p) => click(p, "Find unranked race")));
    const both = (fn) => Promise.all(pages.map(fn));
    console.log("starting", custom);
    await both((p) => p.waitForFunction(() => window.engine.race?.time > 0));
    await both((p) => p.keyboard.down("w"));
    await both((p) =>
      p.waitForFunction(() =>
        window.engine.race.field.every((v) => v.speed > 10),
      ),
    );
    await both((p) =>
      p.waitForFunction(() => {
        if (!window.meter || window.decoded < 4) return false;
        const values = new Float32Array(window.meter.fftSize);
        window.meter.getFloatTimeDomainData(values);
        return (
          values.some((x) => Math.abs(x) > 0.0001) &&
          values.every(Number.isFinite)
        );
      }),
    );
    console.log("Audio decoded and live mix detected");
    const states = await both((p) =>
      p.evaluate(() =>
        window.engine.race.field.map((v) => [v.name, v.d, v.speed]),
      ),
    );
    console.log(states);
    assert.equal(states[0][0][0], states[1][1][0]);
    await a.keyboard.up("w");
    await a.keyboard.down("s");
    await both((p) =>
      p.waitForFunction(
        (name) =>
          window.engine.race.field.some(
            (v) => v.name === name && v.braking && v.speed < 5,
          ),
        states[0][0][0],
      ),
    );
    await b.keyboard.up("w");
    await both((p) => p.close());
    console.log(custom ? "Code party passed" : "Unranked passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
