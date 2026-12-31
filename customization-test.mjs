import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5194, strictPort: true, watch: null, hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1088, height: 612 } });
const errors = [];
page.on("pageerror", (e) => {
  console.log(e);
  errors.push(e.message);
});
page.on("console", (m) => {
  if (m.type() === "error") {
    console.log(m.text().slice(0, 500));
    errors.push(m.text());
  }
});
const press = (name) =>
  page.getByRole("button", { name, exact: true }).evaluate((b) => b.click());
const snap = async (name) => {
  await page.waitForTimeout(820);
  await page.screenshot({ path: "previews/" + name + ".jpg" });
  console.log(name);
};
try {
  await page.goto("http://localhost:5194/");
  // A guest can design a driver too, and the design survives a reload.
  await press("Play as guest");
  await press("Select team");
  await press("Drivers");
  await press("Female");
  await press("Braids");
  await page.getByLabel("Gloves").fill("#ff2d78");
  await snap("guest-pilot");
  await press("Apply design");
  await page.evaluate(async () => {
    await (await import("/src/store.ts")).flush();
  });
  await page.reload();
  await page.getByRole("button", { name: "Drivers" }).waitFor();
  assert.deepEqual(
    await page.evaluate(async () => {
      const { c } = (await import("/src/store.ts")).get();
      return [c.build, c.hair, c.gloveColor];
    }),
    [1, 2, "#ff2d78"],
  );
  await page.context().clearCookies();
  await page.reload();
  await press("Create account");
  assert.equal(await page.locator(".designDialog").count(), 0);
  await page.locator('[name="name"]').fill("PilotCheck");
  await page.locator('[name="password"]').fill("test-driver-123");
  await press("Create account");
  await page.getByLabel("Race suit").fill("#02bc84");
  await snap("pilot");
  await press("Apply design");

  await press("Select team");
  await press("Drivers");
  assert.equal(await page.getByLabel("Race suit").inputValue(), "#02bc84");
  await page.keyboard.press("Escape");
  await page.locator(".designDialog").waitFor({ state: "detached" });
  await page.evaluate(async () => {
    await (await import("/src/store.ts")).flush();
  });
  await page.reload();
  await page.getByRole("button", { name: "Drivers" }).waitFor();
  assert.equal(await page.locator(".designDialog").count(), 0);
  console.log("First sign-in, Drivers and session restore passed");
  await page.evaluate(async () => {
    const S = await import("/src/store.ts");
    S.set({ xp: S.get().xp + 22350 });
    S.config({ quality: 0, scale: 45, autoFull: false });
  });
  await press("My team");
  await press("Create custom team");
  await page.getByLabel("Team name").fill("Vector");
  await press("Chevron");
  await snap("custom-team");
  await press("Save team");
  await page.mouse.move(780, 350);
  await page.mouse.down();
  await page.mouse.move(710, 350, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(1800);
  await snap("side-profile");
  await press("Garage");
  await press("Livery");
  await page.getByLabel("Race number").fill("01");
  assert.deepEqual(
    await page.evaluate(async () => {
      const { c } = (await import("/src/store.ts")).get();
      return [c.suit, c.pattern, c.raceNumber, c.teamName];
    }),
    ["#02bc84", 2, "01", "Vector"],
  );
  await press("3D parts");
  for (const name of [
    "Wheels",
    "Engine",
    "Gearbox",
    "Nitro",
    "Pro",
    "Bodywork",
  ]) {
    await press(name + " upgrades");
    console.log(
      name,
      await page
        .locator(".garage")
        .evaluate((el) => el.scrollHeight - el.clientHeight),
    );
  }
  await snap("body-cards");
  for (const pos of [1, 2, 3, 4, 10]) {
    await page.evaluate(async (i) => {
      const S = await import("/src/store.ts"),
        E = await import("/src/engine.ts");
      if (!E.race) {
        E.open(0);
        E.start();
      }
      const r = E.race;
      r.field.forEach(
        (v, n) => (v.finish = v === r.p ? 100 + i - 0.5 : 100 + n),
      );
      S.set({ page: "Results", xp: 22350 + i });
    }, pos);
    await page.locator(".ceremony").waitFor();
    await snap("finish-" + pos);
    assert.match(
      await page.locator(".ceremony h2").innerText(),
      new RegExp("P" + pos + "\\s"),
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
