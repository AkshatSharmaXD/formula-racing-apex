import { gameService } from "./race-server.mjs";
import assert from "node:assert/strict";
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
  console.log("Persistent sign-in, restart, XP and logout passed");
} finally {
  service.close();
}
