import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5173, strictPort: true, watch: null, hmr: false },
});
await server.listen();
const { browser, page, snap, errors } = await import("./browser.mjs");
try {
  await page.waitForSelector("nav", { timeout: 60000 });
  await snap("polish");
  await page.evaluate(async () => {
    const S = await import("/src/store.ts"),
      E = await import("/src/engine.ts");
    const assert = (c, m) => {
      if (!c) throw Error(m);
    };
    const wait = () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const click = async (name) => {
      const b = Array.from(document.querySelectorAll("button")).find(
        (x) => x.textContent.trim() === name || x.title === name,
      );
      if (!b) throw Error("missing " + name);
      b.click();
      await wait();
    };
    const key = (code, down = true) =>
      window.dispatchEvent(
        new KeyboardEvent(down ? "keydown" : "keyup", { code }),
      );
    S.set({ xp: S.get().xp + 22350 });
    await wait();
    await click("Back to modes");
    await click("Garage");
    S.config({ car: 1 });
    assert(S.get().c.car === 1, "car");
    await click("Main menu");
    await click("Single player");
    await click("Settings");
    await click("03Driving");
    await click("Next Gearbox");
    assert(!S.get().c.auto, "auto");
    await click("Next Gearbox");
    await click("Back");
    await click("Quick Race");
    await click("Start Quick Race");
    key("KeyW");
    await wait();
    assert(E.race.falseStart, "false start");
    E.race.time = 0.1;
    await wait();
    assert(E.race.p.speed > 0 && E.race.field[1].speed > 0, "speed");
    key("KeyW", false);
    key("KeyA");
    await wait();
    assert(E.race.p.steer < 0, "steering");
    key("KeyA", false);
    key("Escape");
    await wait();
    assert(S.get().page === "Pause", "pause");
    await click("Resume");
    key("Escape");
    await wait();
    await click("Restart");
    assert(E.race.time < 0, "restart");
    E.race.time = 1;
  });
  await snap("grid2");
  await page.keyboard.press("c");
  await snap("inside2");
  await page.evaluate(async () => {
    const S = await import("/src/store.ts"),
      E = await import("/src/engine.ts");
    const wait = () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (let i = 2; i <= 8; i++) {
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyC" }));
      await wait();
      if (E.race.c.cam !== i % 8) throw Error("camera");
    }
    for (const [mode, track] of [
      [2, 1],
      [3, 2],
      [3, 3],
      [3, 4],
      [3, 5],
      [3, 6],
      [3, 7],
      [1, 0],
    ]) {
      E.home();
      S.config({ track, weather: track % 4 });
      E.open(mode);
      if (mode === 1) E.newSeason();
      await wait();
      document.querySelector(".primary").click();
      await wait();
      if (E.race?.mode !== mode || E.race.route.id !== track)
        throw Error("mode or track");
      console.log("Rendered", mode, track);
    }
    const r = E.race;
    r.time = 10;
    const { drive } = await import("/race-input.mjs");
    for (let n = 0; n < 36000 && !r.p.finish; n++)
      r.step(1 / 60, drive(r.route, r.p, 45));
    if (!r.p.finish) throw Error("race incomplete");
    await wait();
    if (
      S.get().page !== "Results" ||
      S.career.round !== 1 ||
      S.career.points.reduce((a, b) => a + b) !== 101
    )
      throw Error("championship");
  });
  await snap("results");
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser.close();
  await server.close();
}
