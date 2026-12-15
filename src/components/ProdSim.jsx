import React, { useEffect, useRef, useState } from "react";
import { bus, useToast } from "../lib/ui.jsx";
import { createSim, BASE, HIST } from "../lib/prodsim.js";
import ShipIt from "./ShipIt.jsx";
import Detective from "./Detective.jsx";
import RagTime from "./RagTime.jsx";
import * as D from "../lib/cases.js";
import * as R from "../lib/ragtime.js";
import { glideTo } from "../lib/scroll.js";

/** The live cluster sandbox: break things freely and watch it self-heal. */
function Sandbox({ killOnMount = false, onKilled }) {
  const toast = useToast();
  const sim = useRef(null); if (!sim.current) sim.current = createSim();
  const [, force] = useState(0);
  const cvRef = useRef(null), boxRef = useRef(null);
  const s = sim.current;

  useEffect(() => {
    let timer = 0;
    const start = () => { if (!timer) timer = setInterval(() => { s.tick(toast); force(x => x + 1); }, 250); };
    const stop = () => { clearInterval(timer); timer = 0; };
    const io = new IntersectionObserver(es => (es[0].isIntersecting ? start() : stop()), { threshold: .15 });
    io.observe(boxRef.current);
    const offKill = bus.on("sim:kill", () => { s.kill(); force(x => x + 1); });
    return () => { stop(); io.disconnect(); offKill(); };
  }, [s, toast]);
  // arriving from the terminal's "break prod" while the game tab was open
  useEffect(() => { if (killOnMount) { s.kill(); force(x => x + 1); onKilled && onKilled(); } }, [killOnMount]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const cv = cvRef.current; if (!cv) return;
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const ctx = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const cs = getComputedStyle(cv), v = n => cs.getPropertyValue(n).trim();   // read from the canvas so section-scoped colours apply
    const top = 8, bot = H - 18, y = val => bot - (Math.min(val, 600) / 600) * (bot - top);
    ctx.strokeStyle = v("--line"); ctx.lineWidth = 1; ctx.beginPath(); for (const gl of [0, 200, 400, 600]) { ctx.moveTo(0, y(gl)); ctx.lineTo(W, y(gl)); } ctx.stroke();
    ctx.setLineDash([4, 4]); ctx.strokeStyle = v("--red"); ctx.globalAlpha = .6; ctx.beginPath(); ctx.moveTo(0, y(300)); ctx.lineTo(W, y(300)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.fillStyle = v("--muted"); ctx.font = "11px " + v("--mono"); ctx.fillText("SLO 300 ms", 6, y(300) - 5); ctx.fillText("last 30 s", W - 62, H - 4);
    const bw = W / HIST;
    ctx.fillStyle = v("--red"); ctx.globalAlpha = .75; s.err.forEach((e, i) => { if (e > 0) { const hh = Math.min(1, e / 10) * (bot - top) * .5; ctx.fillRect(i * bw, bot - hh, Math.max(1, bw - 1), hh); } }); ctx.globalAlpha = 1;
    ctx.strokeStyle = v("--sea"); ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.beginPath(); s.lat.forEach((val, i) => { const X = i * bw + bw / 2, Y = y(val); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke();
  });

  const cap = s.serving().length, ready = s.pods.filter(p => p.state === "run").length;
  let cls = "", txt = "All systems normal";
  if (!cap) { cls = "bad"; txt = "Down"; }
  else if (s.curErr >= 1 || s.curLat > 320) { cls = "bad"; txt = "Degraded, recovering"; }
  else if (s.canary || s.traffic > 1 || s.pods.some(p => p.state !== "run")) { cls = "warn"; txt = s.canary ? "Canary release in progress" : "Absorbing the change"; }
  const act = fn => () => { fn(); force(x => x + 1); };

  return (
    <div className="sim" ref={boxRef}>
      <div className="sim-top">
        <span className={"sim-status " + cls}><i aria-hidden="true" /><span>{txt}</span></span>
        <div className="sim-meta">
          <span>Version <b>{s.canary ? `${s.stable}, canary ${s.canary.ver} at ${s.canary.weight}%` : s.stable}</b></span>
          <span>Self-heals <b>{s.heals}</b></span>
          <span>Error budget left <b>{s.budget.toFixed(2)}%</b></span>
        </div>
      </div>
      <div className="sim-body">
        <div className="sim-chart">
          <div className="sim-nums">
            <div className="lat">p95 latency<b>{Math.round(s.curLat)} ms</b></div>
            <div className="err">Error rate<b>{s.curErr.toFixed(1)}%</b></div>
            <div>Requests per second<b>{Math.round(BASE * s.traffic * 420).toLocaleString("en-IN")}</b></div>
          </div>
          <canvas ref={cvRef} className="sim-canvas" role="img" aria-label="Latency and error rate over the last 30 seconds" />
        </div>
        <div className="sim-pods">
          <h3>Pods <span>{ready} of {s.desired} ready</span></h3>
          <div className="pods">{s.pods.map(p => <span key={p.id} className={`pod ${p.state === "run" ? "" : p.state} ${p.ver !== s.stable ? "canary" : ""}`} title={`${p.id} ${p.ver} ${p.state}`} />)}</div>
          <div className="pod-key"><span><i style={{ background: "var(--sea)" }} />Serving</span><span><i style={{ border: "2px dashed var(--sea)" }} />Starting</span><span><i style={{ background: "var(--gold)" }} />Canary</span><span><i style={{ background: "var(--red)" }} />Crashed</span></div>
        </div>
      </div>
      <div className="sim-actions">
        <button className="act danger" type="button" onClick={act(s.kill)}>Kill a pod</button>
        <button className="act danger" type="button" onClick={act(s.spike)}>Spike traffic ×5</button>
        <button className="act danger" type="button" onClick={act(s.zone)}>Zone outage</button>
        <button className="act danger" type="button" disabled={!!s.canary} onClick={act(() => s.release(true))}>Ship a buggy release</button>
        <button className="act" type="button" disabled={!!s.canary} onClick={act(() => s.release(false))}>Ship a good release</button>
      </div>
      <ol className="sim-log" aria-live="polite">{s.logs.map(l => <li key={l.id} className={l.kind}><time>{l.ts}</time><span>{l.msg}</span></li>)}</ol>
    </div>
  );
}

/** The four games, each a shipping container in the yard. */
const GAMES = [
  { id: "sandbox", icon: "🧪", label: "Break the cluster", tag: "sandbox", code: "CHX 0001",
    blurb: "Kill pods, flood it with traffic, ship a bad release. Then watch it heal itself.", short: "Break it, watch it heal" },
  { id: "game", icon: "🐳", label: "Ship It!", tag: "arcade", code: "SHP 0002",
    blurb: "Carry the containers through the delivery pipeline without letting a bug through.", short: "Dodge the bugs to prod" },
  { id: "detective", icon: "🕵️", label: "3AM Detective", tag: "puzzle", code: "DET 0003",
    blurb: "Prod broke at 3am. Read the logs, follow the clues and name what did it.", short: "Find who broke prod" },
  { id: "rag", icon: "🤖", label: "RAGtime", tag: "new", code: "RAG 0004",
    blurb: "Teach a pizza bot to stop making things up, one RAG and agent stage at a time.", short: "Build an AI that stops lying" }
];
const YARD = { id: "yard", icon: "⚓", label: "The Lab" };
const TABS = [...GAMES, YARD];

const bestScore = () => { try { return +localStorage.getItem("shipit-best") || 0; } catch { return 0; } };
const progressOf = id => {
  if (id === "sandbox") return "Live · 4 pods";
  if (id === "game") { const b = bestScore(); return b ? `Best ${b.toLocaleString()}` : "Not played yet"; }
  const [L, n] = id === "detective" ? [D, D.CASES.length] : [R, R.LEVELS.length];
  const got = L.totalStars(L.loadProgress());
  return got ? `★ ${got} / ${n * 3}` : `${n} ${id === "detective" ? "cases" : "levels"}`;
};

/** The yard: one container per game. A crane lowers them into place, one after another, whenever the yard comes into
    view from above: once the page has gone back up past it (the yard below the screen, out of sight), they are lifted
    away again, ready to be lowered the next time. */
function Yard({ open }) {
  const box = useRef(null);
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { if (e.intersectionRatio >= .25) setLanded(true); }
      else if (e.boundingClientRect.top > 0) setLanded(false);   // gone off the screen's foot: the page went back up
    }, { threshold: [0, .25] });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  return (
    <div className={"yard" + (landed ? " landed" : "")} ref={box}>
      {GAMES.map((g, i) => (
        <div key={g.id} className="crate-rig" style={{ "--i": i }}>
        <span className="rig-line" aria-hidden="true" />
        <button type="button" className={`crate ${g.id}`} onClick={() => open(g.id)}
          aria-label={`Open ${g.label}. ${g.blurb} ${progressOf(g.id)}.`}>
          <span className="crate-hook" aria-hidden="true" />
          <span className="crate-top" aria-hidden="true"><span className="crate-code">{g.code}</span><span className="crate-tag">{g.tag}</span></span>
          <span className="crate-plate" aria-hidden="true">
            <span className="crate-ico">{g.icon}</span>
            <b className="crate-name">{g.label}</b>
            <span className="crate-blurb">{g.blurb}</span>
            <span className="crate-short">{g.short}</span>
          </span>
          <span className="crate-foot" aria-hidden="true"><span className="crate-prog">{progressOf(g.id)}</span><span className="crate-go">Open <i>→</i></span></span>
          <span className="crate-bars" aria-hidden="true"><i /><i /></span>
        </button>
        </div>
      ))}
    </div>
  );
}

