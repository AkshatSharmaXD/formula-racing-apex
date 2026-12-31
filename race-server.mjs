import { contacts } from "./src/game/contact.ts";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync } from "node:fs";
import { Race } from "./src/game/race.ts";
import {
  defaults,
  cars,
  circuits,
  equalStats,
  patterns,
} from "./src/game/data.ts";
import { clamp } from "./src/game/physics.ts";
import { Route } from "./src/game/path.ts";
import {
  applyUnlocks,
  level,
  garageLevel,
  teamLevel,
} from "./src/game/progression.ts";
const derive = promisify(scrypt);
const neutral = {
  throttle: 0,
  brake: 0,
  steer: 0,
  slide: false,
  boost: false,
  nitro: false,
};
// Only these messages reach the client. Anything else is logged on the server.
class Rejected extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}
function validate(ok, message, status = 400) {
  if (!ok) throw new Rejected(message, status);
}
function axis(n, min, max) {
  return Number.isFinite(n) ? clamp(n, min, max) : 0;
}
function number(n, max) {
  return Number.isInteger(n) && n >= 0 && n <= max ? n : 0;
}
// No car averages 60 m/s over a lap, so a faster claim is false.
const shortestLap = circuits.map((_, i) => new Route(i).length / 60);
// shortcut: one process simulates every room, run several servers beyond this.
const capacity = 64;
// Set proxied only when a trusted HTTPS proxy is the sole way in.
export function gameService(path = ".apex-data", proxied = false) {
  if (path !== ":memory:") mkdirSync(path, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(
    path === ":memory:" ? path : path + "/accounts.sqlite",
    // Development and preview servers can write to the same file.
    { timeout: 1000 },
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS accounts(name TEXT PRIMARY KEY COLLATE NOCASE, salt BLOB, hash BLOB, profile TEXT)",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY, name TEXT NOT NULL, expires INTEGER NOT NULL)",
  );
  // XP has its own table because profiles are written by the client.
  db.exec(
    "CREATE TABLE IF NOT EXISTS progress(name TEXT PRIMARY KEY COLLATE NOCASE, xp INTEGER NOT NULL)",
  );
  db.exec(
    `INSERT OR IGNORE INTO progress
    SELECT name, max(0,CAST(coalesce(json_extract(profile,'$.xp'),0) AS INTEGER))
    FROM accounts WHERE name NOT IN (SELECT name FROM progress)`,
  );
  const xpOf = (user) =>
    user.guest
      ? user.xp
      : db.prepare("SELECT xp FROM progress WHERE name=?").get(user.name).xp;
  function credit(user, xp) {
    if (user.guest) user.xp += xp;
    else
      db.prepare("UPDATE progress SET xp=xp+? WHERE name=?").run(xp, user.name);
  }
  // All sessions of an account share one user, so it can run one race at a time.
  function account(name) {
    const user = [...sessions.values()].find(
      (u) => !u.guest && u.name === name,
    ) ?? { name, guest: false };
    user.last = Date.now();
    return user;
  }
  const deviceId = (key) => createHash("sha256").update(key).digest("hex");
  const lifetime = 365 * 86400;
  const rooms = new Map(),
    sessions = new Map(),
    windows = new Map();
  function limit(key, max, seconds) {
    const now = Date.now();
    if (windows.size > 10000)
      for (const [k, w] of windows) if (w.until <= now) windows.delete(k);
    let w = windows.get(key);
    if (!w || w.until <= now)
      windows.set(key, (w = { count: 0, until: now + seconds * 1000 }));
    validate(++w.count <= max, "Too many requests. Try again later.", 429);
  }
  function find(token) {
    let user = sessions.get(token);
    if (token && (!user || Date.now() - user.last >= 86400000)) {
      const row = db
        .prepare("SELECT name FROM devices WHERE id=? AND expires>?")
        .get(deviceId(token), Date.now());
      if (row) sessions.set(token, (user = account(row.name)));
    }
    return user && Date.now() - user.last < 86400000 ? user : undefined;
  }
  function leave(user) {
    const room = user.room;
    if (!room) return;
    user.room = null;
    const member = room.members.find((m) => m.user === user);
    member.left = true;
    if (!room.running) room.members = room.members.filter((m) => !m.left);
    if (!room.members.some((m) => !m.left)) rooms.delete(room.code);
  }
  function startRoom(room) {
    validate(room.members.length >= 2, "Waiting for another driver");
    room.running = true;
    room.started = Date.now();
    room.time = -5;
    room.members.forEach((m, i) => {
      const r = (m.race = new Race(
        {
          ...defaults,
          track: room.track,
          laps: room.laps,
          car: m.car,
          weather: room.weather,
          tire: room.weather === 2 ? 3 : 1,
        },
        3,
      ));
      r.mode = 0;
      r.time = -5;
      Object.assign(r.p, {
        grid: i,
        d: -3 - 7 * i,
        x: i % 2 ? 2.7 : -2.7,
        name: m.name,
        stats: equalStats,
      });
    });
  }
  function tick(room, dt) {
    if (
      room.done ||
      !room.running ||
      room.members.some((m) => !m.ready && !m.left)
    )
      return;
    room.time += dt;
    for (const m of room.members) {
      if (m.left || m.race.p.finish) continue;
      const lap = m.race.p.lap;
      m.race.step(dt, Date.now() - m.last > 650 ? neutral : m.input);
      if (m.race.p.lap > lap) credit(m.user, 50);
      if (m.race.p.finish) {
        credit(m.user, 100);
        room.deadline ??= room.time + 45;
      }
    }
    if (room.time >= 0)
      contacts(
        room.members.filter((m) => !m.left).map((m) => m.race.p),
        room.members[0].race.route,
      );
    if (
      room.time > room.deadline ||
      room.time > 900 ||
      room.members.every((m) => m.left || m.race.p.finish)
    ) {
      room.done = true;
      for (const m of room.members) if (!m.race.p.finish) m.left = true;
    }
  }
  let last = performance.now(),
    debt = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    debt += Math.min(0.25, (now - last) / 1000);
    last = now;
    for (const room of rooms.values()) {
      for (const m of room.members)
        if (
          m.user.room === room &&
          (Date.now() - m.last > 30000 ||
            (room.running && !m.ready && Date.now() - room.started > 30000))
        )
          leave(m.user);
      if (room.members.every((m) => !m.user.room || m.user.room !== room))
        rooms.delete(room.code);
    }
    while (debt >= 1 / 120) {
      for (const room of rooms.values()) tick(room, 1 / 120);
      debt -= 1 / 120;
    }
  }, 1000 / 60);
  timer.unref();
  function snapshot(room, user) {
    return {
      code: room.code,
      custom: room.custom,
      track: room.track,
      laps: room.laps,
      weather: room.weather,
      running: !!room.running,
      done: !!room.done,
      time: room.time,
      xp: xpOf(user),
      members: room.members.map((m) => {
        const p = m.race?.p;
        return {
          self: m.user === user,
          name: m.name,
          raceNumber: m.raceNumber,
          pattern: m.pattern,
          design: m.design,
          car: m.car,
          team: m.team,
          paint: m.paint,
          accent: m.accent,
          ready: m.ready,
          left: m.left,
          state: p
            ? {
                ...p,
                passing: undefined,
                stats: undefined,
                finish: m.left && !p.finish ? 999999 : p.finish,
              }
            : undefined,
        };
      }),
    };
  }
  async function route(action, b, token, ip) {
    if (["login", "register", "guest"].includes(action)) {
      const now = Date.now();
      limit("sign-in " + ip, 40, 60);
      for (const [k, u] of sessions)
        if (now - u.last > 86400000) {
          leave(u);
          sessions.delete(k);
        }
      let name = "Guest-" + randomBytes(3).toString("hex"),
        profile = {};
      if (action !== "guest") {
        validate(
          typeof b.name === "string" && /^[a-zA-Z0-9_-]{3,18}$/.test(b.name),
          "Use 3–18 letters, numbers, _ or -",
        );
        validate(
          typeof b.password === "string" &&
            b.password.length >= 8 &&
            b.password.length <= 128,
          "Use 8–128 characters for your password",
        );
        if (action === "register") {
          validate(!/^guest-/i.test(b.name), "Name reserved for guests");
          limit("register " + ip, 10, 3600);
        }
        const saved = db
          .prepare("SELECT * FROM accounts WHERE name=?")
          .get(b.name);
        const salt = saved?.salt ?? randomBytes(16);
        const digest = await derive(b.password, salt, 64, {
          N: 32768,
          r: 8,
          p: 3,
          maxmem: 67108864,
        });
        if (action === "register") {
          validate(
            db
              .prepare("INSERT OR IGNORE INTO accounts VALUES(?,?,?,?)")
              .run(b.name, salt, digest, "{}").changes,
            "Name already taken",
          );
          db.prepare("INSERT OR IGNORE INTO progress VALUES(?,0)").run(b.name);
          name = b.name;
        } else {
          validate(
            saved && timingSafeEqual(saved.hash, digest),
            "Incorrect username or password",
          );
          name = saved.name;
          profile = JSON.parse(saved.profile);
        }
      }
      const key = randomBytes(32).toString("hex");
      const user =
        action === "guest"
          ? { name, guest: true, last: Date.now(), xp: 0 }
          : account(name);
      sessions.set(key, user);
      return { token: key, name, profile: { ...profile, xp: xpOf(user) } };
    }
    if (action === "restore") {
      if (!token) return {};
      const row = db
        .prepare(
          "SELECT accounts.name,profile FROM devices JOIN accounts ON accounts.name=devices.name WHERE id=? AND expires>?",
        )
        .get(deviceId(token), Date.now());
      if (!row) return {};
      const user = account(row.name);
      sessions.set(token, user);
      return {
        name: row.name,
        profile: { ...JSON.parse(row.profile), xp: xpOf(user) },
      };
    }
    const user = find(token);
    validate(user, "Session expired. Log in again.");
    user.last = Date.now();
    if (action === "logout") {
      sessions.delete(token);
      // Another device may still be racing with this account.
      if (![...sessions.values()].includes(user)) leave(user);
      db.prepare("DELETE FROM devices WHERE id=?").run(deviceId(token));
      return {};
    }
    if (action === "save") {
      validate(
        !user.guest && b.profile && typeof b.profile === "object",
        "Account required",
      );
      db.prepare("UPDATE accounts SET profile=? WHERE name=?").run(
        JSON.stringify({ ...b.profile, xp: undefined }),
        user.name,
      );
      return {};
    }
    // The browser runs solo races, so pay laps no faster than a car can drive them.
    if (action === "solo") {
      leave(user);
      const race = b.mode === 0 || b.mode === 1;
      validate(!race || [3, 5, 10, 20].includes(b.laps), "Invalid race");
      user.solo = {
        started: Date.now(),
        lap: shortestLap[number(b.track, 7)] * 1000,
        laps: race ? b.laps : Infinity,
        paid: 0,
      };
      return {};
    }
    if (action === "progress") {
      const s = user.solo;
      if (s) {
        const laps = Math.min(
          number(b.laps, 10000),
          s.laps,
          Math.floor((Date.now() - s.started) / s.lap),
        );
        if (laps > s.paid) {
          credit(user, 50 * (laps - s.paid));
          s.paid = laps;
        }
        if (b.done && s.paid === s.laps) {
          credit(user, 100);
          user.solo = null;
        }
      }
      return { xp: xpOf(user) };
    }
    // Tabs share a session. A tab may only touch the room it opened.
    const stale = b.room && b.room !== user.room?.code;
    if (action === "leave") {
      if (!stale) leave(user);
      return {};
    }
    if (["join", "create", "quick"].includes(action)) {
      leave(user);
      user.solo = null;
      validate(
        [...rooms.values()].reduce((n, r) => n + r.members.length, 0) <
          capacity,
        "Server full. Try again soon.",
      );
      let room;
      if (action === "join") {
        room = rooms.get(b.code);
        validate(
          room?.custom && !room.running,
          "Party not found or already racing",
        );
      } else if (action === "quick")
        room = [...rooms.values()].find(
          (r) =>
            !r.custom &&
            !r.running &&
            r.members.every((m) => Date.now() - m.last < 5000),
        );
      if (!room) {
        let code;
        do {
          code = randomBytes(3).toString("hex").toUpperCase();
        } while (rooms.has(code));
        room = {
          code,
          custom: action === "create",
          track:
            action === "quick"
              ? Math.floor(Math.random() * circuits.length)
              : number(b.track, 7),
          weather: action === "quick" ? 0 : number(b.weather, 3),
          laps:
            action === "quick" ? 2 : [1, 3, 5].includes(b.laps) ? b.laps : 3,
          members: [],
        };
        rooms.set(code, room);
      }
      validate(room.members.length < 8, "Party full");
      validate(
        !room.members.some((m) => m.name === user.name),
        "Already in this party",
      );
      const car = number(b.car, cars.length - 1);
      const xp = xpOf(user),
        garage = level(xp) >= garageLevel;
      const { helmetSkin, visor } = applyUnlocks(
        {
          ...defaults,
          helmetSkin: number(b.helmetSkin, 10),
          visor: number(b.visor, 10),
        },
        xp,
      );
      const color = (value, base) =>
        /^#[a-f0-9]{6}$/i.test(String(value)) ? String(value) : base;
      room.members.push({
        name: user.name,
        user,
        car,
        pattern: garage ? number(b.pattern, patterns.length - 1) : 0,
        design: {
          suit: color(b.suit, ""),
          helmetColor: color(b.helmetColor, ""),
          visorColor: color(b.visorColor, ""),
          helmetSkin,
          visor,
        },
        raceNumber:
          typeof b.raceNumber === "string" && /^[0-9]{1,2}$/.test(b.raceNumber)
            ? b.raceNumber
            : number(b.raceNumber, 99) || cars[car].number,
        team: (
          (level(xp) >= teamLevel && typeof b.team === "string" && b.team) ||
          cars[car].name
        ).slice(0, 20),
        paint: color(garage && b.paint, cars[car].color),
        accent: color(garage && b.accent, cars[car].trim),
        last: Date.now(),
        input: neutral,
      });
      user.room = room;
      if (!room.custom && room.members.length >= 2) startRoom(room);
    }
    const room = user.room;
    validate(room && !stale, "Room closed");
    const m = room.members.find((m) => m.user === user);
    m.last = Date.now();
    if (action === "start") {
      validate(
        room.members[0] === m && !room.running,
        "Only the host can start",
      );
      startRoom(room);
    }
    if (action === "sync" && room.running) {
      m.ready = true;
      const choice = b.serviceChoice;
      if (m.race.p.awaitingService && choice !== undefined) {
        if (choice === "skip") m.race.chooseService("skip");
        else if (choice && typeof choice.changeTires === "boolean")
          m.race.chooseService({
            next: number(choice.next, 4),
            repair: number(choice.repair, 2),
            changeTires: choice.changeTires,
            targetFuel: number(choice.targetFuel, 100),
          });
      }
      const i = b.input || neutral;
      m.input = {
        throttle: axis(i.throttle, 0, 1),
        brake: axis(i.brake, 0, 1),
        steer: axis(i.steer, -1.4, 1.4),
        boost: !!i.boost,
        slide: !!i.slide,
        nitro: !!i.nitro,
      };
    }
    return snapshot(room, user);
  }
  const middleware = async (req, res, next) => {
    if (!req.url.startsWith("/api/apex/")) return next();
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    try {
      // The proxy replaces any X-Forwarded-For sent by the client.
      const address =
        (proxied && req.headers["x-forwarded-for"]) ||
        req.socket.remoteAddress ||
        "";
      // One IPv6 customer usually holds a whole /64.
      const ip = /^[^.]*$/.test(address)
        ? address.split(":").slice(0, 4).join(":")
        : address;
      limit("request " + ip, 500, 1);
      validate(
        req.method === "POST" &&
          req.headers["content-type"] === "application/json",
        "JSON POST required",
      );
      if (req.headers.origin)
        validate(
          new URL(req.headers.origin).host === req.headers.host,
          "Invalid origin",
        );
      const action = req.url.slice(10);
      const cookie = req.headers.cookie?.match(
        /(?:^|; *)apex_session=([0-9a-f]{64})(?:;|$)/,
      )?.[1];
      const bearer = req.headers.authorization?.slice(7);
      const token = action === "restore" ? cookie : bearer || cookie;
      const user = action === "save" && find(token);
      const maximum = user && !user.guest ? 8 * 1024 * 1024 : 16 * 1024;
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        validate(size < maximum, "Request too large");
        chunks.push(chunk);
      }
      let body;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString());
      } catch {}
      validate(
        body && typeof body === "object" && !Array.isArray(body),
        "Invalid request",
      );
      const data = await route(action, body, token, ip);
      const setCookie = (value, age) =>
        res.setHeader(
          "Set-Cookie",
          "apex_session=" +
            value +
            "; Path=/api/apex/; HttpOnly; SameSite=Strict; Max-Age=" +
            age +
            (proxied || req.socket.encrypted ? "; Secure" : ""),
        );
      if (
        req.headers["x-apex-client"] === "game" &&
        ["register", "login"].includes(action)
      ) {
        db.prepare("DELETE FROM devices WHERE expires<=? OR id=?").run(
          Date.now(),
          deviceId(cookie || ""),
        );
        const previous = sessions.get(cookie);
        sessions.delete(cookie);
        if (previous && ![...sessions.values()].includes(previous))
          leave(previous);
        db.prepare("INSERT INTO devices VALUES(?,?,?)").run(
          deviceId(data.token),
          data.name,
          Date.now() + lifetime * 1000,
        );
        setCookie(data.token, lifetime);
        delete data.token;
      } else if (action === "restore" && data.name) {
        db.prepare("UPDATE devices SET expires=? WHERE id=?").run(
          Date.now() + lifetime * 1000,
          deviceId(cookie),
        );
        setCookie(cookie, lifetime);
      } else if (action === "logout" && !bearer) setCookie("", 0);
      res.end(JSON.stringify(data));
    } catch (e) {
      const expected = e instanceof Rejected;
      if (!expected) console.error(e);
      res.statusCode = expected ? e.status : 500;
      res.end(
        JSON.stringify({
          error: expected ? e.message : "Server error. Try again.",
        }),
      );
    }
  };
  return {
    middleware,
    close() {
      clearInterval(timer);
      db.close();
    },
  };
}
