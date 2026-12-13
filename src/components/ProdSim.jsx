import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { bus, useToast } from "../lib/ui.jsx";
import { createSim, BASE, HIST } from "../lib/prodsim.js";
import ShipIt from "./ShipIt.jsx";
import Detective from "./Detective.jsx";
import RagTime from "./RagTime.jsx";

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

const TABS = [
  { id: "sandbox", icon: "🧪", label: "Break the cluster", short: "Break it" },
  { id: "game", icon: "🐳", label: "Ship It!", tag: "game" },
  { id: "detective", icon: "🕵️", label: "3AM Detective", short: "Detective", tag: "game" },
  { id: "rag", icon: "🤖", label: "RAGtime", short: "RAG", tag: "new" }
];

/** Segmented control with a coloured pill that springs to the active tab. */
function ModeTabs({ tab, setTab }) {
  const box = useRef(null);
  const [ind, setInd] = useState(null);
  useLayoutEffect(() => {
    const place = () => {
      const b = box.current && box.current.querySelector(`[data-tab="${tab}"]`);
      if (b) setInd({ x: b.offsetLeft, w: b.offsetWidth });
    };
    place();
    const ro = new ResizeObserver(place); ro.observe(box.current);
    return () => ro.disconnect();
  }, [tab]);
  return (
    <div className="mode-tabs" role="tablist" aria-label="Choose a mode" ref={box}>
      <span className={`mode-ind ${tab}`} aria-hidden="true" style={ind ? { transform: `translateX(${ind.x}px)`, width: ind.w } : { opacity: 0 }} />
      {TABS.map(t => (
        <button key={t.id} data-tab={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>
          <span className="tab-ico" aria-hidden="true">{t.icon}</span>{t.short ? <><span className="tab-long">{t.label}</span><span className="tab-short">{t.short}</span></> : t.label}{t.tag && <span className="tab-tag">{t.tag}</span>}
        </button>
      ))}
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
  const [tab, setTab] = useState("sandbox");
  const [pendingKill, setPendingKill] = useState(false);
  const tabRef = useRef(tab); tabRef.current = tab;
  useEffect(() => bus.on("sim:kill", () => { if (tabRef.current !== "sandbox") { setTab("sandbox"); setPendingKill(true); } }), []);
  return (
    <section className="section" id="prod" data-component="ProdSim">
      <div className="wrap">
        <div className="section-head">
          <h2>Chaos Engineering Lab</h2>
          <p>Break things on purpose, the way chaos engineers do. This is a simulated cluster wired the way I wire real ones: health checks that replace dead pods, an autoscaler that adds capacity under load, and canary releases that roll back on their own when errors climb. Throw anything at it and watch it heal, carry containers through my delivery pipeline in <b>Ship It!</b>, crack the case of who broke prod at 3am in <b>3AM Detective</b>, or build an AI helper that stops making things up, one RAG and agent stage at a time, in <b>RAGtime</b>.</p>
        </div>
        <ModeTabs tab={tab} setTab={setTab} />
        <div>
          <ModeStage tab={tab} render={t => t === "rag" ? <RagTime /> : t === "detective" ? <Detective /> : t === "game" ? <ShipIt /> : <Sandbox killOnMount={t === tab && pendingKill} onKilled={() => setPendingKill(false)} />} />
        </div>
      </div>
    </section>
  );
}
