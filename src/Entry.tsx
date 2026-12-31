import { teamLevel, rewards, nextReward } from "./game/progression";
import { Brand } from "./Brand";
import React, { useState, useEffect, useRef } from "react";
import {
  ChevronRight,
  Eye,
  EyeOff,
  ChevronLeft,
  Shield,
  Settings,
  Users,
  Flag,
  Wrench,
  Sun,
  Cloud,
  CloudRain,
  Moon,
  MapPin,
  FootballHelmet,
  CarFront,
  Fan,
  Layers3,
  ArrowLeft,
  LogOut,
  Check,
  Lock,
  Copy,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  LoaderCircle,
  X,
} from "lucide-react";
import {
  useUI,
  config,
  set,
  get,
  level,
  garageLevel,
  maxLevel,
  signIn,
  signOut,
  pickTeam,
  flush,
} from "./store";
import { Designer } from "./Driver";
import {
  patterns,
  cars,
  circuits,
  weather,
  livery,
  driverColors,
  driverStyles,
} from "./game/data";
import { startOnline, back } from "./engine";
import { Rejected, request, type Room } from "./network";
import "./entry.css";

function Welcome() {
  const [visible, reveal] = useState(false);
  const [form, change] = useState(""),
    [error, fail] = useState(""),
    [busy, loading] = useState(false);
  async function enter(mode: string, fields?: FormData) {
    loading(true);
    fail("");
    try {
      await signIn(
        mode,
        String(fields?.get("name") || ""),
        String(fields?.get("password") || ""),
      );
    } catch (e) {
      fail(e instanceof Error ? e.message : "Connection failed");
      loading(false);
    }
  }
  return (
    <main className="entry welcome">
      <Brand />
      {!form ? (
        <>
          <button
            className="launch"
            disabled={busy}
            onClick={() => change("login")}
          >
            Log in
            <ChevronRight />
          </button>
          <button
            className="lineAction"
            disabled={busy}
            onClick={() => change("register")}
          >
            Create account
          </button>
          <button
            className="lineAction"
            disabled={busy}
            onClick={() => void enter("guest")}
          >
            Play as guest
          </button>
          <p>
            Guest progress stays on this device and is deleted after 3 days
            without playing.
          </p>
        </>
      ) : (
        <form
          className="authForm"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            void enter(form, new FormData(e.currentTarget));
          }}
        >
          <h2>{form === "login" ? "Log in" : "Create account"}</h2>
          <label>
            Username
            <input
              required
              name="name"
              autoComplete="username"
              pattern="[A-Za-z0-9_]{3,18}"
              placeholder={
                form === "login" ? "Username" : "3–18 letters, numbers or _"
              }
            />
          </label>
          <label htmlFor="password">Password</label>
          <div className="passwordField">
            <input
              required
              id="password"
              type={visible ? "text" : "password"}
              name="password"
              minLength={8}
              maxLength={128}
              placeholder={
                form === "login" ? "Password" : "At least 8 characters"
              }
              autoComplete={
                form === "login" ? "current-password" : "new-password"
              }
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              aria-pressed={visible}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => reveal(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
          <button className="launch" disabled={busy}>
            {form === "login" ? "Log in" : "Create account"}
            <ChevronRight />
          </button>
          <button
            type="button"
            className="lineAction"
            disabled={busy}
            onClick={() => {
              fail("");
              reveal(false);
              change("");
            }}
          >
            <ArrowLeft /> Back
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
function Profile() {
  const { account, xp, guest, saveError } = useUI();
  const list = useRef<HTMLDialogElement>(null);
  const lv = level(xp);
  return (
    <div className="profileLine">
      <b>{guest ? "GUEST" : account}</b>
      <button
        className="levelButton"
        title="Level rewards"
        aria-label="Level rewards"
        onClick={() => {
          list.current?.showModal();
          list.current
            ?.querySelector(".currentLevel")
            ?.scrollIntoView({ block: "center" });
        }}
      >
        <span>LV {lv}</span>
        <progress value={level(xp) === maxLevel ? 150 : xp % 150} max={150} />
        {level(xp) === maxLevel ? "MAX" : (xp % 150) + " / 150 XP"}
      </button>
      <dialog className="levelList" ref={list}>
        <button className="back" onClick={() => list.current?.close()}>
          <ArrowLeft /> Back
        </button>
        <h2>Level rewards</h2>
        <p>50 XP per lap · 100 XP per race finish</p>
        <b>{nextReward(xp)}</b>
        <section>
          {rewards.map((reward, i) => (
            <div key={i} className={i + 1 === lv ? "currentLevel" : ""}>
              <strong>LV {i + 1}</strong>
              {reward}
              {lv > i ? <Check /> : <Lock />}
            </div>
          ))}
        </section>
      </dialog>
      {!guest && (
        <button
          aria-label="Log out"
          title="Log out"
          onClick={() => void signOut()}
        >
          <LogOut />
        </button>
      )}
      {saveError && <button onClick={() => void flush()}>Retry save</button>}
    </div>
  );
}
function Hub() {
  const { team, c, xp, guest, saveError } = useUI();
  const quit = useRef<HTMLDialogElement>(null);
  const [leaving, leave] = useState(false);
  function changeTeam(direction: number) {
    const car = (c.car + direction + cars.length) % cars.length;
    if (!team) config({ paint: 0 });
    pickTeam(car, team);
  }
  return (
    <>
      <Profile />
      <main className="entry hub">
        <Brand />
        <button
          className="launch"
          onClick={() => set({ page: "Menu", focus: 0, returnTo: "Menu" })}
        >
          <Flag />
          Single player
          <ChevronRight />
        </button>
        <button
          className="lineAction"
          onClick={() => set({ page: "Multiplayer" })}
        >
          <Users />
          Multiplayer
          <ChevronRight />
        </button>
        <button
          className="lineAction"
          onClick={() => set({ driverSetup: true })}
        >
          <FootballHelmet />
          Drivers
          <ChevronRight />
        </button>
        <button
          className="lineAction"
          aria-label="Garage"
          disabled={level(xp) < garageLevel}
          onClick={() => set({ page: "Garage", returnTo: "Hub" })}
        >
          <Wrench />
          Garage
          {level(xp) < garageLevel ? (
            <small className="unlock">
              <Lock /> LV {garageLevel}
            </small>
          ) : (
            <ChevronRight />
          )}
        </button>
        <div className="teamQuick">
          <button
            className="lineAction"
            aria-label="My team"
            onClick={() => set({ page: "Team", teamOrigin: "Hub" })}
          >
            <Shield />
            My team<small>{cars[c.car].code}</small>
          </button>
          <button aria-label="Previous team" onClick={() => changeTeam(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Next team" onClick={() => changeTeam(1)}>
            <ChevronRight />
          </button>
        </div>
        <button
          className="lineAction"
          onClick={() => set({ page: "Settings", returnTo: "Hub" })}
        >
          <Settings />
          Settings
          <ChevronRight />
        </button>
        <button
          className="lineAction"
          onClick={() => quit.current?.showModal()}
        >
          <LogOut />
          Quit
          <ChevronRight />
        </button>
        <dialog className="exitPrompt" ref={quit}>
          <h2>Quit game?</h2>
          <p>
            {saveError
              ? "Save failed. Retry before leaving."
              : guest
                ? "Guest progress is kept for 3 days. Create an account to keep it for good."
                : "Save and return to the title screen? You’ll stay signed in."}
          </p>
          <button
            className="launch"
            disabled={leaving}
            onClick={async () => {
              leave(true);
              await flush();
              if (!get().saveError) set({ page: "Title" });
              if (get().page === "Title") {
                if (document.fullscreenElement)
                  void document.exitFullscreen().catch(() => {});
              } else leave(false);
            }}
          >
            Confirm quit
            <LogOut />
          </button>
          <button
            className="lineAction"
            disabled={leaving}
            onClick={() => quit.current?.close()}
          >
            Cancel
          </button>
        </dialog>
      </main>
      <div className="teamStamp">
        <small>{team || cars[c.car].name}</small>
        <b>
          {cars[c.car].code}　/　#{c.raceNumber || cars[c.car].number}
        </b>
      </div>
    </>
  );
}
const strengths = [
  "Top speed",
  "Acceleration",
  "Cornering",
  "Braking",
  "Downforce",
];
function Team() {
  const { c, xp, team } = useUI(),
    [selected, preview] = useState(c.car),
    [custom, create] = useState(!!team),
    [name, rename] = useState(team);
  const [draft, edit] = useState({
    primary: c.primary,
    secondary: c.secondary,
    pattern: c.pattern,
  });
  useEffect(() => {
    set({
      teamDraft: custom
        ? {
            ...c,
            ...draft,
            paint: 6,
            special: 0,
            teamName: name.trim() || "APEX",
          }
        : null,
    });
  }, [custom, c, draft, name]);
  const car = cars[selected],
    best = car.stats.indexOf(Math.max(...car.stats)),
    weak = car.stats.indexOf(Math.min(...car.stats));
  const unlocked = level(xp) >= teamLevel;
  const camera = useUI((s) => s.teamCamera);
  function select(i: number) {
    preview(i);
    set({ showCar: i });
  }
  useEffect(
    () => () => {
      set({ showCar: -1, teamCamera: 0, teamDraft: null });
    },
    [],
  );
  return (
    <>
      <main className="entry teams">
        <div className="teamHeading">
          <button aria-label="Back" title="Back (Esc)" onClick={back}>
            <ArrowLeft />
          </button>
          <h2>{custom ? "Create team" : "Choose team"}</h2>
        </div>
        {!custom && (
          <div className="choices">
            {cars.map((v, i) => (
              <button
                key={v.name}
                aria-pressed={selected === i}
                onClick={() => select(i)}
              >
                <i style={{ background: v.color }} />
                {v.name}
                {selected === i && <Check />}
              </button>
            ))}
          </div>
        )}
        <button
          disabled={!unlocked}
          className="builder"
          onClick={() => create(!custom)}
        >
          {!unlocked ? (
            <>
              <Lock />
              Custom team · Level {teamLevel}
            </>
          ) : custom ? (
            <>
              <ArrowLeft /> Use factory team
            </>
          ) : (
            "Create custom team"
          )}
        </button>
        {custom && (
          <div className="builderForm">
            <label>
              Team name
              <input
                aria-label="Team name"
                placeholder="Team name"
                maxLength={20}
                value={name}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <div className="chassisPick">
              <button
                aria-label="Previous chassis"
                onClick={() =>
                  select((selected + cars.length - 1) % cars.length)
                }
              >
                <ChevronLeft />
              </button>
              <b>
                {car.name}　{car.code}
              </b>
              <button
                aria-label="Next chassis"
                onClick={() => select((selected + 1) % cars.length)}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="teamColors">
              {(["primary", "secondary"] as const).map((k) => (
                <label key={k}>
                  <input
                    type="color"
                    value={draft[k]}
                    onChange={(e) => edit({ ...draft, [k]: e.target.value })}
                  />
                  {k === "primary" ? "Body" : "Accent"}
                </label>
              ))}
            </div>
            <div className="designs">
              {patterns.map((pattern, i) => (
                <button
                  aria-pressed={draft.pattern === i}
                  key={pattern}
                  onClick={() => edit({ ...draft, pattern: i })}
                >
                  {pattern}
                </button>
              ))}
            </div>
          </div>
        )}
        <button
          className="launch"
          disabled={custom && (!unlocked || name.trim().length < 2)}
          onClick={() => {
            if (custom) config({ ...draft, paint: 6 });
            else if (team || selected !== c.car)
              config({ paint: 0, pattern: 0 });
            pickTeam(selected, custom ? name.trim() : "");
          }}
        >
          {custom ? "Save team" : "Select team"}
          <ChevronRight />
        </button>
        <p>
          {custom
            ? "Performance follows the selected chassis."
            : "Try all ten chassis. You can switch teams later."}
        </p>
      </main>
      <div className="teamCameras">
        {[CarFront, Layers3, Fan, FootballHelmet].map((Icon, index) => {
          const name = [
            "Full car",
            "Front wing",
            "Engine bay",
            "Driver helmet",
          ][index];
          return (
            <button
              key={name}
              title={name}
              aria-label={name}
              aria-pressed={camera === index}
              onClick={() => set({ teamCamera: index })}
            >
              <Icon />
            </button>
          );
        })}
      </div>
      <div className="teamSpec">
        <h3>
          {car.name}　{car.code}
        </h3>
        <p>
          Strength · {strengths[best]}　　 Tradeoff · {strengths[weak]}
        </p>
        <div>
          {strengths.map((s, i) => (
            <span key={s}>
              {s}
              <b>{car.stats[i]}</b>
              <progress max={100} value={car.stats[i]} />
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
function SearchClock() {
  const [seconds, tick] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(
      () => tick(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  return (
    <time>
      {[Math.floor(seconds / 60), seconds % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":")}
    </time>
  );
}
function Multiplayer() {
  const [copyStatus, report] = useState("");
  useEffect(() => {
    if (!copyStatus) return;
    const t = setTimeout(() => report(""), 2200);
    return () => clearTimeout(t);
  }, [copyStatus]);

  const { c, team } = useUI(),
    [room, show] = useState<Room>(),
    [code, edit] = useState(""),
    [error, fail] = useState(""),
    [busy, working] = useState(false);
  const [track, course] = useState(c.track),
    [laps, length] = useState(3),
    [sky, forecast] = useState(c.weather % 4);
  const generation = useRef(0);
  useEffect(() => {
    const exit = (e: KeyboardEvent) => {
      if (e.code === "Escape" && !busy && !e.repeat) exitScreen();
    };
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [busy, room]);
  function exitScreen() {
    if (room) void send("leave");
    else set({ page: "Hub" });
  }
  function handle(next: Room) {
    if (next.running) {
      generation.current++;
      startOnline(next);
    } else show(next);
  }
  useEffect(() => {
    if (!room) return;
    const id = generation.current;
    let timer = 0;
    async function poll() {
      try {
        const next = await request("room", { room: room!.code });
        if (id === generation.current && get().page === "Multiplayer")
          handle(next);
      } catch (e) {
        if (id !== generation.current) return;
        if (e instanceof Rejected) {
          show(undefined);
          fail(e.message);
        } else show({ ...room! }); // Connection lost. Poll again.
      }
    }
    timer = window.setTimeout(poll, 700);
    return () => clearTimeout(timer);
  }, [room]);
  async function send(action: string) {
    const id = ++generation.current;
    working(true);
    fail("");
    try {
      const next = await request(action, {
        code: code.trim().toUpperCase(),
        track,
        laps,
        weather: sky,
        car: c.car,
        team,
        ...livery(c.car, c),
        raceNumber: c.raceNumber,
        pattern: c.pattern,
        ...Object.fromEntries(
          [...Object.keys(driverColors), ...Object.keys(driverStyles)].map(
            (k) => [k, c[k as keyof typeof c]],
          ),
        ),
        helmetSkin: c.helmetSkin,
        visor: c.visor,
      });
      if (id !== generation.current) return;
      if (action === "leave") {
        report("");
        show(undefined);
      } else handle(next);
    } catch (e) {
      fail((e as Error).message);
      show(undefined);
    } finally {
      working(false);
    }
  }
  return (
    <main className="entry online">
      <section className="onlineHeading">
        <button
          aria-label={room ? "Leave" : "Back"}
          title={
            !room
              ? "Back to modes"
              : room.custom
                ? "Leave party"
                : "Cancel search"
          }
          disabled={busy}
          onClick={exitScreen}
        >
          <ArrowLeft />
        </button>
        <h2>Multiplayer</h2>
      </section>
      {!room ? (
        <>
          <button
            className="launch"
            disabled={busy}
            onClick={() => void send("quick")}
          >
            Find unranked race <ChevronRight />
          </button>
          <p>Two drivers · 2 laps · random circuit</p>

          <h3>Custom party</h3>
          <section className="partySettings">
            <div className="partyTrack" role="group" aria-label="Circuit">
              <button
                aria-label="Previous circuit"
                onClick={() =>
                  course((track + circuits.length - 1) % circuits.length)
                }
              >
                <ChevronLeft />
              </button>
              <b>
                <MapPin />
                {circuits[track]}
              </b>
              <button
                aria-label="Next circuit"
                onClick={() => course((track + 1) % circuits.length)}
              >
                <ChevronRight />
              </button>
            </div>
            <div role="group" aria-label="Laps">
              {[1, 3, 5].map((n) => (
                <button
                  key={n}
                  aria-pressed={laps === n}
                  onClick={() => length(n)}
                >
                  {n} {n === 1 ? "lap" : "laps"}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Weather">
              {[Sun, Cloud, CloudRain, Moon].map((Icon, i) => (
                <button
                  key={i}
                  aria-pressed={sky === i}
                  onClick={() => forecast(i)}
                >
                  <Icon />
                  {weather[i]}
                </button>
              ))}
            </div>
          </section>
          <button
            className="lineAction"
            disabled={busy}
            onClick={() => void send("create")}
          >
            Create party
            <ChevronRight />
          </button>
          <div>
            <input
              aria-label="Party code"
              maxLength={6}
              value={code}
              onChange={(e) => edit(e.target.value.toUpperCase())}
              placeholder="Party code"
            />
            <button
              className="join"
              disabled={busy || code.length !== 6}
              onClick={() => void send("join")}
            >
              Join
            </button>
          </div>
        </>
      ) : (
        <section className="gridLobby">
          {room.custom ? (
            <section className="invitePanel">
              <small>Party code</small>
              <button
                className="code"
                aria-label="Copy party code"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(room.code);
                    report("Copied");
                  } catch {
                    report("Select code to copy");
                  }
                }}
              >
                <span>{room.code}</span>
                {copyStatus === "Copied" ? <Check /> : <Copy />}
              </button>
              <span role="status">{copyStatus}</span>
            </section>
          ) : (
            <section className="rivalSearch">
              <LoaderCircle />
              <strong>Finding a rival</strong>
              <SearchClock />
            </section>
          )}
          <section className="roomTrack">
            <b>
              <MapPin />
              {circuits[room.track]}
            </b>{" "}
            <span>
              {React.createElement([Sun, Cloud, CloudRain, Moon][room.weather])}
              {weather[room.weather]}
            </span>{" "}
            <span>
              <Flag />
              {room.laps} {room.laps === 1 ? "lap" : "laps"}
            </span>
          </section>
          <section className="gridCount">
            <Users />
            Starting grid{" "}
            <b>
              {room.members.length} / {room.custom ? 8 : 2}
            </b>
          </section>
          <section className="gridRoster">
            {room.members.map((m, i) => (
              <div className="member" key={m.name}>
                <i style={{ background: m.paint }} />
                <strong>#{m.raceNumber}</strong>
                <b>{m.name}</b>
                {!i && room.custom && <em>Host</em>}
                <span>{m.team}</span>
              </div>
            ))}
            {room.members.length === 1 && (
              <div className="openSlot">
                <FootballHelmet />
                {room.custom
                  ? "Waiting for another driver"
                  : "Searching for opponent"}
              </div>
            )}
          </section>
          {room.custom ? (
            room.members[0].self ? (
              <>
                <button
                  className="launch"
                  disabled={busy || room.members.length < 2}
                  onClick={() => void send("start")}
                >
                  <Flag />
                  Start race{" "}
                  {room.members.length < 2 ? <Lock /> : <ChevronRight />}
                </button>
                {room.members.length < 2 && (
                  <p className="minGrid">
                    Share the code to invite a second driver.
                  </p>
                )}
              </>
            ) : (
              <p className="minGrid">Waiting for the host to start</p>
            )
          ) : (
            <button
              className="lineAction cancelSearch"
              disabled={busy}
              onClick={exitScreen}
            >
              <X />
              Cancel search
            </button>
          )}
        </section>
      )}
      <section className="roomRules" aria-label="Race rules">
        <span>
          <Server />
          Same server
        </span>
        <span>
          <ShieldCheck />
          Contact on
        </span>
        <span>
          <SlidersHorizontal />
          Equal cars
        </span>
      </section>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
export function Entry() {
  const { driverSetup, page } = useUI();
  return (
    <>
      <EntryPage />
      {driverSetup && (page === "Hub" || page === "Team") && <Designer />}
    </>
  );
}
function EntryPage() {
  const { page } = useUI();
  if (page === "Title")
    return (
      <main className="entry">
        <Brand />
        <button className="launch" onClick={() => set({ page: "Hub" })}>
          Continue · {get().account}
          <ChevronRight />
        </button>
        {get().guest ? (
          <button
            className="lineAction"
            onClick={() => set({ page: "Welcome" })}
          >
            <LogOut />
            Log in or create account
          </button>
        ) : (
          <button className="lineAction" onClick={() => void signOut()}>
            <LogOut />
            Log out
          </button>
        )}
      </main>
    );
  return page === "Welcome" ? (
    <Welcome />
  ) : page === "Hub" ? (
    <Hub />
  ) : page === "Team" ? (
    <Team />
  ) : (
    <Multiplayer />
  );
}
