import { createServer } from "vite";
import assert from "node:assert/strict";
import { chromium } from "playwright";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5195, strictPort: true, watch: null, hmr: false },
});
await server.listen();
const base = "http://localhost:5195/";
const api = async (action, token, b = {}) => {
  const res = await fetch(base + "api/apex/" + action, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(b),
  });
  return res.json();
};
let browser;
try {
  const credentials = { name: "Racer01", password: "local-test-account" };
  const a = await api("register", "", credentials);
  assert(a.token, JSON.stringify(a));
  assert((await api("register", "", credentials)).error);
  assert(
    (await api("login", "", { ...credentials, password: "wrong-password" }))
      .error,
  );
  await api("save", a.token, { profile: { xp: 155 } });
  await api("logout", a.token);
  assert((await api("save", a.token, { profile: {} })).error);
  const b = await api("login", "", credentials);
  assert.equal(b.profile.xp, 0); // The client cannot grant XP.
  const g = await api("guest", "");
  assert.deepEqual(await api("save", g.token, { profile: {} }), {});
  const party = await api("create", b.token, {
    car: 9,
    track: 3,
    laps: 1,
    paint: "#123456",
    raceNumber: "01",
    suit: "#22aa55",
    pattern: 3,
    team: "Falcons",
  });
  assert.equal(party.members[0].raceNumber, "01");
  assert.equal(party.members[0].design.suit, "#22aa55");
  assert.equal(party.members[0].pattern, 0);
  assert.equal(party.members[0].team, "Haase");
  assert.equal(party.members[0].paint, "#e1edff");
  assert((await api("join", g.token, { code: "000ZZZ" })).error);
  assert.equal(
    (await api("join", g.token, { code: party.code })).members.length,
    2,
  );
  assert((await api("start", g.token)).error);
  assert((await api("start", b.token)).running);
  await api("sync", b.token);
  await api("sync", g.token);
  await new Promise((r) => setTimeout(r, 5300));
  for (let i = 0; i < 4; i++) {
    await api("sync", g.token, { input: { throttle: 1 } });
    await new Promise((r) => setTimeout(r, 230));
  }
  const race = await api("sync", b.token);
  assert(race.members[1].state.speed > 3);
  assert.equal(race.members[0].state.speed, 0);
  await api("leave", g.token);
  await api("leave", b.token);
  await api("quick", g.token);
  assert((await api("quick", b.token)).running);
  await api("leave", g.token);
  await api("leave", b.token);
  console.log(
    "Account persistence, guest isolation, invite codes, host control, remote motion and public pairing passed",
  );
  const large = await api("create", b.token);
  for (let i = 1; i <= 8; i++) {
    const peer = await api("guest", "");
    const joined = await api("join", peer.token, { code: large.code });
    if (i === 8) assert.equal(joined.error, "Party full");
    else assert.equal(joined.members.length, i + 1);
  }
  assert.equal((await api("start", b.token)).members.length, 8);
  if (process.env.APEX_API_ONLY)
    console.log("Eight-driver grid and limit passed");
  else {
    browser = await chromium.launch({
      executablePath: process.env.CHROME,
      args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
    });
    const page = await browser.newPage({
      viewport: { width: 960, height: 540 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base);
    const click = async (name) =>
      page
        .getByRole("button", { name, exact: true })
        .evaluate((b) => b.click(), undefined, { timeout: 60000 });
    const snap = async (name) => {
      await page.waitForTimeout(450);
      await page.screenshot({ path: "/tmp/" + name + ".jpg", timeout: 60000 });
    };
    await page.waitForSelector(".entry", { timeout: 60000 });
    await snap("auth");
    await click("Play as guest");
    await page.waitForSelector(".teams");
    await snap("teams");
    await click("Select team");
    await snap("hub");
    await click("My team");
    assert(await page.locator(".builder").isDisabled());
    await page.evaluate(async () => {
      const S = await import("/src/store.ts");
      S.set({ xp: S.get().xp + 600 });
    });
    await click("Create custom team");
    await page.getByLabel("Team name").fill("Falcons");
    await click("Save team");
    assert.match(await page.locator(".teamStamp").textContent(), /Falcons/);
    await page.reload();
    await page.waitForSelector(".hub");
    assert.match(await page.locator(".teamStamp").textContent(), /Falcons/);
    await click("My team");
    assert(await page.locator(".builder").isDisabled());
    await click("Back");
    await click("Multiplayer");
    await click("Create party");
    await page.waitForSelector(".code");
    const code = (await page.locator(".code").textContent()).trim();
    const peer = await api("guest", "");
    assert((await api("join", peer.token, { code })).members.length === 2);
    await page.waitForSelector(".member + .member");
    await snap("party");
    await click("Start race");
    await page.waitForSelector(".hud", { timeout: 60000 });
    const next = await api("sync", peer.token);
    assert(next.running);
    await snap("multiplayer");
    const racing = (fn) =>
      page.evaluate(async (source) => {
        const { race } = await import("/src/engine.ts");
        return new Function("race", "return " + source)(race);
      }, fn);
    const synced = async () => {
      const time = await racing("race.time");
      for (let i = 0; i < 100; i++) {
        await api("sync", peer.token);
        if ((await racing("race?.time ?? -9")) > time) return;
        await page.waitForTimeout(100);
      }
      assert.fail("Race stopped syncing");
    };
    // A finished pit job must not linger, or the engine stays silent.
    await racing("(race.p.job = { duration: 1 })");
    await synced();
    assert.equal(await racing("race.p.job === undefined"), true);
    // Several failed requests in a row must not end the race.
    let dropped = 0;
    await page.route("**/api/apex/sync", (route) => {
      dropped++;
      return route.abort();
    });
    while (dropped < 4) {
      await api("sync", peer.token);
      await page.waitForTimeout(100);
    }
    await page.unroute("**/api/apex/sync");
    await synced();
    console.log("Pit job cleanup and reconnect passed");
    assert.deepEqual(errors, []);
    console.log("Browser guest, team selection, party and live race passed");
  }
} finally {
  await browser?.close();
  await server.close();
}
