import { contacts } from "./src/game/contact.ts";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync } from "node:fs";
import { Race, dnf, parkGap } from "./src/game/race.ts";
import {
  defaults,
  cars,
  circuits,
  equalStats,
  patterns,
  driverColors,
  driverStyles,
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
const capacity = 100;
const guestLife = 3 * 86400000;
const guestCapacity = 20000;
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
  // A guest is known only by the digest of its session token.
  db.exec(
    "CREATE TABLE IF NOT EXISTS guests(id TEXT PRIMARY KEY, name TEXT NOT NULL, xp INTEGER NOT NULL, seen INTEGER NOT NULL, profile TEXT NOT NULL)",
  );
  db.exec("PRAGMA secure_delete=ON");
  const xpOf = (user) =>
    user.guest
      ? db.prepare("SELECT xp FROM guests WHERE id=?").get(user.id).xp
      : db.prepare("SELECT xp FROM progress WHERE name=?").get(user.name).xp;
  const profileOf = (user) => ({
    ...JSON.parse(
      (user.guest
        ? db.prepare("SELECT profile FROM guests WHERE id=?").get(user.id)
        : db.prepare("SELECT profile FROM accounts WHERE name=?").get(user.name)
      ).profile,
    ),
    xp: xpOf(user),
  });
  function credit(user, xp) {
    if (user.guest)
      db.prepare("UPDATE guests SET xp=xp+? WHERE id=?").run(xp, user.id);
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
    const now = Date.now();
    if (token && (!user || now - user.last >= 86400000)) {
      const id = deviceId(token);
      const row = db
        .prepare("SELECT name FROM devices WHERE id=? AND expires>?")
        .get(id, now);
      const guest = db
        .prepare("SELECT name FROM guests WHERE id=? AND seen>?")
        .get(id, now - guestLife);
      if (row) user = account(row.name);
      else if (guest)
        user = { name: guest.name, guest: true, id, last: now, seen: 0 };
      if (row || guest) sessions.set(token, user);
    }
    if (!user || now - user.last >= 86400000) return;
    user.last = now;
    if (user.guest && now - user.seen > 3600000) {
      user.seen = now;
      db.prepare("UPDATE guests SET seen=? WHERE id=?").run(now, user.id);
    }
    return user;
  }
  function clean() {
    const now = Date.now();
    for (const [token, user] of sessions)
      if (now - user.last > 86400000) {
        leave(user);
        sessions.delete(token);
      }
    db.prepare("DELETE FROM guests WHERE seen<=?").run(now - guestLife);
    db.prepare("DELETE FROM devices WHERE expires<=?").run(now);
  }
  clean();
  const cleaner = setInterval(clean, 3600000);
  cleaner.unref();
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
      const { lap, finish } = m.race.p;
      if (m.left && !finish) continue;
      m.race.step(dt, Date.now() - m.last > 650 ? neutral : m.input);
      if (m.race.p.lap > lap) credit(m.user, 50);
      if (!finish && m.race.p.finish) {
        const ahead = room.members.filter((o) => o !== m && o.race.p.finish);
        m.race.p.park += parkGap * ahead.length;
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
      room.members.every(({ left, race: { p } }) =>
        p.finish ? !p.speed : left,
      )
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
                finish: m.left && !p.finish ? dnf : p.finish,
              }
            : undefined,
        };
      }),
    };
  }
  async function route(action, b, token, ip) {
    if (["login", "register", "guest"].includes(action)) {
      limit("sign-in " + ip, 40, 60);
      const key = randomBytes(32).toString("hex");
      let name;
      if (action === "guest") {
        // Returning to the title screen resumes the same guest.
        const visitor = find(token);
        if (visitor?.guest)
          return {
            token,
            name: visitor.name,
            guest: true,
            profile: profileOf(visitor),
          };
        limit("guest " + ip, 120, 3600);
        validate(
          db.prepare("SELECT count(*) AS n FROM guests").get().n <
            guestCapacity,
          "Too many guests. Create an account.",
        );
        name = "Guest-" + randomBytes(3).toString("hex");
        const id = deviceId(key),
          now = Date.now();
        db.prepare(
          "INSERT INTO guests(id,name,xp,seen,profile) VALUES(?,?,0,?,'{}')",
        ).run(id, name, now);
        sessions.set(key, { name, guest: true, id, last: now, seen: now });
      } else {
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
        } else limit(`login ${ip} ${b.name.toLowerCase()}`, 20, 900);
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
          name = b.name;
          // A guest who registers keeps their progress. Look the guest up only
          // now: a parallel request may have converted it during hashing.
          const visitor = find(token);
          const past = visitor?.guest ? profileOf(visitor) : { xp: 0 };
          db.prepare("INSERT OR IGNORE INTO progress VALUES(?,?)").run(
            name,
            past.xp,
          );
          if (visitor?.guest) {
            db.prepare("UPDATE accounts SET profile=? WHERE name=?").run(
              JSON.stringify({ ...past, xp: undefined }),
              name,
            );
            leave(visitor);
            sessions.delete(token);
            db.prepare("DELETE FROM guests WHERE id=?").run(visitor.id);
          }
        } else {
          validate(
            saved && timingSafeEqual(saved.hash, digest),
            "Incorrect username or password",
          );
          name = saved.name;
        }
      }
      if (action !== "guest") sessions.set(key, account(name));
      const user = sessions.get(key);
      return { token: key, name, guest: user.guest, profile: profileOf(user) };
    }
    if (action === "restore") {
      const user = find(token);
      if (!user) return {};
      return { name: user.name, guest: user.guest, profile: profileOf(user) };
    }
    const user = find(token);
    validate(user, "Session expired. Log in again.");
    if (action === "logout") {
      sessions.delete(token);
      // Another device may still be racing with this account.
      if (![...sessions.values()].includes(user)) leave(user);
      db.prepare("DELETE FROM devices WHERE id=?").run(deviceId(token));
      db.prepare("DELETE FROM guests WHERE id=?").run(deviceId(token));
      return {};
    }
    if (action === "save") {
      validate(
        b.profile && typeof b.profile === "object" && !Array.isArray(b.profile),
        "Invalid save",
      );
      const profile = JSON.stringify({ ...b.profile, xp: undefined });
      if (user.guest)
        db.prepare("UPDATE guests SET profile=?, seen=? WHERE id=?").run(
          profile,
          Date.now(),
          user.id,
        );
      else
        db.prepare("UPDATE accounts SET profile=? WHERE name=?").run(
          profile,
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
        limit("join " + ip, 100, 60);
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
          ...Object.fromEntries(
            Object.keys(driverColors).map((k) => [k, color(b[k], "")]),
          ),
          ...Object.fromEntries(
            Object.entries(driverStyles).map(([k, names]) => [
              k,
              number(b[k], names.length - 1),
            ]),
          ),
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
        repair: !!i.repair,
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
      const maximum = !user ? 16 * 1024 : (user.guest ? 1 : 8) * 1024 * 1024;
      if (user) limit("save " + user.name, 120, 60);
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
        ["register", "login", "guest"].includes(action)
      ) {
        if (cookie !== data.token) {
          db.prepare("DELETE FROM devices WHERE expires<=? OR id=?").run(
            Date.now(),
            deviceId(cookie || ""),
          );
          const previous = sessions.get(cookie);
          sessions.delete(cookie);
          if (previous && ![...sessions.values()].includes(previous))
            leave(previous);
        }
        if (!data.guest)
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
      // Scripts must never see the value of the HttpOnly cookie.
      if (cookie && data.token === cookie) delete data.token;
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
      clearInterval(cleaner);
      db.close();
    },
  };
}
