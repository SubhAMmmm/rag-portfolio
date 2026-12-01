import React, { useEffect, useMemo, useRef, useState } from "react";
import { bus, scrollToId, reduceMotion } from "../lib/ui.jsx";
import { blip } from "../lib/sound.js";
import { EMAIL } from "../lib/data.js";
import { useTime } from "../lib/time.jsx";

export default function Palette() {
  const clock = useTime();
  const [open, setOpen] = useState(false); const [q, setQ] = useState(""); const [sel, setSel] = useState(0);
  const inRef = useRef(null), ret = useRef(null);
  const focusLater = (id, ms = 450) => setTimeout(() => document.getElementById(id)?.focus({ preventScroll: true }), ms);
  const COMMANDS = useMemo(() => [
    { t: "Ask my resume anything", h: "Real RAG", f: () => { scrollToId("ask"); focusLater("askInput"); } },
    { t: "Play 24 hours of sky", h: "Time-lapse over Bhubaneswar", f: () => { scrollToId("top"); setTimeout(clock.playDay, 400); } },
    { t: "Open the terminal", h: "Press ` anytime", f: () => bus.emit("term:open") },
    { t: "Chaos Engineering Lab", h: "Break a live cluster or play Ship It!", f: () => scrollToId("prod") },
    { t: "Run the whole DevOps loop", h: "Turns the wheel", f: () => bus.emit("wheel:loop") },
    { t: "X-ray mode", h: "See the React components", f: () => bus.emit("xray") },
    { t: "Read the 30-second version", h: "For busy recruiters", f: () => bus.emit("tldr:open") },
    { t: "Release the chaos monkey", h: "Break the page, watch it heal", f: () => bus.emit("chaos") },
    { t: "Run terraform plan on my skills", h: "Toolbox as infrastructure", f: () => { scrollToId("skills"); setTimeout(() => bus.emit("skills:plan"), 400); } },
    { t: "Go to work", h: "Four platforms that shipped", f: () => scrollToId("work") },
    { t: "Ship me a message", h: "Contact", f: () => { scrollToId("contact"); focusLater("shipText", 550); } },
    { t: "Copy my email", h: EMAIL, f: () => navigator.clipboard?.writeText(EMAIL) },
    { t: "Switch colour theme", h: "Light or dark", f: () => bus.emit("theme") }
  ], [clock.playDay]);
  // typewriter: on open, every command is typed out letter by letter (staggered), with key clicks and a bell at the end
  const [tick, setTick] = useState(1e9);
  const STAGGER = 3, TOTAL = Math.max(...COMMANDS.map((c, i) => i * STAGGER + c.t.length)) + 2;
  useEffect(() => {
    if (!open || reduceMotion) { setTick(1e9); return; }
    setTick(0);
    let t = 0; const id = setInterval(() => {
      t += 1; setTick(t);
      if (t % 4 === 0) blip(2000 + Math.random() * 600, .008, .015);
      if (t >= TOTAL) { clearInterval(id); blip(2093, .035, .6); setTimeout(() => blip(2637, .02, .5), 40); }
    }, 13);
    return () => clearInterval(id);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = COMMANDS.filter(c => (c.t + " " + c.h).toLowerCase().includes(q.toLowerCase().trim()));

  useEffect(() => {
    const onKey = e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(o => { if (!o) ret.current = document.activeElement; return !o; }); } };
    addEventListener("keydown", onKey);
    const off = bus.on("palette:open", () => { ret.current = document.activeElement; setOpen(true); });
    return () => { removeEventListener("keydown", onKey); off(); };
  }, []);
  useEffect(() => { if (open) { setQ(""); setSel(0); setTimeout(() => inRef.current?.focus(), 10); } }, [open]);
  const close = () => { setOpen(false); ret.current?.focus?.({ preventScroll: true }); };
  const run = i => { const c = shown[i]; if (!c) return; close(); setTimeout(c.f, 60); };
  if (!open) return null;
  return (
    <div className="modal-back palette-back" onClick={e => e.target === e.currentTarget && close()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command menu">
        <input ref={inRef} value={q} onChange={e => { setQ(e.target.value); setSel(0); setTick(1e9); }} placeholder="Type a command or search" aria-label="Search commands"
          onKeyDown={e => {
            if (e.key === "Escape") close();
            else if (e.key === "ArrowDown") { e.preventDefault(); setSel(s => (s + 1) % Math.max(1, shown.length)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setSel(s => (s - 1 + shown.length) % Math.max(1, shown.length)); }
            else if (e.key === "Enter") { e.preventDefault(); run(sel); }
          }} />
        <ul role="listbox">
          {shown.length ? shown.map((c, i) => {
            const n = Math.max(0, tick - i * STAGGER), typing = n > 0 && n < c.t.length, done = n >= c.t.length;
            return <li key={c.t} role="option" aria-selected={i === sel} aria-label={c.t + ", " + c.h} className={done ? "typed" : "typing"} onMouseEnter={() => setSel(i)} onClick={() => run(i)}>
              <span aria-hidden="true">{done ? c.t : c.t.slice(0, n)}{typing && <i className="tw-caret" />}</span><small aria-hidden="true">{c.h}</small>
            </li>;
          })
            : <li className="none">No command matches “{q}”.</li>}
        </ul>
      </div>
    </div>
  );
}
