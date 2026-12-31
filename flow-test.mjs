import { createServer } from "vite";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5197, strictPort: true, watch: null, hmr: false },
});
await server.listen();
process.env.APEX_URL = "http://localhost:5197/";
const { page, browser, snap, errors } = await import("./browser.mjs");
import assert from "node:assert/strict";
const press = (name) =>
  page.getByRole("button", { name, exact: true }).evaluate((b) => b.click());
try {
  assert.match(await page.locator("header .driver").innerText(), /#7/);
  const earn = (n) =>
    page.evaluate(
      async (n) =>
        (await import("/src/store.ts")).useUI.setState((s) => ({
          xp: s.xp + n,
        })),
      n,
    );
  assert.equal(await page.locator('nav [aria-label="Garage"]').count(), 0);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await page.locator(".options").waitFor();
  await press("Back");
  await press("Back to modes");
  assert(await page.getByRole("button", { name: "Garage" }).isDisabled());
  await snap("lockedHub");
  await earn(149);
  assert(await page.getByRole("button", { name: "Garage" }).isDisabled());
  assert.match(await page.locator(".profileLine").innerText(), /149 ?\/ ?150/);
  await earn(1);
  assert(await page.getByRole("button", { name: "Garage" }).isEnabled());
  await press("Single player");
  await snap("single");
  await press("Back to modes");
  await press("Garage");
  await snap("garageNew");
  await press("3D parts");
  for (const [group, locks] of [
    ["Bodywork", 4],
    ["Engine", 7],
    ["Nitro", 1],
  ]) {
    await press(group + " upgrades");
    assert.equal(await page.locator(".lockedPart").count(), locks);
    if (group === "Engine") await snap("lockedParts");
  }
  await earn(22200);
  for (const group of ["Bodywork", "Engine", "Nitro", "Pro"]) {
    await press(group + " upgrades");
    assert.equal(await page.locator(".lockedPart").count(), 0);
  }
  await press("Engine upgrades");
  for (const part of [
    "Engine",
    "Engine",
    "Engine",
    "Cooling",
    "Ignition",
    "Intake",
    "ECU",
    "Headers",
    "Injectors",
  ])
    await page
      .locator('[title="Next ' + part + '"]')
      .evaluate((b) => b.click());
  await page.waitForTimeout(1800);
  await snap("partsNew");
  await press("Modes");
  await press("Single player");
  await press("Statistics");
  await snap("statsNew");
  await page.locator('[title="Rotate right"]').click();
  await press("2D");
  await page.waitForSelector(".flatMap .map");
  await press("3D");
  await page.locator(".book button").filter({ hasText: "Neon Marina" }).click();
  await snap("statsNight");
  await press("Back");
  await press("Back to modes");
  await press("Next team");
  assert.match(await page.locator(".teamStamp").innerText(), /#24/);
  await snap("modesNew");
  await press("Multiplayer");
  await press("Next circuit");
  await press("5 laps");
  await press("Rain");
  await snap("partyNew");
  await press("Create party");
  await page.waitForSelector(".code");
  assert.match(
    await page.locator(".online").innerText(),
    /Port Azure.*Rain.*5 laps/s,
  );
  await press("Leave");
  await press("Back");
  await press("Settings");
  await press("Back");
  await press("Quit");
  await press("Confirm quit");
  await press("Log in or create account");
  await press("Create account");
  await page.locator("[name=name]").fill("SessionCheck");
  await page.locator("[name=password]").fill("local-test-value");
  await press("Show password");
  assert.equal(await page.locator("#password").getAttribute("type"), "text");
  await press("Hide password");
  await snap("accountNew");
  await press("Create account");
  await page.waitForSelector(".designDialog");
  assert.match(await page.locator(".teamStamp").innerText(), /#24/); // Kept from the guest.
  await press("Quit");
  await press("Confirm quit");
  await page.waitForSelector(".entry .launch");
  await page.reload();
  await page.waitForSelector(".hub", { timeout: 60000 });
  assert.match(
    await page.locator(".profileLine").textContent(),
    /SessionCheck/,
  );
  await press("Log out");
  await page.waitForSelector(".welcome");
  await page.reload();
  await page.waitForSelector(".welcome", { timeout: 60000 });
  assert.deepEqual(errors, []);
  console.log("Navigation, garage, statistics and party passed");
} finally {
  await browser.close();
  await server.close();
}
