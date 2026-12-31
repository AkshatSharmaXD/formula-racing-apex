import { gameService } from "./race-server.mjs";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
// Shift the service clock instead of waiting for real timeouts.
const clock = Date.now;
let skew = 0;
Date.now = () => clock() + skew;
const service = gameService(":memory:");
const hosted = gameService(":memory:", true);
async function raw(
  action,
  body,
  { token, cookie, headers, target = service } = {},
) {
  const req = Object.assign(Readable.from([Buffer.from(body)]), {
    method: "POST",
    url: "/api/apex/" + action,
    headers: {
      host: "localhost",
      "content-type": "application/json",
      ...(token ? { authorization: "Bearer " + token } : {}),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    socket: { remoteAddress: "127.0.0.1" },
  });
  const res = {
    statusCode: 200,
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end(v) {
      this.data = JSON.parse(v);
    },
  };
  await target.middleware(req, res);
  return res;
}
const call = async (action, token, body = {}) =>
  (await raw(action, JSON.stringify(body), { token })).data;
const guest = async () => (await call("guest")).token;
const settle = () => new Promise((r) => setTimeout(r, 60));
const checks = {
  async "malformed input never exposes internal errors"() {
    const token = await guest();
    const internal = /undefined|null|JSON|convert|primitive|SQL|token/i;
    for (const body of ["null", "[]", "1", "{", '"x"'])
      assert.doesNotMatch((await raw("login", body)).data.error, internal);
    const party = await call("create", token, { team: { toString: 1 } });
    assert.equal(party.members?.[0].team, "Red Bison", party.error);
  },
  async "only profile saves accept large bodies"() {
    const body = JSON.stringify({ pad: "x".repeat(200000) });
    assert.match((await raw("guest", body)).data.error ?? "", /large/);
    const { token } = await call("register", "", {
      name: "BigSave",
      password: "local-test-only",
    });
    const profile = { xp: 1, ghost: "x".repeat(200000) };
    assert.deepEqual(await call("save", token, { profile }), {});
  },
  async "cross-origin requests are rejected"() {
    const res = await raw("guest", "{}", {
      headers: { origin: "http://evil.example" },
    });
    assert.equal(res.data.error, "Invalid origin");
  },
  async "a second tab keeps the first tab in its race"() {
    const login = await raw(
      "register",
      JSON.stringify({ name: "TwoTabs", password: "local-test-only" }),
      { headers: { "x-apex-client": "game" } },
    );
    const cookie = login.headers["Set-Cookie"].split(";")[0];
    const mine = async (action, body = {}) =>
      (await raw(action, JSON.stringify(body), { cookie })).data;
    const { code } = await mine("create");
    await mine("restore");
    assert.equal((await mine("room")).code, code);
    // The first tab must not steer or close a room opened by the second tab.
    const next = await mine("create");
    assert.equal((await mine("sync", { room: code })).error, "Room closed");
    await mine("leave", { room: code });
    assert.equal((await mine("room")).code, next.code);
    await mine("leave", { room: next.code });
    assert.equal((await mine("room")).error, "Room closed");
  },
  async "a driver who never loads cannot hold the grid"() {
    const [a, b] = [await guest(), await guest()];
    const { code } = await call("create", a);
    await call("join", b, { code });
    await call("start", a);
    for (let i = 0; i < 2; i++) {
      skew += 20000;
      await call("sync", a);
      await call("room", b);
    }
    await settle();
    const race = await call("sync", a);
    assert.deepEqual(
      race.members.map((m) => !!m.left),
      [false, true],
    );
    assert(race.time > -5);
  },
  async "matchmaking skips a rival who disconnected"() {
    const [a, b, c] = [await guest(), await guest(), await guest()];
    await call("quick", a);
    skew += 10000;
    assert.equal((await call("quick", b)).running, false);
    const race = await call("quick", c);
    assert(race.running);
    assert.equal(race.members.length, 2);
  },
  async "XP comes only from laps that had time to happen"() {
    const { token } = await call("register", "", {
      name: "Cheater",
      password: "local-test-only",
    });
    const claim = async (body) => (await call("progress", token, body)).xp;
    await call("save", token, { profile: { xp: 99999 } });
    assert.equal(await claim({ laps: 5 }), 0);
    await call("solo", token, { mode: 0, track: 0, laps: 3 });
    assert.equal(await claim({ laps: 3, done: true }), 0);
    skew += 35000;
    assert.equal(await claim({ laps: 3, done: true }), 50);
    skew += 65000;
    assert.equal(await claim({ laps: 99, done: true }), 250);
    assert.equal(await claim({ laps: 99, done: true }), 250);
    assert((await call("solo", token, { mode: 0, laps: 1 })).error);
  },
  async "an account runs one race at a time"() {
    const credentials = { name: "Parallel", password: "local-test-only" };
    const a = (await call("register", "", credentials)).token;
    const b = (await call("login", "", credentials)).token;
    await call("solo", a, { mode: 3, track: 3 });
    await call("solo", b, { mode: 3, track: 3 });
    skew += 30000;
    await call("progress", a, { laps: 1 });
    assert.equal((await call("progress", b, { laps: 1 })).xp, 50);
    await call("create", a);
    assert.equal((await call("progress", b, { laps: 2 })).xp, 50);
  },
  async "a second device can sign in and out during a race"() {
    const credentials = { name: "TwoDevices", password: "local-test-only" };
    const a = (await call("register", "", credentials)).token;
    const { code } = await call("create", a);
    const b = (await call("login", "", credentials)).token;
    await call("logout", b);
    assert.equal((await call("room", a, { room: code })).code, code);
    await call("logout", a);
    assert.match(
      (await call("join", await guest(), { code })).error,
      /not found/,
    );
  },
  async "locked liveries and team names stay locked in a party"() {
    const token = await guest();
    const look = {
      team: "Falcons",
      pattern: 3,
      helmetSkin: 1,
      paint: "#123456",
    };
    const mine = async () => {
      const { members } = await call("create", token, look);
      const { team, pattern, design, paint } = members[0];
      return [team, pattern, design.helmetSkin, paint];
    };
    assert.deepEqual(await mine(), ["Red Bison", 0, 0, "#142760"]);
    await call("solo", token, { mode: 3, track: 0 });
    skew += 200 * 35000;
    await call("progress", token, { laps: 200 });
    assert.deepEqual(await mine(), ["Falcons", 3, 1, "#123456"]);
  },
  async "a party accepts only valid driver designs"() {
    const token = await guest();
    const design = async (look) =>
      (await call("create", token, look)).members[0].design;
    const good = { build: 1, suitStyle: 3, hair: 2, gloveColor: "#ff2d78" };
    const seen = await design(good);
    for (const k in good) assert.equal(seen[k], good[k]);
    const bad = await design({
      build: 9,
      suitStyle: "x",
      hair: -4,
      gloveColor: "url(x)",
      hairColor: { a: 1 },
    });
    assert([0, 1].includes(bad.build) && bad.suitStyle === 0);
    assert.equal(bad.hair, 0);
    assert.equal(bad.gloveColor + bad.hairColor, "");
  },
  async "every multiplayer car performs the same"() {
    const [a, b] = [await guest(), await guest()];
    const { code } = await call("create", a, { car: 9, track: 0 });
    await call("join", b, { code, car: 2 });
    await call("start", a);
    const input = { throttle: 1 };
    let race;
    do {
      await call("sync", a, { input });
      race = await call("sync", b, { input });
      await settle();
    } while (race.time < 2.5);
    const [x, y] = race.members.map((m) => m.state);
    assert.notEqual(x.id, y.id);
    assert(x.speed > 10);
    assert(Math.abs(x.speed - y.speed) < 0.001, `${x.speed} ${y.speed}`);
  },
  async "a guest can only become one account"() {
    const cookie = "apex_session=" + (await guest());
    const mine = async (action, body = {}) =>
      (await raw(action, JSON.stringify(body), { cookie })).data;
    await mine("solo", { mode: 3, track: 0 });
    skew += 35000;
    assert.equal((await mine("progress", { laps: 1 })).xp, 50);
    const join = (name) =>
      mine("register", { name, password: "local-test-only" });
    const both = await Promise.all([join("Upgrade1"), join("Upgrade2")]);
    assert.deepEqual(both.map((a) => a.profile?.xp).sort(), [0, 50]);
  },
  async "scripts cannot read the session cookie's token"() {
    const cookie = "apex_session=" + (await guest());
    for (const action of ["guest", "restore"]) {
      const { data } = await raw(action, "{}", { cookie });
      assert.match(data.name, /^Guest-/);
      assert.equal(data.token, undefined);
    }
  },
  async "one account cannot be saved in a flood"() {
    const token = await guest();
    let last;
    for (let i = 0; i < 121; i++)
      last = await raw("save", '{"profile":{}}', { token });
    assert.equal(last.statusCode, 429);
    assert.deepEqual(await call("save", await guest(), { profile: {} }), {});
  },
  async "guest saves have a size limit"() {
    const save = async (n) =>
      call("save", await guest(), { profile: { ghost: "x".repeat(n) } });
    assert.deepEqual(await save(500000), {});
    assert.match((await save(1100000)).error, /large/);
  },
  async "guessing one password or a party code is limited"() {
    skew += 60000;
    const tries = async (n, action, body, token) => {
      let last;
      for (let i = 0; i < n; i++)
        last = (await call(action, token, body)).error;
      return last;
    };
    const login = { name: "TwoTabs", password: "wrong-password" };
    assert.match(await tries(20, "login", login), /Incorrect/);
    assert.match(
      await tries(1, "login", { ...login, name: "twotabs" }),
      /Too many/,
    );
    const token = await guest();
    assert.match(
      await tries(100, "join", { code: "000000" }, token),
      /not found/,
    );
    assert.match(await tries(1, "join", { code: "000000" }, token), /Too many/);
    skew += 60000;
  },
  async "guest names cannot be registered"() {
    const body = { name: "Guest-12ab34", password: "local-test-only" };
    assert.match((await call("register", "", body)).error, /reserved/);
  },
  async "the HTTPS proxy sets the client address and a secure cookie"() {
    const from = (ip, action = "guest", body = {}) =>
      raw(action, JSON.stringify(body), {
        target: hosted,
        headers: { "x-forwarded-for": ip, "x-apex-client": "game" },
      });
    for (let i = 0; i < 40; i++) await from("203.0.113.1");
    assert.equal((await from("203.0.113.1")).statusCode, 429);
    const body = { name: "Secure", password: "local-test-only" };
    const res = await from("203.0.113.2", "register", body);
    assert.match(res.headers["Set-Cookie"], /; Secure/);
  },
  async "sign-in attempts are limited"() {
    let error;
    for (let i = 0; i < 41 && !error; i++) error = (await call("guest")).error;
    assert.match(error, /Too many requests/);
  },
};
let failed = 0;
for (const [name, check] of Object.entries(checks))
  try {
    await check();
    console.log("ok", name);
  } catch (e) {
    failed++;
    console.log("FAIL", name, "·", e.message.split("\n")[0]);
  }
service.close();
hosted.close();
Date.now = clock;
assert.equal(failed, 0);
