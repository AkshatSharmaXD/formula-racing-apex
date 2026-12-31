import { createServer } from "vite";
import assert from "node:assert/strict";
import { Route } from "./src/game/path.ts";
process.env.APEX_TEST_DB = "memory";
const server = await createServer({
  server: { port: 5201, strictPort: true, watch: null, hmr: false },
});
await server.listen();
const base = "http://localhost:5201/";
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

const route = new Route(0);
import { drive } from "./race-input.mjs";
try {
  const tokens = await Promise.all(
    [0, 1].map(async () => (await api("guest", "")).token),
  );
  const party = await api("create", tokens[0], { track: 0, laps: 1 });
  await api("join", tokens[1], { code: party.code });
  let race = await api("start", tokens[0]);
  let last = -1;
  while (!race.done && race.time < 160) {
    const snapshots = await Promise.all(
      tokens.map((token, i) =>
        api("sync", token, {
          input:
            race.time < 0
              ? {}
              : drive(route, race.members[i].state, i ? 47 : 54),
        }),
      ),
    );
    race = snapshots[0];
    if (Math.floor(race.time / 10) > last) {
      last++;
      console.log(
        last * 10,
        race.members.map((m) => m.state.d.toFixed(0)),
      );
    }
    await new Promise((r) => setTimeout(r, 40));
  }
  assert(race.done);
  assert.equal(race.xp, 150); // One lap and a finish, paid by the server.
  for (const m of race.members)
    assert(
      m.state.finish > 0 &&
        m.state.finish < 160 &&
        m.state.lap === 1 &&
        !m.left,
    );
  console.log(
    "Both drivers finished",
    race.members.map((m) => m.state.finish),
  );
} finally {
  await server.close();
}
