import { Ceremony } from "./Driver";
import { engineOptions, output } from "./game/powertrain";
import {
  patterns,
  fins,
  diffusers,
  transmissions,
  bodyKits,
} from "./game/data";
import { Brand } from "./Brand";
import { Entry } from "./Entry";
import { Strategy } from "./Strategy";
import {
  rimNames,
  coverNames,
  treadNames,
  lineNames,
  kitNames,
  finNames,
  motors,
  nitroNames,
} from "./game/parts";
import { currentSong } from "./music";
import { inspectPart, fullscreen, endPreview, previewPit } from "./engine";
import {
  compounds,
  range,
  wearRate,
  tireGrip,
  wings,
  maps,
  phases,
} from "./game/strategy";
import {
  Wrench,
  Gauge,
  SlidersHorizontal,
  Wind,
  Cpu,
  Droplets,
  ThermometerSnowflake,
  Waypoints,
  Bolt,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  CarFront,
  CircleDot,
  Fan,
  Layers3,
  Zap,
  Cog,
  Box,
  ArrowLeftRight,
  Music2,
  FlagTriangleRight,
  Eye,
  Trophy,
  Timer,
  TrafficCone,
  ChartNoAxesColumn,
  Settings,
  ChevronRight,
  ChevronLeft,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  ArrowLeft,
  Play,
  FootballHelmet,
  Lock,
  Flag,
  Fuel,
  CircleGauge,
  Pause,
  ChevronsRight,
  RotateCcw,
  Home,
  MapPin,
} from "lucide-react";
import {
  boosts,
  cars,
  circuits,
  cameras,
  weather,
  difficulty,
  tires,
  modes,
  type Config,
} from "./game/data";
import { names } from "./game/race";
import { overview } from "./game/overview";
import { Route } from "./game/path";
import {
  useUI,
  config,
  set,
  career,
  stats,
  read,
  get,
  level,
  signIn,
  unlocks,
  remainingXP,
  nextReward,
} from "./store";
import {
  start,
  open,
  back,
  home,
  race,
  pause,
  resume,
  newSeason,
} from "./engine";
import "@fontsource-variable/inter/index.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700-italic.css";
import "./style.css";
const menu = [...modes, "Statistics", "Settings"];
const icons = [Flag, Trophy, Timer, TrafficCone, ChartNoAxesColumn, Settings];
const routes = circuits.map((_, i) => new Route(i));
function fmt(t: number) {
  return t
    ? Math.floor(t / 60) + ":" + (t % 60).toFixed(3).padStart(6, "0")
    : "--:--.---";
}
function Header() {
  const { c } = useUI(),
    [full, update] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const f = () => update(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  return (
    <header>
      <div className="emblem">
        <button title="Back to modes" aria-label="Back to modes" onClick={back}>
          <ArrowLeft />
        </button>
        <svg viewBox="0 0 62 32">
          <path
            fill="#196cff"
            d="M0 31 28 1H41L13 31ZM19 31 44 4 60 31H46L42 23 34 31Z"
          />
        </svg>
        <span>
          APEX <em>/</em> MOTORSPORT
        </span>
      </div>
      <div className="row">
        <button
          title={c.mute ? "Unmute" : "Mute"}
          onClick={() => config({ mute: !c.mute })}
        >
          {c.mute ? <VolumeX /> : <Volume2 />}
        </button>
        <button title="Fullscreen" onClick={() => fullscreen()}>
          {full ? <Minimize /> : <Maximize />}
        </button>
        <div className="driver">
          <FootballHelmet /> {c.teamName || cars[c.car].name}　#
          {c.raceNumber || cars[c.car].number}
        </div>
      </div>
    </header>
  );
}
function Menu() {
  const { focus, c } = useUI();
  const [track, setTrack] = useState(currentSong);

  const id = focus === 1 ? career.round % 8 : c.track;
  useEffect(() => {
    const timer = setInterval(() => setTrack(currentSong()), 800);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      <Header />
      <main className="homeNav">
        <Brand />
        <nav>
          {menu.map((v, i) => {
            const Icon = icons[i];
            return (
              <button
                aria-label={v}
                className={focus === i ? "active" : ""}
                key={v}
                onPointerMove={() => get().focus !== i && set({ focus: i })}
                onClick={() => open(i)}
              >
                <Icon />
                {v}
                <ChevronRight />
              </button>
            );
          })}
        </nav>
      </main>
      <div className="eventLine">
        <MapView route={routes[id]} />
        <div>
          <small>
            {
              [
                "Race weekend",
                "Round " + (id + 1) + " / 8",
                "Personal best",
                "Open practice",

                "Driver record",
                "Options",
              ][focus]
            }
          </small>
          <strong>{circuits[id]}</strong>
          <span>
            {focus === 2
              ? fmt(
                  read(
                    ([1, 3, 5, 7].includes(id) ? "pb2-" : "pb") +
                      id +
                      "-" +
                      c.weather +
                      "time",
                    0,
                  ),
                )
              : (routes[id].length / 1000).toFixed(2) +
                " km　/　" +
                weather[c.weather] +
                (focus < 2 ? "　/　" + c.laps + " laps" : "")}
          </span>
        </div>
      </div>

      {track && (
        <div className="soundtrack">
          <Music2 /> {track}
        </div>
      )}
      <footer>
        <kbd>←</kbd>
        <kbd>→</kbd>
        <kbd>↑</kbd>
        <kbd>↓</kbd> Navigate <kbd>Enter</kbd> Select <kbd>Esc</kbd>
        <ArrowLeft />
      </footer>
    </>
  );
}
function Pick({
  title,
  k,
  items,
  values,
  onPick,
}: {
  title: string;
  k: keyof Config;
  items: string[];
  values?: number[];
  onPick?: () => void;
}) {
  const { c, xp } = useUI();
  const index = values ? values.indexOf(Number(c[k])) : Number(c[k]);
  const limits = unlocks[k];
  const available = items
    .map((_, i) => i)
    .filter((i) => (limits?.[i] ?? 1) <= level(xp));
  const next = limits?.filter((l) => l > level(xp)).sort((a, b) => a - b)[0];
  if (next && available.length < 2)
    return (
      <div
        className="setting lockedPart"
        tabIndex={0}
        title={
          items[limits!.indexOf(next)] +
          " · " +
          remainingXP(xp, next).toLocaleString("en-US") +
          " XP left"
        }
      >
        <span>{title}</span>
        <small>{items[index]}</small>
        <small className="unlock">
          <Lock /> LV {next}
        </small>
      </div>
    );
  function change(delta: number) {
    const n =
      available[
        (available.indexOf(index) + delta + available.length) % available.length
      ];
    config({ [k]: values ? values[n] : typeof c[k] === "boolean" ? !!n : n });
    onPick?.();
  }
  return (
    <div className="setting">
      <span>
        {title}
        {next && (
          <small
            className="moreParts"
            title={
              items[limits!.indexOf(next)] +
              " · " +
              remainingXP(xp, next) +
              " XP left"
            }
          >
            {" "}
            + LV {next}
          </small>
        )}
      </span>
      <section>
        <button title={"Previous " + title} onClick={() => change(-1)}>
          <ChevronLeft />
        </button>
        {items[index]}
        <button title={"Next " + title} onClick={() => change(1)}>
          <ChevronRight />
        </button>
      </section>
    </div>
  );
}
function Slider({
  title,
  k,
  min = 0,
  max = 100,
}: {
  title: string;
  k: keyof Config;
  min?: number;
  max?: number;
}) {
  const { c } = useUI();
  return (
    <div className="setting">
      <span>{title}</span>
      <section>
        <input
          aria-label={title}
          type="range"
          value={+c[k]}
          min={min}
          max={max}
          onChange={(e) => config({ [k]: e.target.valueAsNumber })}
        />
        {c[k]}
        {k === "fov" ? "°" : "%"}
      </section>
    </div>
  );
}
function Action({ label, click }: { label: string; click: () => void }) {
  return (
    <button className="primary" onClick={click}>
      {label}
      <ChevronRight />
    </button>
  );
}
function MapView({ route: r, live = false }: { route: Route; live?: boolean }) {
  const path = React.useMemo(
    () =>
      r.points
        .filter((_, i) => i % 6 === 0)
        .map((p) => p.x + "," + p.z)
        .join(" "),
    [r],
  );
  return (
    <svg className="map" viewBox="-103 -377 590 721">
      <polygon
        points={path}
        fill="none"
        stroke="#060e20"
        strokeWidth="40"
        strokeLinejoin="round"
      />
      <polygon
        points={path}
        fill="none"
        stroke={live ? "#cad7ef" : "#458aff"}
        strokeWidth="14"
        strokeLinejoin="round"
      />
      <g opacity={live && race && !race.pitsOpen ? 0.28 : 1}>
        <path
          d="M0 175 Q0 116 62 91 V-46 Q62 -90 0 -140"
          stroke="#101620"
          strokeWidth="31"
          fill="none"
        />
        <path
          d="M0 175 Q0 116 62 91 V-46 Q62 -90 0 -140"
          stroke="#ffce42"
          strokeWidth="16"
          fill="none"
        />
        <path
          d="M-42 218 L0 175 L-42 132 Z"
          fill="#ffce42"
          stroke="#111827"
          strokeWidth="6"
        />
        <rect
          x="-98"
          y="2"
          width="82"
          height="82"
          rx="10"
          fill="#ffce42"
          stroke="#101620"
          strokeWidth="7"
        />
        <text
          x="-57"
          y="66"
          fontSize="66"
          fontWeight="900"
          textAnchor="middle"
          fill="#101620"
        >
          {live && race && !race.pitsOpen ? "×" : "P"}
        </text>
      </g>
      {live && race ? (
        [...race.field].reverse().map((v) => {
          const p = r.at(v.d, v.pit ? v.x * 3.6 : 0);
          return (
            <circle
              key={v.grid}
              cx={p.x}
              cy={p.z}
              r={v === race?.p ? 28 : 18}
              fill={v === race?.p ? "#2276ff" : "#fff"}
              stroke="#09122e"
              strokeWidth="6"
            />
          );
        })
      ) : (
        <circle r="23" fill="white" />
      )}
    </svg>
  );
}
function Rubber({
  value,
  change,
}: {
  value: number;
  change: (n: number) => void;
}) {
  return (
    <div className="rubber">
      {tires.map((item, i) => (
        <button
          key={item}
          className={i === value ? "chosen" : ""}
          onClick={() => change(i)}
          style={{ "--compound": compounds[i].color } as React.CSSProperties}
        >
          <b>{item[0]}</b>
          {item}
        </button>
      ))}
    </div>
  );
}
function TireInfo({
  index,
  wet,
  track,
  sky,
}: {
  index: number;
  wet: number;
  track: number;
  sky: string;
}) {
  const tire = compounds[index];
  const laps = 1 / (routes[track].length * wearRate(index, wet > 0.35));
  return (
    <div className="compoundInfo" style={{ borderColor: tire.color }}>
      <strong>
        {sky} · {tires[index]} · ~{laps.toFixed(1)} laps
      </strong>
      <div>{tire.note}</div>
      <div>
        Grip　Dry {Math.round(tire.dry * 100)}　Wet{" "}
        {Math.round(tire.rain * 100)}　Now{" "}
        {Math.round(tireGrip(index, wet) * 100)}
      </div>
    </div>
  );
}
function Tuning() {
  const { c } = useUI();
  return (
    <>
      <Rubber value={c.tire} change={(tire) => config({ tire })} />
      <TireInfo
        index={c.tire}
        wet={c.weather === 2 ? 1 : 0}
        track={c.track}
        sky={weather[c.weather]}
      />
      <Slider title="Starting fuel" k="fuel" min={10} />
      <Pick title="Engine mode" k="map" items={maps} />
      <Pick title="Wing" k="wing" items={wings} />
      <Pick title="Brakes" k="brakes" items={["Gentle", "Standard", "Firm"]} />
      <p className="note">
        {
          [
            "Lower fuel use and engine wear",
            "Balanced power and fuel use",
            "More power, fuel use and engine wear",
          ][c.map]
        }{" "}
        · {["Faster straights", "Balanced aero", "More corner grip"][c.wing]}
      </p>
    </>
  );
}
function Tabs({
  state,
  change,
  labels,
}: {
  state: boolean;
  change: (v: boolean) => void;
  labels: string[];
}) {
  return (
    <div className="tabs">
      {labels.map((item, i) => (
        <button
          key={item}
          onClick={() => change(!!i)}
          className={state === !!i ? "current" : ""}
        >
          {i ? <SlidersHorizontal /> : <Gauge />}
          {item}
        </button>
      ))}
    </div>
  );
}
function Setup() {
  const { mode, c } = useUI(),
    [tune, show] = useState(false),
    length = routes[c.track].length;
  const laps = range(c.fuel, c.map, length, c);
  return (
    <div className="setup">
      <aside
        className="routeCard"
        style={
          {
            "--route": [
              "#175dd8",
              "#0c928e",
              "#d67929",
              "#0a8fc2",
              "#6b7c90",
              "#6aa9cf",
              "#bb432c",
              "#8837df",
            ][c.track],
          } as React.CSSProperties
        }
      >
        <small>
          CIRCUIT　0{c.track + 1} / 0{circuits.length}
        </small>
        <MapView route={routes[c.track]} />
        <b>{circuits[c.track]}</b>
        <small>{(length / 1000).toFixed(3)} KM • 3 SECTORS</small>
        <div className="estimate">
          <div>
            <Fuel /> Fuel range <strong>{laps.toFixed(1)} laps</strong>
          </div>
          <div>
            <CircleGauge /> Tire life{" "}
            <strong>
              ~{(1 / (length * wearRate(c.tire, c.weather === 2))).toFixed(1)}{" "}
              laps
            </strong>
          </div>
        </div>
        <span className="advice">
          {c.weather === 4
            ? "Rain from 45 s · evolving grip"
            : c.weather === 2
              ? c.tire !== 3
                ? "Wet tires recommended"
                : "Wet tires · Rain"
              : c.tire >= 3
                ? c.weather === 2
                  ? "Wet tires recommended"
                  : "Choose slicks for a dry track"
                : mode < 2 && laps < c.laps
                  ? "Plan a refueling stop"
                  : tires[c.tire] + " · " + weather[c.weather]}
        </span>
      </aside>
      <article>
        <Tabs labels={["Session", "Car setup"]} state={tune} change={show} />
        {tune ? (
          <Tuning />
        ) : (
          <>
            {mode !== 1 && <Pick title="Circuit" k="track" items={circuits} />}
            {mode < 2 && (
              <>
                <Pick title="Difficulty" k="level" items={difficulty} />
                <Pick
                  title="Laps"
                  k="laps"
                  items={["3", "5", "10", "20"]}
                  values={[3, 5, 10, 20]}
                />
              </>
            )}
            <Pick title="Tires" k="tire" items={tires} />
            <Pick title="Weather" k="weather" items={weather} />
            <Pick
              title="Transmission"
              k="auto"
              items={["Manual", "Automatic"]}
            />
            <Pick title="Camera" k="cam" items={cameras} />
          </>
        )}
        <Action
          label={mode === 1 ? "Start season" : "Start " + modes[mode]}
          click={start}
        />
      </article>
    </div>
  );
}
function SettingsPage() {
  const [tab, select] = useState(0);
  const { c } = useUI();
  const size = () => `${innerWidth} × ${innerHeight}`;
  const [screen, resize] = useState(size);
  useEffect(() => {
    const measure = () => resize(size());
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  return (
    <div className="desk Settings">
      <DeskHeader title="Settings" />
      <div className="deskBody">
        <div className="deskNav">
          {["Display", "Audio", "Driving", "Controls"].map((t, i) => (
            <button
              key={t}
              className={i === tab ? "chosen" : ""}
              onClick={() => select(i)}
            >
              <small>0{i + 1}</small>
              {t}
              <ChevronRight />
            </button>
          ))}
        </div>
        <div className={tab === 1 ? "options mix" : "options"} key={tab}>
          {tab === 0 ? (
            <>
              <h3>Display</h3>
              <p className="displayStatus">
                <span>{screen}</span>
                <span aria-hidden="true">•</span>
                <span>
                  {document.fullscreenElement ? "Fullscreen" : "Windowed"}
                </span>
              </p>
              <Pick
                title="Graphics"
                k="quality"
                items={["Low", "Medium", "High"]}
              />
              <Slider title="Resolution" k="scale" min={50} max={150} />
              <Pick
                title="Fullscreen"
                k="autoFull"
                items={["Manual", "On start"]}
              />
              <Pick title="Camera" k="cam" items={cameras} />
              <Slider title="Field of view" k="fov" min={50} max={90} />
              <button className="deskAction" onClick={() => fullscreen()}>
                Toggle fullscreen　 F
              </button>
            </>
          ) : tab === 1 ? (
            <>
              <h3>Audio</h3>
              <p>Mute silences both the race and menu music.</p>
              <Slider title="Race volume" k="volume" />
              <Slider title="Menu music" k="menuVolume" />
              <Slider title="Engine sound" k="engineLevel" />
              <Slider title="Tires & road" k="trackVolume" />
              <Slider title="Weather & crowd" k="environment" />
              <Pick title="Mute" k="mute" items={["Off", "On"]} />
            </>
          ) : tab === 2 ? (
            <>
              <h3>Driving</h3>
              <p>Difficulty applies to your next race.</p>
              <Slider title="Steering" k="sensitivity" min={65} max={140} />
              <Pick title="Gearbox" k="auto" items={["Manual", "Auto"]} />
              <Pick title="Difficulty" k="level" items={difficulty} />
            </>
          ) : (
            <>
              <h3>Controls</h3>
              <div className="keyChart">
                {[
                  "W / S|Throttle / brake, reverse",
                  "A / D|Steer",
                  "Space|Handbrake",
                  "Shift / Ctrl|Nitro, or gear up / down in Manual",
                  "X / Z|Gear up / down in Manual",
                  "M|Gearbox",
                  "E|Hold DRS",
                  "T / P|Tires / reminder",
                  "R / C|Reset or change burst tire / camera",
                  "B|Pit strategy",
                  "G|Engine mode",
                  "N|Hold nitro",
                  "F / Esc|Fullscreen / pause",
                ].map((t) => (
                  <div key={t}>
                    <kbd>{t.split("|")[0]}</kbd>
                    {t.split("|")[1]}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
function DeskHeader({ title }: { title: string }) {
  const { c } = useUI();
  return (
    <div className="deskHeader">
      <button onClick={back}>
        <ArrowLeft />
        Back
      </button>
      <h1>{title}</h1>
      <strong>
        #{c.raceNumber || cars[c.car].number}　{c.driver || cars[c.car].name}
      </strong>
    </div>
  );
}
function Championship() {
  const { dialog } = useUI(),
    drivers = names.map((n, i) => (i ? n : career.config.driver || n)),
    teams = cars.map((_, i) =>
      career.points.reduce(
        (a, b, j) => a + ((j + career.team) % cars.length === i ? b : 0),
        0,
      ),
    ),
    sort = (a: number[]) => a.map((_, i) => i).sort((i, j) => a[j] - a[i]);
  return (
    <>
      <h3>
        {career.round === circuits.length
          ? "Champion · " + drivers[sort(career.points)[0]]
          : "Round " +
            (career.round + 1) +
            " / " +
            circuits.length +
            "   ·   " +
            circuits[career.round]}
      </h3>
      <div className="setup">
        {[career.points, teams].map((a, j) => (
          <article key={j}>
            <small>{j ? "Team" : "Driver"} standings</small>
            {sort(a).map((i, k) => (
              <div className="standing" key={i}>
                {k + 1}　{j ? cars[i].name : drivers[i]}
                <b>{a[i]}</b>
              </div>
            ))}
          </article>
        ))}
      </div>
      {dialog ? (
        <Action label="Confirm season reset" click={newSeason} />
      ) : (
        <>
          {career.round < circuits.length && (
            <Action
              label={career.round ? "Continue season" : "Set up season"}
              click={career.round ? start : newSeason}
            />
          )}{" "}
          {!!career.round && (
            <button className="sub" onClick={() => set({ dialog: true })}>
              New season
            </button>
          )}
        </>
      )}
    </>
  );
}
function Results() {
  const r = race!,
    order = r.order;
  return (
    <>
      <div className="rewardLine">
        LV {level(get().xp)}　/　{nextReward(get().xp)}
      </div>
      <Ceremony race={r} />
      {order.map((v, i) => (
        <div className={"standing " + (v === r.p ? "you" : "")} key={i}>
          {i + 1}　{v === r.p ? r.c.driver || "You" : v.name} ·{" "}
          {r.online?.members.find((m) => m.name === v.name)?.team ||
            cars[v.id].name}
          <b>
            {v.penalty ? "+" + v.penalty + "s　" : ""}
            {v.finish === 999999 ? "DNF" : fmt(v.finish)}
          </b>
        </div>
      ))}
      <Action
        label={r.online ? "Multiplayer" : r.mode ? "Standings" : "Race again"}
        click={() => {
          if (r.online) {
            home();
            set({ page: "Multiplayer" });
            return;
          }
          if (r.mode) {
            home();
            open(1);
          } else start();
        }}
      />
    </>
  );
}
import { series, finalDrive } from "./game/series";
function partSpec(
  key: keyof Config,
  title: string,
  items: readonly string[],
  icon: typeof Gauge,
  view: number,
  note: string,
) {
  return { key, title, items, icon, view, note };
}
function advanced(i: number) {
  const [k, title, items] = series[i];
  return partSpec(
    k,
    title,
    items,
    [
      Layers3,
      Gauge,
      CircleDot,
      FootballHelmet,
      Wind,
      CarFront,
      Eye,
      SlidersHorizontal,
      Flag,
      Cog,
    ][i],
    [0, 1, 1, 7, 1, 0, 7, 0, 1, 5][i],
    [
      "Select a complete paint theme.",
      "Shift braking force between axles.",
      "Change the finish on all four rims.",
      "Change helmet graphics.",
      "Open ducts improve cooling and increase drag.",
      "Adjust body reflections.",
      "Select a visor tint.",
      "Lower ride height adds load and reduces clearance.",
      "Change sidewall lettering.",
      "Adjust the final drive across all gears.",
    ][i],
  );
}
const catalogs = [
  [
    partSpec(
      "kit",
      "Body kit",
      kitNames,
      CarFront,
      0,
      "Floor and sidepod geometry",
    ),
    partSpec(
      "cover",
      "Engine cover",
      coverNames,
      Box,
      6,
      "Cowling and air outlets",
    ),
    partSpec("fin", "Fin", finNames, Wind, 6, "Engine spine"),
    partSpec(
      "diffuser",
      "Diffuser",
      diffusers.map((v) => v.name),
      Layers3,
      3,
      "Underfloor exit",
    ),
  ],
  [
    partSpec("rim", "Rims", rimNames, CircleDot, 1, "Wheel design and spokes"),
    partSpec("tire", "Compound", tires, Gauge, 1, "Grip and tyre life"),
    partSpec(
      "tread",
      "Tread",
      treadNames,
      Layers3,
      1,
      "Visual only · grip follows the compound",
    ),
    partSpec("line", "Tire stripe", lineNames, Flag, 1, "Sidewall markings"),
    advanced(2),
    advanced(8),
  ],
  engineOptions.map((v, i) =>
    partSpec(
      v.key,
      v.title,
      v.items,
      [Gauge, Wind, Droplets, Cpu, ThermometerSnowflake, Waypoints, Bolt][i],
      2,
      "",
    ),
  ),
  [
    partSpec(
      "transmission",
      "Transmission",
      transmissions.map((v) => v.name),
      Cog,
      5,
      "Gear spacing",
    ),
    advanced(9),
    partSpec(
      "auto",
      "Shifting",
      ["Manual", "Auto"],
      SlidersHorizontal,
      5,
      "Manual · Shift up and Ctrl down",
    ),
  ],
  [
    partSpec(
      "nitro",
      "Nitro",
      nitroNames,
      Zap,
      4,
      "Hold N to deploy · full service refills tanks",
    ),
    partSpec(
      "boostType",
      "Boost",
      boosts.map((b) => b.name),
      Bolt,
      4,
      "Boost changes acceleration and duration",
    ),
  ],
  [0, 3, 6, 5, 1, 4, 7, 9].map(advanced),
];
function Garage() {
  const [tab, selectTab] = useState(1);
  const [view, selectView] = useState(0);
  const [section, chooseSection] = useState(1);
  const [part, selectPart] = useState(0);
  const groups = ["Bodywork", "Wheels", "Engine", "Gearbox", "Nitro", "Pro"];
  const angles = [0, 1, 2, 5, 4, 0];
  function chooseGroup(i: number) {
    chooseSection(i);
    selectPart(0);
    focus(i === 4 && !get().c.nitro ? 0 : angles[i]);
  }
  function focus(i: number) {
    selectView(i);
    inspectPart(i);
  }
  useEffect(() => () => inspectPart(0), []);

  const { c, xp } = useUI(),
    car = cars[c.car],
    kit = bodyKits[c.kit],
    gearbox = transmissions[c.transmission],
    tune = output(c),
    catalog = catalogs[section],
    component = catalog[part],
    thresholds = unlocks[component.key] ?? [],
    next = thresholds.filter((n) => n > level(xp)).sort((a, b) => a - b)[0],
    locked = !!next && thresholds.filter((n) => n <= level(xp)).length < 2,
    option = locked ? thresholds.indexOf(next) : Number(c[component.key]),
    changes = section === 2 ? engineOptions[part].effects[option] : null,
    aero =
      component.key === "kit"
        ? bodyKits[option]
        : component.key === "fin"
          ? fins[option]
          : component.key === "diffuser"
            ? diffusers[option]
            : null;
  const views = [
    "Full car",
    "Wheels",
    "Engine",
    "Rear",
    "Nitro",
    "Gearbox",
    "Cover",
    "Helmet",
  ];
  const signed = (n: number) => (n > 0 ? "+" : "") + Number(n.toFixed(1)) + "%";
  return (
    <>
      <main className={tab === 2 ? "garage components" : "garage"}>
        <button className="back" title="Main menu" onClick={back}>
          <ArrowLeft /> {get().returnTo === "Hub" ? "Modes" : "Main menu"}
        </button>
        <h1>Garage</h1>
        <button
          className="garageTeam"
          title="Change team"
          aria-label="Change team"
          onClick={() => set({ page: "Team", teamOrigin: "Garage" })}
        >
          <i style={{ background: car.color }} />
          <b>{c.teamName || car.name}</b>
          <span>{car.code}</span>
          <ArrowLeftRight />
        </button>
        <div className="tabs">
          {["Specs", "Car setup", "3D parts", "Livery"].map((label, i) => (
            <button
              key={i}
              className={i === tab ? "current" : ""}
              onClick={() => {
                selectTab(i);
                if (i === 2) chooseGroup(section);
                else focus(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 3 ? (
          <div className="livery">
            <label className="setting">
              Driver name
              <input
                placeholder="Your name"
                maxLength={16}
                value={c.driver}
                onChange={(e) => config({ driver: e.target.value })}
              />
            </label>
            <label className="setting">
              Race number
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                autoComplete="off"
                pattern="[0-9]{0,2}"
                placeholder={String(car.number)}
                value={c.raceNumber || ""}
                onChange={(e) => {
                  const text = e.target.value
                    .replace(/[^0-9]/g, "")
                    .slice(0, 2);
                  config({
                    raceNumber: text.startsWith("0") ? text : Number(text),
                  });
                }}
              />
            </label>
            <Pick
              title="Paint"
              k="paint"
              items={[
                "Team",
                "Glacier",
                "Carbon",
                "Crimson",
                "Racing green",
                "Champagne",
                "Custom",
              ]}
            />
            <Pick title="Livery design" k="pattern" items={patterns} />
            {(["primary", "secondary"] as const).map((k, i) => (
              <label className="setting" key={k}>
                {i ? "Accent color" : "Body color"}
                <section>
                  {c[k].toUpperCase()}
                  <input
                    type="color"
                    value={c[k]}
                    onChange={(e) => config({ [k]: e.target.value, paint: 6 })}
                  />
                </section>
              </label>
            ))}
            <p>
              Paint sets the base color. Livery uses the accent color for
              graphics on the nose, sidepods and cover.
            </p>
          </div>
        ) : tab === 2 ? (
          <>
            <div className="partNav">
              {groups.map((title, i) => (
                <button
                  key={title}
                  aria-label={title + " upgrades"}
                  aria-pressed={section === i}
                  onClick={() => chooseGroup(i)}
                >
                  {React.createElement(
                    [Layers3, CircleDot, Fan, Cog, Zap, SlidersHorizontal][i],
                  )}
                  {title}
                </button>
              ))}
            </div>
            <section
              className={
                "partList engineGrid" + (catalog.length % 2 ? " oddGrid" : "")
              }
            >
              {catalog.map(({ key, title, items, icon: Icon, view }, i) => {
                const activate = () => {
                  selectPart(i);
                  focus(view === 4 && !get().c.nitro ? 0 : view);
                };
                return (
                  <div
                    key={key}
                    className={"engineCard" + (part === i ? " activePart" : "")}
                    onPointerEnter={() => selectPart(i)}
                    onFocus={activate}
                    onClick={activate}
                  >
                    <Icon className="partIcon" aria-hidden />
                    <Pick
                      k={key}
                      title={title}
                      items={[...items]}
                      onPick={activate}
                    />
                  </div>
                );
              })}
              <div className="partEffect">
                <div>
                  <strong>
                    {locked ? "Preview" : "Fitted"} · {component.items[option]}
                  </strong>
                  {locked && (
                    <span>
                      {remainingXP(xp, next).toLocaleString("en-US")} XP left
                    </span>
                  )}
                </div>
                <div>
                  {changes ? (
                    ["Torque", "Fuel use", "Wear"].map((name, i) => (
                      <span key={name}>
                        {name}{" "}
                        <b
                          className={
                            changes[i]
                              ? (i === 0 ? changes[i] > 0 : changes[i] < 0)
                                ? "gain"
                                : "cost"
                              : ""
                          }
                        >
                          {signed(changes[i])}
                        </b>
                      </span>
                    ))
                  ) : (
                    <span>
                      {aero
                        ? "Load " +
                          signed(aero.load) +
                          " · Drag " +
                          signed(aero.drag)
                        : component.key === "transmission"
                          ? transmissions[option].note
                          : component.key === "tire"
                            ? compounds[option].note
                            : component.note}
                    </span>
                  )}
                </div>
              </div>
            </section>
          </>
        ) : tab === 1 ? (
          <Tuning />
        ) : (
          <>
            {car.stats.map((s, i) => (
              <div key={i} className="stat">
                {
                  [
                    "Top speed",
                    "Acceleration",
                    "Handling",
                    "Braking",
                    "Downforce",
                  ][i]
                }
                <span>{s}</span>
                <section>
                  <div style={{ width: s + "%" }} />
                </section>
              </div>
            ))}
          </>
        )}
        <button className="demoButton" onClick={previewPit}>
          <Play /> Pit stop preview
        </button>
      </main>
      <div
        className={
          "tuneReadout" +
          (view !== 5 && tab === 1
            ? " setupStrip"
            : tab === 2 && section === 2
              ? " engineTotals"
              : "")
        }
      >
        {view === 5 ? (
          <>
            <div className="shiftMode">
              <b>{gearbox.name} · 8-speed</b>
              {["Manual", "Auto"].map((label, i) => (
                <button
                  key={label}
                  aria-pressed={+c.auto === i}
                  onClick={() => config({ auto: !!i })}
                >
                  {label}
                </button>
              ))}
            </div>
            <span>{gearbox.note}</span>
            <span>
              Low-speed torque {signed((gearbox.launch - 1) * 100)} · High-speed
              torque {signed((gearbox.high - 1) * 100)}
            </span>
            <div className="ratioChart">
              {gearbox.speeds.map((v, i) => (
                <div key={i}>
                  <small>G{i + 1}</small>
                  <b>{Math.round((v * 3.6) / finalDrive(c.ratio))}</b>
                </div>
              ))}
            </div>
            <span>Redline speed per gear · km/h</span>
          </>
        ) : tab === 2 && view === 1 ? (
          <>
            <b>
              {rimNames[c.rim]} · {tires[c.tire]}
            </b>
            <span>
              {treadNames[c.tread]} tread · {lineNames[c.line]} stripe
            </span>
            <span>Grip and wear follow the compound.</span>
          </>
        ) : tab === 2 && view === 6 ? (
          <>
            <b>
              {coverNames[c.cover]} cover · {finNames[c.fin]}
            </b>
            <span>
              Fin load {signed(c.fin * 6.1)} · Drag {signed(c.fin * 2.3)}
            </span>
            <span>Cover styling is cosmetic.</span>
          </>
        ) : tab === 2 && section === 2 ? (
          <>
            <div>
              <small>Installed engine</small>
              <b>{motors[c.motor]}</b>
            </div>
            {Object.entries({
              Torque: tune.torque,
              "Fuel use": tune.fuel,
              Wear: tune.wear,
            }).map(([title, n]) => (
              <div key={title}>
                <small>{title}</small>
                <b>{n ? signed(n) : "Stock"}</b>
              </div>
            ))}
          </>
        ) : tab === 2 && section === 4 ? (
          <strong style={{ color: boosts[c.boostType].color }}>
            {c.nitro
              ? boosts[c.boostType].name +
                " N₂O　+" +
                boosts[c.boostType].force +
                " m/s²　/　" +
                (c.nitro * boosts[c.boostType].seconds).toFixed(1) +
                " s"
              : "Nitro off"}
          </strong>
        ) : tab === 2 && section === 0 ? (
          <>
            <b>
              {kit.name} · {finNames[c.fin]}
            </b>
            <span>
              Aero load{" "}
              {signed(kit.load + fins[c.fin].load + diffusers[c.diffuser].load)}
              　Drag{" "}
              {signed(kit.drag + fins[c.fin].drag + diffusers[c.diffuser].drag)}
            </span>
          </>
        ) : tab === 1 ? (
          <>
            {[
              [
                "Wing",
                wings[c.wing],
                [
                  "−32% load · −14% drag",
                  "Balanced load & drag",
                  "+32% load · +14% drag",
                ][c.wing],
              ],
              [
                "Brakes",
                ["Gentle", "Standard", "Firm"][c.brakes],
                ["−14% brake force", "Base brake force", "+14% brake force"][
                  c.brakes
                ],
              ],
              [
                "Fuel",
                c.fuel + " L",
                range(c.fuel, c.map, routes[c.track].length, c).toFixed(1) +
                  " laps estimated",
              ],
              [
                "Engine",
                maps[c.map],
                ["−9% torque", "Base torque", "+9% torque"][c.map],
              ],
            ].map(([name, value, effect]) => (
              <div key={name}>
                <small>{name}</small>
                <b>{value}</b>
                <span>{effect}</span>
              </div>
            ))}
          </>
        ) : null}
      </div>
      <div className="inspect" role="group" aria-label="Inspection camera">
        <span className="viewName">{views[view]}</span>
        {[CarFront, CircleDot, Fan, Layers3, Zap, Cog, Box, FootballHelmet].map(
          (Icon, i) => {
            const name = views[i];
            return i === 4 && !c.nitro ? null : (
              <button
                key={name}
                title={name}
                aria-label={name}
                aria-pressed={view === i}
                className={view === i ? "selected" : ""}
                onClick={() => {
                  if (tab === 2 && i !== 0) {
                    chooseSection([0, 1, 2, 0, 4, 3, 0, 5][i]);
                    selectPart([0, 0, 0, 3, 0, 0, 1, 1][i]);
                  }
                  focus(i);
                }}
              >
                <Icon />
              </button>
            );
          },
        )}
      </div>
    </>
  );
}
function Stats() {
  const [selected, choose] = useState(get().c.track);
  const [flat, setFlat] = useState(false);
  const aerial = React.useRef<ReturnType<typeof overview> | null>(null);
  React.useLayoutEffect(() => {
    const map = overview(routes[selected]);
    aerial.current = map;
    return () => {
      map.destroy();
      aerial.current = null;
    };
  }, [selected]);
  const records = circuits.map((_, i) =>
    weather.map((_, j) =>
      read(([1, 3, 5, 7].includes(i) ? "pb2-" : "pb") + i + "-" + j, 0),
    ),
  );
  const best = (i: number) =>
    Math.min(...records[i].map((v) => v || Infinity)) % Infinity;
  return (
    <div className={"desk Statistics" + (flat ? " flatMap" : "")}>
      <DeskHeader title="Statistics" />
      <div className="totals">
        {[
          ["Races", stats.races],
          ["Wins", stats.wins],
          ["Podiums", stats.podiums],
          ["Laps", stats.laps],
          ["Distance", (stats.distance / 1000).toFixed(1) + " km"],
          ["Top speed", stats.peak.toFixed(1) + " km/h"],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div className="book">
        <div>
          <h3>Personal bests</h3>
          {circuits.map((name, i) => (
            <button
              key={name}
              className={selected === i ? "chosen" : ""}
              onClick={() => choose(i)}
            >
              <small>0{i + 1}</small>
              {name}
              <b>{fmt(best(i))}</b>
            </button>
          ))}
        </div>
        <div className="course">
          <div className="mapTools">
            <button aria-pressed={!flat} onClick={() => setFlat(false)}>
              3D
            </button>
            <button aria-pressed={flat} onClick={() => setFlat(true)}>
              2D
            </button>
            {!flat && (
              <>
                <button
                  title="Rotate left"
                  onClick={() => aerial.current?.rotate(-0.35)}
                >
                  <ChevronLeft />
                </button>
                <button
                  title="Rotate right"
                  onClick={() => aerial.current?.rotate(0.35)}
                >
                  <ChevronRight />
                </button>
              </>
            )}
          </div>
          {flat && <MapView route={routes[selected]} />}
          <div className="courseInfo">
            <h3>{circuits[selected]}</h3>
            <p>
              {(routes[selected].length / 1000).toFixed(3)} km　 /　{" "}
              {best(selected)
                ? weather[records[selected].indexOf(best(selected))] +
                  "　" +
                  fmt(best(selected))
                : "No timed laps"}
            </p>
            <button
              className="deskAction"
              onClick={() => {
                config({ track: selected });
                open(2);
              }}
            >
              Time trial <ChevronRight />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
function HUD() {
  const [, refresh] = useState(0);
  useEffect(() => {
    const h = setInterval(() => refresh((x) => x + 1), 50);
    return () => clearInterval(h);
  }, []);
  const r = race!,
    { p, c, time, order } = r,
    i = order.indexOf(p),
    gap = (j: number) =>
      order[j]
        ? (
            Math.abs(p.d - order[j].d) / Math.max(p.speed, order[j].speed, 1)
          ).toFixed(2) + "s"
        : "—";
  if (p.service && p.job) {
    const { stage, tire, fuel, engine, repair, j } = phases(p);
    const title =
      stage === "Tires"
        ? tire < 1
          ? "Loosen wheel nuts"
          : tire < 2.25
            ? "Remove wheels"
            : tire < 3.55
              ? "Fit " + tires[p.next] + " tires"
              : "Torque & lower"
        : stage === "Fuel"
          ? fuel < 0.65
            ? "Connect hose"
            : fuel < j.fuel - 0.65
              ? "Refueling"
              : "Disconnect hose"
          : stage === "Engine"
            ? engine < 0.57
              ? "Open engine cover"
              : engine < j.overhaul - 0.57
                ? "Engine service"
                : "Close engine cover"
            : stage === "Bodywork"
              ? repair / j.repair < 0.36
                ? "Remove front wing"
                : repair / j.repair < 0.8
                  ? "Fit new front wing"
                  : "Lock mounting pins"
              : stage === "Arrival"
                ? "Car in position"
                : "Clear to go";
    return (
      <div className="hud serviceHud">
        <div className="pitTitle">
          <small>
            {r.preview ? "Garage preview" : "Pit stop " + (p.stops + 1)}
          </small>
          <h2>{title}</h2>
        </div>
        <button className="pitExit" onClick={r.preview ? endPreview : pause}>
          {r.preview ? "Exit preview" : "Pause"} <kbd>Esc</kbd>
        </button>
        <div className="pitStrip">
          <div className="jobs">
            {!!j.tires && (
              <span className={stage === "Tires" ? "on" : ""}>
                {tires[j.old]} → {tires[p.next]}
              </span>
            )}
            {!!j.liters && (
              <span className={stage === "Fuel" ? "on" : ""}>
                Fuel {p.fuel.toFixed(1)} L
              </span>
            )}
            {!!j.repair && (
              <span className={stage === "Bodywork" ? "on" : ""}>
                Body {Math.round(100 - p.damage * 100)}%
              </span>
            )}
            {!!j.overhaul && (
              <span className={stage === "Engine" ? "on" : ""}>
                Engine {Math.round(100 - p.motorWear * 100)}%
              </span>
            )}
            <strong>{p.service.toFixed(1)} s</strong>
          </div>
          <progress max={p.serviceTime} value={p.serviceTime - p.service} />
        </div>
      </div>
    );
  }
  return (
    <div className="hud">
      <div className="left">
        <small>
          {r.online ? (r.online.custom ? "Custom" : "Unranked") : modes[r.mode]}
          　 /　 {circuits[c.track]}
        </small>
        <h2>
          {r.mode < 2 && (
            <>
              P{1 + i}
              <em> / {r.field.length}　</em>
            </>
          )}{" "}
          LAP {r.mode < 2 ? Math.min(c.laps, p.lap + 1) : p.lap + 1}
          <em>{r.mode < 2 ? " / " + c.laps : ""}</em>
        </h2>
        {r.mode < 2 && (
          <div>
            ↑ {gap(i - 1)}　 ↓ {gap(i + 1)}　 +{p.penalty}s
          </div>
        )}
      </div>
      <div className="right">
        <button title="Pause" onClick={pause}>
          <Pause />
        </button>
        <b>{fmt(Math.max(0, time - p.start))}</b>
        <p>BEST　{fmt(r.online ? p.best : r.best)}</p>
        {[0, 1, 2].map((j) => (
          <span key={j}>
            {" "}
            S{j + 1} {p.sectors[j]?.toFixed(2) || "—"}{" "}
          </span>
        ))}
      </div>
      <MapView route={r.route} live />
      {!r.online && r.pitsOpen && !p.pit && time >= 0 && (
        <div className="pitGuide">
          {(r.advice || r.planned) && (
            <strong>
              {r.advice ? r.advice + " · Pit suggested" : "Service planned"}
            </strong>
          )}
          <span>
            {r.conditions}　·　PIT ↗{" "}
            {r.fork ? "OPEN" : Math.ceil(r.toEntry) + " m"}
          </span>
        </div>
      )}
      {r.pitsOpen && (
        <button
          className="pitButton"
          hidden={!!r.online}
          style={r.online ? { display: "none" } : undefined}
          disabled={!!p.pit}
          onClick={() => set({ page: "Pit strategy" })}
        >
          <Wrench /> {p.pit ? "Pit lane" : "Pit strategy"} <kbd>B</kbd>
        </button>
      )}
      {time > 0 && (
        <div className={"flag " + (p.impact || p.out ? "yellow" : "green")}>
          <Flag />
          {p.impact || p.out
            ? "Caution"
            : p.lap === c.laps - 1 && r.mode < 2
              ? "Final lap"
              : "Green"}
        </div>
      )}
      <div className="gauge">
        <small className={p.available ? "green" : ""}>
          {p.drs ? "DRS ACTIVE" : p.available ? "DRS · E" : "DRS OFF"}　{" "}
          {Math.round(p.rpm)} RPM
        </small>
        <progress max={15300} value={p.rpm} />
        <h2>
          <u>{p.speed < 0 ? "R" : p.gear}</u>{" "}
          {Math.round(Math.abs(p.speed) * 3.6)} <em>KM/H</em>
        </h2>
        <section>
          <i style={{ background: compounds[p.compound].color }} />{" "}
          {p.flat >= 0 ? (
            <strong style={{ color: "#ff6951" }}>
              {p.repairing
                ? `New tires in ${Math.ceil(p.repairing)} s`
                : r.pitsOpen
                  ? p.punctureWarning
                  : p.punctureLabel + " · press R"}
            </strong>
          ) : (
            tires[p.compound] + " " + Math.round(100 - 100 * p.wear) + "%"
          )}
          　
          <Fuel />
          {Math.max(0, Math.round(p.fuel))}%　DMG {Math.round(p.damage * 100)}%
        </section>
        {c.nitro > 0 && (
          <div className="nitrous">
            <b>{c.auto ? "SHIFT" : "N"} · N₂O</b>
            <span>
              <i
                style={{
                  width: p.charge + "%",
                  background: p.firing ? "white" : boosts[c.boostType].color,
                }}
              />
            </span>
            {Math.ceil(p.charge)}%
          </div>
        )}
        <div className="engineStatus">
          {!r.online && "G · "}
          {maps[c.map]}　 ENG {Math.round(100 - p.motorWear * 100)}%　 PIT{" "}
          {p.stops}
        </div>
        <div className={p.fuel < 10 ? "yellow" : "engineStatus"}>
          {range(p.fuel, c.map, r.route.length, c).toFixed(1)} laps of fuel ·{" "}
          {cameras[c.cam]}
        </div>
      </div>
      <div className="signal">
        {r.online && r.p.finish ? (
          `Finished P${i + 1}` +
          (r.watching ? " · Watching " + r.field[r.watching].name : "")
        ) : r.online && r.online.members.some((m) => !m.ready && !m.left) ? (
          "Waiting for grid"
        ) : time < 0 ? (
          <>
            <div>
              {[0, 1, 2, 3].map((j) => (
                <i className={j <= time + 4 ? "red" : ""} key={j} />
              ))}
            </div>
            {r.falseStart ? "False start +3 s" : "Hold until green"}
          </>
        ) : time < 1 ? (
          <strong>GO!</strong>
        ) : r.laneHint ? (
          r.laneHint
        ) : time < r.until ? (
          r.notice
        ) : Math.abs(p.x) > 7 ? (
          "⚑ Track limits"
        ) : (
          ""
        )}
      </div>
    </div>
  );
}
function App() {
  const { page, mode } = useUI();
  if (page === "Restoring") return null;
  if (["Title", "Welcome", "Hub", "Team", "Multiplayer"].includes(page))
    return <Entry />;
  if (page === "Settings") return <SettingsPage />;
  if (page === "Statistics") return <Stats />;
  if (page === "Menu") return <Menu />;
  if (page === "Garage") return <Garage />;
  if (page === "Drive") return <HUD />;
  if (page === "Pit strategy") return <Strategy />;
  return (
    <div className="overlay">
      <div className={"panel " + page}>
        <button className="back" onClick={back}>
          <ArrowLeft />
          {page === "Pause" ? "Resume" : "Back"}
        </button>
        <h1>{page === "Setup" ? modes[mode] : page}</h1>
        {page === "Setup" ? (
          <Setup />
        ) : page === "Championship" ? (
          <Championship />
        ) : page === "Results" ? (
          <Results />
        ) : (
          <>
            <Action label="Resume" click={resume} />
            {race?.pitsOpen && !race.online && !race.p.pit && (
              <Action
                label="Pit strategy"
                click={() => set({ page: "Pit strategy" })}
              />
            )}
            {!race?.online ? (
              <Action label="Restart" click={start} />
            ) : (
              <p>Online race continues while this menu is open.</p>
            )}
            <Action label="Settings" click={() => set({ page: "Settings" })} />
            <Action label="Main menu" click={home} />
          </>
        )}
      </div>
    </div>
  );
}
void signIn("restore", "", "").catch(() => set({ page: "Welcome" }));
createRoot(document.getElementById("root")!).render(<App />);
