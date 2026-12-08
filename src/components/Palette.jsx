import React, { useEffect, useMemo, useRef, useState } from "react";
import { bus, scrollToId, reduceMotion } from "../lib/ui.jsx";
import { blip } from "../lib/sound.js";
import { useTime } from "../lib/time.jsx";

export default function Palette() {
  const clock = useTime();
  const [open, setOpen] = useState(false); const [q, setQ] = useState(""); const [sel, setSel] = useState(0);
  const inRef = useRef(null), ret = useRef(null);
  const focusLater = (id, ms = 450) => setTimeout(() => document.getElementById(id)?.focus({ preventScroll: true }), ms);
  const COMMANDS = useMemo(() => [
    { t: "Play 24 hours of sky", h: "Time-lapse over Bhubaneswar", f: () => { scrollToId("top"); setTimeout(clock.playDay, 400); } },
    { t: "Run the whole DevOps loop", h: "Turns the wheel", f: () => bus.emit("wheel:loop") },
    { t: "X-ray mode", h: "See the React components", f: () => bus.emit("xray") },
    { t: "Release the chaos monkey", h: "Break the page, watch it heal", f: () => bus.emit("chaos") },
    { t: "Ship me a message", h: "Contact", f: () => { scrollToId("contact"); focusLater("shipText", 550); } }
  ], [clock.playDay]);
  // hoist: on open a rope drops down the list and each command is run up it like a signal flag
  // (rope creaks as each one lands), then the ship's bell rings twice
  const [hoist, setHoist] = useState(false);
  useEffect(() => {
    if (!open || reduceMotion) { setHoist(false); return; }
    setHoist(true);
    const ts = COMMANDS.map((_, i) => setTimeout(() => { blip(330 + i * 45, .018, .09); setTimeout(() => blip(250 + i * 45, .012, .07), 45); }, 380 + i * 110));
    const bell = 380 + COMMANDS.length * 110 + 220;
    ts.push(setTimeout(() => { blip(988, .035, .9); setTimeout(() => blip(1480, .012, .7), 8); }, bell));
    ts.push(setTimeout(() => { blip(988, .03, 1.1); setTimeout(() => blip(1480, .01, .8), 8); }, bell + 260));
    ts.push(setTimeout(() => setHoist(false), bell + 400));
    return () => ts.forEach(clearTimeout);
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
      <div className={"palette" + (hoist ? " hoist" : "")} role="dialog" aria-modal="true" aria-label="Command menu">
        <input ref={inRef} value={q} onChange={e => { setQ(e.target.value); setSel(0); setHoist(false); }} placeholder="Type a command or search" aria-label="Search commands"
          onKeyDown={e => {
            if (e.key === "Escape") close();
            else if (e.key === "ArrowDown") { e.preventDefault(); setSel(s => (s + 1) % Math.max(1, shown.length)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setSel(s => (s - 1 + shown.length) % Math.max(1, shown.length)); }
            else if (e.key === "Enter") { e.preventDefault(); run(sel); }
          }} />
        <ul role="listbox">
          {shown.length ? shown.map((c, i) => (
            <li key={c.t} role="option" aria-selected={i === sel} aria-label={c.t + ", " + c.h} style={{ "--i": i }} onMouseEnter={() => setSel(i)} onClick={() => run(i)}>
              <Flag k={COMMANDS.indexOf(c)} /><span aria-hidden="true">{c.t}</span><small aria-hidden="true">{c.h}</small>
            </li>
          ))
            : <li className="none">No command matches “{q}”.</li>}
        </ul>
      </div>
    </div>
  );
}

/* small maritime signal flags, one per command, tied to the rope by a brass ring */
const FLAGS = [
  <><rect width="9" height="12" fill="#F2C230" /><rect x="9" width="9" height="12" fill="#1F4FA8" /></>,
  <><rect width="18" height="12" fill="#C2412D" /><path d="M0 4.5h18v3H0zM7.5 0h3v12h-3z" fill="#FFF8EA" /></>,
  <><rect width="18" height="12" fill="#1F4FA8" /><path d="M0 0h6v4H0zM12 0h6v4h-6zM6 4h6v4H6zM0 8h6v4H0zM12 8h6v4h-6z" fill="#FFF8EA" /></>,
  <><path d="M0 0h18L0 12z" fill="#F2C230" /><path d="M18 0v12H0z" fill="#C2412D" /></>,
  <><rect width="18" height="12" fill="#1F4FA8" /><rect x="6" y="4" width="6" height="4" fill="#FFF8EA" /></>
];
function Flag({ k }) {
  return <svg className="pal-flag" viewBox="-4 -1 23 14" aria-hidden="true"><circle className="pf-ring" cx="-2" cy="1" r="1.6" /><g className="pf-cloth">{FLAGS[k % FLAGS.length]}</g></svg>;
}
