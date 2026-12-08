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

/* brass medallions hung on the rope, each stamped with a bit of pirate gear for its command */
const ICONS = [
  // sun over the sea: Play 24 hours of sky
  <><circle cx="11" cy="10" r="2.6" /><path d="M11 4.6v1.3M6.4 6.4l.9.9M15.6 6.4l-.9.9M5 10h1.3M15.7 10H17" /><path d="M5.5 14c1.2-.9 2.4-.9 3.7 0s2.4.9 3.6 0 2.4-.9 3.7 0" /></>,
  // ship's wheel: Run the whole DevOps loop
  <><circle cx="11" cy="11" r="3.6" /><circle cx="11" cy="11" r=".9" className="fill" /><path d="M11 4.6v12.8M4.6 11h12.8M6.5 6.5l9 9M15.5 6.5l-9 9" /></>,
  // spyglass: X-ray mode
  <><path d="M5.2 14.6l8.6-6.2 1.6 2.2-8.6 6.2z" /><path d="M13.8 8.4l2.4-1.7 1.6 2.2-2.4 1.7" /><path d="M7.4 13.4l.9 1.2" /></>,
  // skull and crossbones: Release the chaos monkey
  <><path d="M7.8 11.2c-1-.7-1.5-1.8-1.5-3 0-2.3 2.1-3.9 4.7-3.9s4.7 1.6 4.7 3.9c0 1.2-.5 2.3-1.5 3v1.3H7.8z" /><circle cx="9.4" cy="8.4" r=".9" className="fill" /><circle cx="12.6" cy="8.4" r=".9" className="fill" /><path d="M6 13.8l10 3.2M16 13.8L6 17" /></>,
  // message in a bottle: Ship me a message
  <><path d="M9.6 4.5h2.8M10 4.5v2.4c-1.7.6-2.6 1.9-2.6 3.6v5.3c0 .7.5 1.2 1.2 1.2h4.8c.7 0 1.2-.5 1.2-1.2v-5.3c0-1.7-.9-3-2.6-3.6V4.5" /><path d="M9.4 11.6h3.2v3h-3.2z" className="note" /></>
];
function Flag({ k }) {
  return <svg className="pal-flag" viewBox="-4 -1 26 24" aria-hidden="true"><circle className="pf-ring" cx="-2" cy="1" r="1.6" />
    <g className="pf-cloth"><path className="pf-cord" d="M-.6 1.8L4.5 5" /><circle className="pf-coin" cx="11" cy="11" r="9.4" /><g className="pf-ic">{ICONS[k % ICONS.length]}</g></g></svg>;
}
