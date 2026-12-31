import { gameService } from "./race-server.mjs";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
const path = mkdtempSync(tmpdir() + "/apex-test-");
let service = gameService(path),
  cookie = "";
async function call(action, data = {}) {
  const req = Object.assign(
    Readable.from([Buffer.from(JSON.stringify(data))]),
    {
      method: "POST",
      url: "/api/apex/" + action,
      headers: {
        cookie,
        "content-type": "application/json",
        "x-apex-client": "game",
      },
      socket: { remoteAddress: "127.0.0.1" },
    },
  );
  let response;
  await service.middleware(req, {
    setHeader(k, v) {
      if (k === "Set-Cookie") {
        assert(v.includes("HttpOnly"));
        cookie = v.split(";")[0];
      }
    },
    end(v) {
      response = JSON.parse(v);
    },
  });
  assert(!response.error, response.error);
  return response;
}
try {
  const credentials = { name: "TestDriver", password: "local-test-only" };
  assert(!(await call("register", credentials)).token);
  await call("save", { profile: { xp: 9000, team: "Kept" } });
  await call("solo", { mode: 3, track: 0 });
  const now = Date.now;
  Date.now = () => now() + 120000;
  assert.equal((await call("progress", { laps: 2 })).xp, 100);
  Date.now = now;
  service.close();
  service = gameService(path);
  assert.deepEqual((await call("restore")).profile, { team: "Kept", xp: 100 });
  const prior = cookie;
  await call("logout");
  cookie = prior;
  assert.deepEqual(await call("restore"), {});
  assert.equal((await call("login", credentials)).name, credentials.name);
  assert.equal((await call("restore")).name, credentials.name);
  // Guests survive a restart, become accounts, and expire after three idle days.
  const day = 86400000,
    later = (days) => (Date.now = () => now() + days * day);
  const restart = () => {
    service.close();
    service = gameService(path);
  };
  const count = () => {
    const db = new DatabaseSync(path + "/accounts.sqlite");
    const n = ["guests", "accounts"].map(
      (t) => db.prepare(`SELECT count(*) AS n FROM ${t}`).get().n,
    );
    db.close();
    return n;
  };
  await call("logout");
  cookie = "";
  const guest = await call("guest");
  assert(guest.guest && !guest.token);
  await call("save", { profile: { team: "Visitors", xp: 9000 } });
  await call("solo", { mode: 3, track: 0 });
  later(0.01);
  assert.equal((await call("progress", { laps: 1 })).xp, 50);
  restart();
  const kept = { name: guest.name, guest: true };
  const profile = { team: "Visitors", xp: 50 };
  assert.deepEqual(await call("restore"), { ...kept, profile });
  assert.equal((await call("guest")).name, guest.name);
  later(2.9);
  assert.deepEqual(await call("restore"), { ...kept, profile });
  later(5.8); // Playing again restarted the three days.
  assert.deepEqual(await call("restore"), { ...kept, profile });
  const joined = await call("register", { ...credentials, name: "WasGuest" });
  assert.deepEqual(joined.profile, profile);
  assert.deepEqual(count(), [0, 2]);
  const member = cookie;
  cookie = "";
  await call("guest");
  const idle = cookie;
  later(8.9);
  assert.deepEqual(await call("restore"), {});
  cookie = member;
  later(300);
  restart();
  assert.deepEqual(count(), [0, 2]);
  assert.deepEqual((await call("restore")).profile, profile);
  cookie = idle;
  assert.deepEqual(await call("restore"), {});
  Date.now = now;
  console.log("Guest saves, three-day expiry and upgrade to account passed");
  console.log("Persistent sign-in, restart, XP and logout passed");
} finally {
  service.close();
}
