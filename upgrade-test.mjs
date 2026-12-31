import assert from "node:assert/strict";
import { page, browser, errors } from "./browser.mjs";
try {
  const click = (name) =>
    page.evaluate((name) => {
      const b = [...document.querySelectorAll("button")].find(
        (b) => b.title === name || b.textContent.trim() === name,
      );
      if (!b) throw Error(name);
      b.click();
    }, name);
  const choose = async (cfg) =>
    page.evaluate(
      async (cfg) => (await import("/src/store.ts")).config(cfg),
      cfg,
    );
  const shot = async (name) => {
    await page.waitForTimeout(1900);
    await page.screenshot({
      path: "/tmp/upgrade-" + name + ".jpg",
      quality: 95,
      timeout: 45000,
    });
    console.log(name);
  };
  await page.waitForSelector("nav");
  await page.evaluate(async () =>
    (await import("/src/store.ts")).useUI.setState((s) => ({
      xp: s.xp + 22350,
    })),
  );
  await click("Back to modes");
  await click("Garage");
  await click("3D parts");
  await choose({ scale: 80, rim: 3, kit: 3, line: 4, tread: 1 });
  await click("Next Rims");
  await shot("fork");
  await choose({ rim: 9, tread: 3, line: 5 });
  await shot("lattice");
  await page
    .getByRole("button", { name: "Bodywork upgrades" })
    .evaluate((b) => b.click());
  await click("Next Body kit");
  await shot("sprint");
  await click("Next Engine cover");
  await shot("lid");
  await choose({ cover: 2, kit: 6 });
  await shot("scoop");
  await page
    .getByRole("button", { name: "Gearbox upgrades" })
    .evaluate((b) => b.click());
  await click("Next Transmission");
  await click("Manual");
  await shot("gears");
  assert.equal(
    await page.locator(".shiftMode button[aria-pressed=true]").innerText(),
    "Manual",
  );
  await click("Auto");
  assert.equal(await page.locator(".ratioChart div").count(), 8);
  await click("Main menu");
  await click("Single player");
  await click("Practice");
  await click("Start Practice");
  await page.waitForSelector(".hud", { timeout: 50000 });
  const config = await page.evaluate(
    async () => (await import("/src/engine.ts")).race.c,
  );
  assert.equal(config.transmission, 1);
  assert.equal(config.cover, 2);
  assert.equal(config.kit, 6);
  assert.equal(config.rim, 9);
  assert.deepEqual(errors, []);
  console.log("Parts saved in practice");
} finally {
  await browser.close();
}