/** Above an open game: the way back to the yard. */
function LabBar({ tab, back }) {
  return (
    <div className={`lab-bar ${tab}`}>
      <button type="button" className="lab-back" onClick={back}><i aria-hidden="true">←</i> All games</button>
    </div>
  );
}

/** Holds the active mode. Switching closes a pair of shipping-container doors over the old mode, stamps the new
    mode's name on them, swaps the content behind the closed doors, then opens them. The height eases while they're shut. */
const DOOR = { close: 320, hold: 330, open: 440 };
function ModeStage({ tab, render }) {
  const inner = useRef(null);
  const [h, setH] = useState(null);
  const [shown, setShown] = useState(tab);        // what's actually rendered behind the doors
  const [phase, setPhase] = useState(null);       // null | "closing" | "closed" | "opening"
  useEffect(() => {
    const ro = new ResizeObserver(() => inner.current && setH(inner.current.offsetHeight));
    ro.observe(inner.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (tab === shown && !phase) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(tab); return; }
    const ts = [];
    if (phase !== "closed") setPhase("closing");
    ts.push(setTimeout(() => { setPhase("closed"); setShown(tab); }, phase === "closed" ? 0 : DOOR.close));
    ts.push(setTimeout(() => setPhase("opening"), DOOR.close + DOOR.hold));
    ts.push(setTimeout(() => setPhase(null), DOOR.close + DOOR.hold + DOOR.open));
    return () => ts.forEach(clearTimeout);
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = TABS.find(x => x.id === tab);
  return (
    <div className={"mode-stage" + (phase ? " moving" : "")} style={h != null ? { height: h } : undefined}>
      <div ref={inner}><div key={shown} className="mode-panel">{render(shown)}</div></div>
      {phase && (
        <div className={`doors ${phase} ${tab}`} aria-hidden="true">
          <div className="door l"><i /></div>
          <div className="door r"><i /></div>
          <div className="door-stamp"><span>{t.icon}</span><b>{t.label}</b></div>
        </div>
      )}
    </div>
  );
}

export default function ProdSim() {
  const [tab, setTab] = useState("yard");
  const [pendingKill, setPendingKill] = useState(false);
  const tabRef = useRef(tab); tabRef.current = tab;
  const stage = useRef(null);
  useEffect(() => bus.on("sim:kill", () => { if (tabRef.current !== "sandbox") { setTab("sandbox"); setPendingKill(true); } }), []);
  // opening a game, or going back to the yard from far down a long one: bring the lab's top into view first
  const open = id => {
    setTab(id);
    const el = stage.current; if (el && el.getBoundingClientRect().top < 0) glideTo(el.closest("section"));
  };
  return (
    <section className="section" id="prod" data-component="ProdSim">
      <div className="wrap">
        <div className="section-head">
          <h2>Chaos Engineering Lab</h2>
          <p>Four games about running software in production. Pick a container to open it.</p>
        </div>
        <div ref={stage}>
          <ModeStage tab={tab} render={t => t === "yard" ? <Yard open={open} /> : (
            <>
              <LabBar tab={t} back={() => open("yard")} />
              {t === "rag" ? <RagTime /> : t === "detective" ? <Detective /> : t === "game" ? <ShipIt /> : <Sandbox killOnMount={t === tab && pendingKill} onKilled={() => setPendingKill(false)} />}
            </>
          )} />
        </div>
      </div>
    </section>
  );
}
