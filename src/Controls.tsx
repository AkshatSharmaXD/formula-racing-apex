import { useEffect, useState } from "react";
import { config, useUI } from "./store";
import {
  actions,
  all,
  assign,
  bound,
  keyName,
  plain,
  slots,
  type Action,
} from "./bindings";

// Esc always pauses. The browser or the system owns the others.
const reserved = /^$|^(Escape|F5|F11|F12|Meta.*|OS.*|ContextMenu)$/;
const block = (e: Event) => {
  e.preventDefault();
  e.stopImmediatePropagation();
};
export function Controls() {
  const { c } = useUI();
  const [waiting, wait] = useState<[Action, number]>();
  const [note, tell] = useState("");
  useEffect(() => {
    if (!waiting) return;
    const [action, slot] = waiting;
    const take = (code: string) => {
      const { keys, from } = assign(action, slot, code);
      config({ keys });
      tell(
        from.length ? `${keyName(code)} removed from ${from.join(", ")}` : "",
      );
      wait(undefined);
    };
    const onKey = (e: KeyboardEvent) => {
      block(e);
      if (e.repeat) return;
      if (e.code === "Escape") wait(undefined);
      else if (e.code === "Delete" || e.code === "Backspace") take("");
      else if (reserved.test(e.code)) tell("That key cannot be used");
      else take(plain(e.code));
    };
    const onMouse = (e: MouseEvent) => {
      block(e);
      // The rest of this click must not press a button, open a menu or go back.
      const rest = ["mouseup", "click", "auxclick", "contextmenu"];
      // Registered first, because block stops the listeners after it.
      addEventListener(
        "mouseup",
        () =>
          setTimeout(
            () => rest.forEach((t) => removeEventListener(t, block, true)),
            60,
          ),
        { capture: true, once: true },
      );
      rest.forEach((t) => addEventListener(t, block, true));
      take("Mouse" + e.button);
    };
    const onWheel = (e: WheelEvent) => {
      block(e);
      if (e.deltaY) take(e.deltaY < 0 ? "WheelUp" : "WheelDown");
    };
    const stop = () => wait(undefined);
    addEventListener("keydown", onKey, true);
    addEventListener("mousedown", onMouse, true);
    addEventListener("wheel", onWheel, { capture: true, passive: false });
    addEventListener("blur", stop);
    return () => {
      removeEventListener("keydown", onKey, true);
      removeEventListener("mousedown", onMouse, true);
      removeEventListener("wheel", onWheel, true);
      removeEventListener("blur", stop);
    };
  }, [waiting]);
  return (
    <>
      <h3>Controls</h3>
      <p role="status" className="bindNote">
        {waiting
          ? `${actions[waiting[0]].name}: press a key, a mouse button or turn the wheel. Esc cancels, Delete clears.`
          : note || "Click a box to set a key, a mouse button or the wheel."}
      </p>
      <div className="bindings">
        {all.map((a) => (
          <div key={a} role="group" aria-label={actions[a].name}>
            <span>{actions[a].name}</span>
            {Array.from({ length: slots }, (_, i) => {
              const code = bound(a)[i],
                active = waiting?.[0] === a && waiting[1] === i;
              return (
                <button
                  key={i}
                  aria-pressed={active}
                  aria-label={`${actions[a].name}, input ${i + 1}: ${code ? keyName(code) : "empty"}`}
                  onClick={() => {
                    tell("");
                    wait([a, i]);
                  }}
                >
                  {active ? "…" : code ? keyName(code) : "+"}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <button
        className="deskAction"
        disabled={!Object.keys(c.keys ?? {}).length}
        onClick={() => {
          config({ keys: {} });
          tell("Default controls restored");
        }}
      >
        Reset to defaults
      </button>
    </>
  );
}
