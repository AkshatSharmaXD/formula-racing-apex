import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5205, strictPort: true, watch: null, hmr: false },
});
await server.listen();
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://localhost:5205/");
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).evaluate((b) => b.click());
  for (const name of ["Play as guest", "Select team", "Multiplayer"])
    await click(name);
  await p.evaluate(async () => {
    (await import("/src/store.ts")).config({
      quality: 0,
      scale: 45,
      autoFull: false,
    });
  });
  async function snap(name) {
    await p.locator(".roomRules").waitFor();
    await p.screenshot({ path: "/tmp/lobby-" + name + ".jpg", quality: 92 });
    assert(
      await p
        .locator(".online")
        .evaluate(
          (e) =>
            e.getBoundingClientRect().bottom <= innerHeight &&
            e.getBoundingClientRect().top >= 0 &&
            e.scrollWidth <= e.clientWidth + 1,
        ),
    );
  }
  await snap("setup");
  await click("Next circuit");
  await click("5 laps");
  await click("Rain");
  await click("Create party");
  await p.locator(".code").waitFor();
  await snap("custom");
  assert(await p.getByRole("button", { name: "Start race" }).isDisabled());
  await click("Leave");
  await click("Find unranked race");
  await p.locator(".rivalSearch").waitFor();
  await snap("unranked");
  await click("Cancel search");
  await click("Create party");
  await p.locator(".code").waitFor();
  await p.keyboard.press("Escape");
  await click("Back");
  await p.locator(".hub").waitFor();
  await p.evaluate(async () =>
    (await import("/src/store.ts")).useUI.setState((s) => ({ xp: s.xp + 150 })),
  );
  await click("Garage");
  await p.locator(".garage").waitFor();
  await click("Modes");
  await click("Single player");
  await p.locator("nav").waitFor();
  assert.equal(await p.locator("nav button").count(), 6);
  assert.equal(await p.locator('nav [aria-label="Garage"]').count(), 0);
  await p.keyboard.press("ArrowUp");
  await p.keyboard.press("Enter");
  await p.locator(".options").waitFor();
  await click("Back");
  await click("Statistics");
  await p.locator(".Statistics").waitFor();
  await click("Back");
  await click("Back to modes");
  await p.locator(".hub").waitFor();
  console.log(
    "Hub Garage, six menu entries, keyboard to Settings and Statistics passed",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Lobby layouts, host lock, leave, search cancellation, Escape and return passed",
  );
} finally {
  await b.close();
  await server.close();
}
