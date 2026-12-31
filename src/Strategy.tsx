import React, { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CloudRain,
  Sun,
  Cloud,
  Moon,
  Timer,
  Fuel,
  Wrench,
  Check,
} from "lucide-react";
import { cars, circuits, tires } from "./game/data";
import { race, resume } from "./engine";
import { inspection } from "./game/inspection";
import {
  compounds,
  tireGrip,
  wearRate,
  plan,
  repairs,
  range,
} from "./game/strategy";
import "./strategy.css";

export function Strategy() {
  const r = race!,
    { p, c } = r;
  const entering = p.awaitingService;
  const plate = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    inspection(plate.current!, r);
  }, [r]);
  const [draft, update] = useState(() => ({
    next: p.next,
    changeTires: p.changeTires,
    repair: p.repair,
    targetFuel: p.targetFuel,
  }));
  const set = (patch: Partial<typeof draft>) =>
    update((old) => ({ ...old, ...patch }));
  const bill = plan({ ...p, ...draft });
  const index = draft.changeTires ? draft.next : p.compound;
  const tire = compounds[index],
    wet = r.wetness;
  const life =
    (draft.changeTires ? 1 : 1 - p.wear) /
    (wearRate(index, wet > 0.35) * r.route.length);
  const Icon =
    wet > 0.05
      ? CloudRain
      : c.weather === 3
        ? Moon
        : c.weather === 0
          ? Sun
          : Cloud;
  const stats = [
    ["Tire life", 1 - p.wear],
    ["Engine", 1 - p.motorWear],
    ["Bodywork", 1 - p.damage],
    ["Fuel", p.fuel / 100],
  ] as const;
  const lapsLeft = r.mode < 2 ? c.laps - p.lap - 1 : 2;
  const dryOrWet =
    wet > 0.65 ? 3 : wet > 0.2 ? 4 : lapsLeft > 6 ? 2 : lapsLeft === 1 ? 0 : 1;
  const save = () => {
    if (entering) r.chooseService(draft);
    else {
      Object.assign(p, draft);
      r.planned = true;
    }
    resume();
  };
  return (
    <div className="strategy">
      <canvas ref={plate} />
      <div className="technical" />
      <div className="engineerHead">
        <button
          onClick={resume}
          title={
            entering ? "Drive through without service" : "Resume without saving"
          }
        >
          <ArrowLeft /> {entering ? "Skip service" : "Resume"}
        </button>
        <h1>{entering ? "Pit service" : "Pit strategy"}</h1>
        <span>{circuits[c.track]}</span>
        <b>
          Lap {p.lap + 1}
          {r.mode < 2 ? " / " + c.laps : ""}
        </b>
        <b>
          <Icon />
          {r.conditions}
        </b>
      </div>
      <div className="carLabel">
        <em>#{c.raceNumber || cars[c.car].number}</em> {cars[c.car].name}{" "}
        {cars[c.car].code}
        <span style={{ color: compounds[p.compound].color }}>
          ●　{tires[p.compound]} fitted
        </span>
      </div>
      <svg viewBox="0 0 1600 900" className="leaders">
        {[
          [165, 300, 235, 340],
          [636, 300, 495, 409],
          [165, 581, 290, 455],
          [636, 581, 454, 434],
        ].map(([x, y, a, b], i) => (
          <g key={i}>
            <path
              d={`M${x} ${y} H${a + (i % 2 ? 40 : -40)} L${a} ${b}`}
              fill="none"
              stroke="#b8c3ca"
              strokeWidth="1.6"
            />
            <circle
              cx={a}
              cy={b}
              r={6}
              fill="#fff"
              stroke="#181c20"
              strokeWidth={3}
            />
          </g>
        ))}
      </svg>
      {stats.map(([name, v], i) => (
        <div className={"reading read" + i} key={name}>
          {name}
          <strong style={{ color: v < 0.23 ? "#ff6754" : "#fff" }}>
            {Math.round(v * 100)}
            <em>{i === 3 ? " L" : "%"}</em>
          </strong>
        </div>
      ))}
      <div className="instructions">
        {entering ? (
          <>
            <b>{r.online ? "RACE LIVE" : "PIT LANE"}</b> Confirm, then stop in
            the yellow box.
          </>
        ) : (
          <>
            <b>PIT IN　↗</b> Steer right and stop in the yellow box.
          </>
        )}
      </div>
      <div className="compoundHead">
        Tire compound
        <button
          role="switch"
          aria-checked={draft.changeTires}
          onClick={() => set({ changeTires: !draft.changeTires })}
        >
          Change tires <i />
        </button>
      </div>
      <div className="sets">
        {tires.map((name, i) => (
          <button
            key={name}
            aria-pressed={draft.changeTires && index === i}
            style={{ "--ink": compounds[i].color } as React.CSSProperties}
            onClick={() => set({ changeTires: true, next: i })}
          >
            <span>{name[0]}</span>
            {name}
            {draft.changeTires && index === i && <Check />}
          </button>
        ))}
      </div>
      <div className="tireData">
        <div>
          <b style={{ color: tire.color }}>
            {draft.changeTires ? tires[index] : "Keep " + tires[index]}
          </b>
          {" · "}
          {tire.note}
        </div>
        <div className="metrics">
          <span>
            Dry grip <b>{Math.round(tire.dry * 100)}</b>
          </span>
          <span>
            Wet grip <b>{Math.round(tire.rain * 100)}</b>
          </span>
          <span>
            Grip now <b>{Math.round(tireGrip(index, wet) * 100)}</b>
          </span>
          <span>
            Life <b>{life.toFixed(1)} laps</b>
          </span>
        </div>
      </div>
      <div className="fuelSet">
        <h4>
          <Fuel />
          Fuel target{" "}
          <small>
            +{bill.liters.toFixed(1)} L　/　
            {range(p.fuel + bill.liters, c.map, r.route.length, c).toFixed(
              1,
            )}{" "}
            laps
          </small>
        </h4>
        <div>
          <button
            onClick={() =>
              set({ targetFuel: Math.max(0, draft.targetFuel - 1) })
            }
            aria-label="Less fuel"
          >
            −
          </button>
          <input
            aria-label="Fuel target"
            type="range"
            min="0"
            max="100"
            value={draft.targetFuel}
            onChange={(e) => set({ targetFuel: e.target.valueAsNumber })}
            style={{ "--level": draft.targetFuel + "%" } as React.CSSProperties}
          />
          <button
            onClick={() =>
              set({ targetFuel: Math.min(100, draft.targetFuel + 1) })
            }
            aria-label="More fuel"
          >
            +
          </button>
          <strong>{draft.targetFuel} L</strong>
        </div>
      </div>
      <div className="repairSet">
        <h4>
          <Wrench />
          Maintenance{" "}
          <small>
            {
              ["No repairs", "Crash damage", "Body, engine & nitro"][
                draft.repair
              ]
            }
          </small>
        </h4>
        <div>
          {repairs.map((label, i) => (
            <button
              key={label}
              aria-pressed={draft.repair === i}
              onClick={() => set({ repair: i })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="serviceTotal">
        <Timer />
        <div>
          Stop time<strong>{bill.duration.toFixed(1)} s</strong>
        </div>
        <div>
          Tires<strong>{bill.tires.toFixed(1)} s</strong>
        </div>
        <div>
          Fuel<strong>{bill.fuel.toFixed(1)} s</strong>
        </div>
        <div>
          Repairs<strong>{(bill.repair + bill.overhaul).toFixed(1)} s</strong>
        </div>
        <div className="recommend">
          {r.planned && !entering ? (
            <button
              onClick={() => {
                r.planned = false;
                resume();
              }}
            >
              Clear plan
            </button>
          ) : (
            <>
              Recommended
              <strong style={{ color: compounds[dryOrWet].color }}>
                {tires[dryOrWet]} tires
              </strong>
            </>
          )}
        </div>
        <button className="savePlan" onClick={save}>
          {entering
            ? "Confirm service"
            : r.planned
              ? "Update plan"
              : "Save pit plan"}
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}
