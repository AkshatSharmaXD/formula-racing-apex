import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5173, strictPort: true, watch: null, hmr: false },
});
await server.listen();
const { browser, page, snap, errors } = await import("./browser.mjs");
try {
  await page.waitForSelector("nav", { timeout: 60000 });
  const click = async (name) =>
    page.evaluate((n) => {
      const el = [...document.querySelectorAll("button")].find(
        (e) => e.title === n || e.textContent.trim() === n,
      );
      if (!el) throw Error(n);
      el.click();
    }, name);
  await page.evaluate(async () =>
    (await import("/src/store.ts")).useUI.setState((s) => ({
      xp: s.xp + 22350,
    })),
  );
  await click("Back to modes");
  await click("Garage");
  await page.waitForSelector(".rubber");
  await click("SSoft");
  await click("Next Engine mode");
  await click("Next Wing");
  await click("3D parts");
  await click("Next Rims");
  await page
    .getByRole("button", { name: "Bodywork upgrades" })
    .evaluate((b) => b.click());
  await click("Next Fin");
  await click("Next Body kit");
  await page
    .getByRole("button", { name: "Engine upgrades" })
    .evaluate((b) => b.click());
  await click("Next Engine");
  await page
    .getByRole("button", { name: "Nitro upgrades" })
    .evaluate((b) => b.click());
  await click("Next Nitro");
  await click("Wheels");
  await snap("rims");
  await click("Engine");
  await snap("motor");
  await click("Next Engine");
  await click("Nitro");
  await snap("flames");
  await click("Main menu");
  await click("Single player");
  await click("Practice");
  await click("Car setup");
  await click("Start Practice");
  await page.waitForSelector(".hud");
  await page.evaluate(async () => {
    const { race: r } = await import("/src/engine.ts");
    if (r.c.motor !== 2 || r.c.nitro !== 2 || r.c.rim !== 2)
      throw Error("missing upgrades");
    r.p.speed = 18;
  });
  await page.keyboard.down("w");
  await page.keyboard.down("n");
  await snap("nitro");
  await page.evaluate(async () => {
    const { race: r } = await import("/src/engine.ts");
    if (!r.p.firing || r.p.charge >= 100) throw Error("boost");
  });
  await page.keyboard.up("n");
  await page.keyboard.up("w");
  await page.keyboard.press("b");
  await page.waitForSelector(".strategy");
  await snap("engineer");
  await page.locator(".sets button").nth(2).click({ timeout: 60000 });
  await click("Save pit plan");
  await page.evaluate(async () => {
    const { race: r } = await import("/src/engine.ts");
    if (!r.planned || r.c.tire !== 0 || r.c.map !== 2 || r.c.wing !== 2)
      throw Error("configuration");
    const p = r.p;
    p.fuel = 44;
    p.damage = 0.45;
    p.motorWear = 0.38;
    p.d = r.route.length - 170;
    p.split = 2;
    p.x = 0;
    p.speed = 18;
    p.yaw = p.side = p.steer = 0;
    const { pitInput } = await import("/pit-drive.mjs");
    const gas = { throttle: 1, brake: 0, steer: 0, slide: false, boost: false };
    for (let i = 0; i < 1500 && !p.service; i++) r.step(1 / 120, pitInput(r));
    if (!p.service) throw Error("no service");
  });
  await snap("pit");
  await page.evaluate(async () => {
    const { race: r } = await import("/src/engine.ts");
    const limit = Math.ceil(r.p.service * 120) + 2;
    for (let i = 0; i < limit && r.p.service > 0; i++)
      r.step(1 / 120, {
        throttle: 0,
        brake: 0,
        steer: 0,
        slide: false,
        boost: false,
      });
    const p = r.p;
    if (
      p.compound !== 2 ||
      p.motorWear ||
      p.damage ||
      p.fuel !== 100 ||
      p.charge !== 100 ||
      p.stops !== 1
    )
      throw Error("maintenance");
  });
  for (const track of [5, 6, 7]) {
    await page.evaluate(async (track) => {
      const E = await import("/src/engine.ts"),
        S = await import("/src/store.ts");
      E.home();
      E.open(3);
      S.config({ track, weather: track === 7 ? 3 : 0, cam: 6 });
      E.start();
      E.race.p.d = 195;
    }, track);
    await snap("circuit" + track);
  }
  assert.deepEqual(errors, []);
  console.log("Tuning, pit and landscape checks passed");
} finally {
  await browser.close();
  await server.close();
}
