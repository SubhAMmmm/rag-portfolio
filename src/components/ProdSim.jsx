import React, { useEffect, useRef, useState } from "react";
import { bus, useToast } from "../lib/ui.jsx";

const MAX = 12, MIN = 4, BASE = 2, HIST = 120;
const rid = () => Math.random().toString(36).slice(2, 7);
const bump = v => { const p = v.slice(1).split(".").map(Number); return `v${p[0]}.${p[1] + 1}.0`; };

function createSim() {
  const s = { t: 0, pods: [], desired: 4, traffic: 1, trafficUntil: 0, stable: "v1.4.0", canary: null, budget: 100, blip: 0, lat: [], err: [], curLat: 90, curErr: 0, logs: [] };
  const newPod = (ver, state = "pending") => ({ id: "web-" + rid(), ver, state, born: s.t, dt: 0 });
  for (let i = 0; i < 4; i++) s.pods.push(newPod(s.stable, "run"));
  for (let i = 0; i < HIST; i++) { s.lat.push(88 + Math.random() * 6); s.err.push(0); }
  const log = (msg, kind = "") => { s.logs.unshift({ id: Math.random(), ts: new Date().toLocaleTimeString("en-GB", { hour12: false }), msg, kind }); s.logs.length = Math.min(s.logs.length, 8); };
  const serving = () => s.pods.filter(p => p.state === "run" || p.state === "term");
  const reconcile = () => {
    const w = s.canary ? s.canary.weight : 0, cT = s.canary ? Math.max(1, Math.round(s.desired * w / 100)) : 0, sT = Math.max(0, s.desired - cT);
    s.pods.forEach(p => { if (p.state !== "term" && p.state !== "dead" && p.ver !== s.stable && !(s.canary && p.ver === s.canary.ver)) { p.state = "term"; p.dt = s.t; } });
    const groups = [[s.stable, sT]]; if (s.canary) groups.push([s.canary.ver, cT]);
    groups.forEach(([v, n]) => {
      const act = s.pods.filter(p => p.ver === v && p.state !== "term");
      if (act.length < n) for (let i = act.length; i < n; i++) s.pods.push(newPod(v));
      else if (act.length > n) act.filter(p => p.state !== "dead").sort(a => (a.state === "pending" ? -1 : 1)).slice(0, act.length - n).forEach(p => { p.state = "term"; p.dt = s.t; });
    });
  };
  s.tick = toast => {
    s.t++;
    if (s.traffic > 1 && s.t > s.trafficUntil) { s.traffic = Math.max(1, s.traffic - .12); if (s.traffic === 1) log("traffic back to normal", "ok"); }
    const ready = [];
    s.pods.forEach(p => {
      if (p.state === "pending" && s.t - p.born >= 6) { p.state = "run"; ready.push(p); if (s.canary && p.ver === s.canary.ver && !s.canary.liveAt) s.canary.liveAt = s.t; }
      if (p.state === "dead" && s.t - p.dt >= 3) { p.gone = true; log(`ReplicaSet saw ${p.id} fail its liveness probe, scheduling a replacement`); }
      if (p.state === "term" && s.t - p.dt >= 4) p.gone = true;
    });
    s.pods = s.pods.filter(p => !p.gone);
    if (ready.length === 1) log(`readiness probe passed, ${ready[0].id} (${ready[0].ver}) is serving`, "ok");
    else if (ready.length > 1) log(`readiness probes passed, ${ready.length} new pods are serving`, "ok");
    const cap = serving().length, util = BASE * s.traffic / Math.max(cap, .25);
    let lat = cap ? 85 * (1 + Math.max(0, util - .65) * 4.5) : 1800; lat += Math.random() * 8 - 4;
    let err = 0;
    if (util > 1.15) err += Math.min(35, (util - 1.15) * 22);
    if (s.canary && s.canary.bad && s.canary.liveAt) err += s.canary.weight * .42;
    if (s.blip > 0) { err += 1.6; s.blip--; }
    err = Math.max(0, err + (err > 0 ? Math.random() * .4 - .2 : 0));
    s.curLat = lat; s.curErr = err; s.lat.push(lat); s.err.push(err); if (s.lat.length > HIST) { s.lat.shift(); s.err.shift(); }
    s.budget = Math.max(0, s.budget - err * .0035);
    if (s.t % 8 === 0) {
      if (util > .75 && s.desired < MAX) { const n = Math.min(MAX, Math.ceil(s.desired * util / .6)); if (n > s.desired) { log(`HPA: CPU at ${Math.round(util * 100)}% (target 60%), scaling ${s.desired} → ${n} replicas`, "warn"); s.desired = n; } }
      else if (util < .35 && s.desired > MIN) { const n = Math.max(MIN, Math.ceil(s.desired * util / .6)); if (n < s.desired) { log(`HPA: load is down, scaling ${s.desired} → ${n} replicas`); s.desired = n; } }
    }
    if (s.canary && s.canary.liveAt && s.t - (s.canary.checkAt || s.canary.liveAt) >= 10) {
      s.canary.checkAt = s.t;
      if (err > 1) { log(`analysis failed: error rate ${err.toFixed(1)}% is over the 1% limit, rolling back to ${s.stable}`, "bad"); s.canary = null; toast("Bad release caught by the canary and rolled back"); }
      else if (s.canary.weight >= 100) { log(`promoted ${s.canary.ver} to stable with zero downtime`, "ok"); s.stable = s.canary.ver; s.canary = null; }
      else { const steps = [10, 25, 50, 100]; s.canary.weight = steps[steps.indexOf(s.canary.weight) + 1]; log(`analysis passed (errors ${err.toFixed(2)}%), canary ${s.canary.ver} now at ${s.canary.weight}%`, "ok"); }
    }
    reconcile();
  };
  s.kill = () => { const live = s.pods.filter(p => p.state === "run"); if (!live.length) return; const p = live[Math.floor(Math.random() * live.length)]; p.state = "dead"; p.dt = s.t; s.blip = 3; log(`you killed pod ${p.id}`, "bad"); };
  s.spike = () => { s.traffic = 5; s.trafficUntil = s.t + 56; log("traffic spike, requests ×5", "bad"); };
  s.release = bad => { if (s.canary) return; s.canary = { ver: bump(s.stable), bad, weight: 10 }; log(`Argo Rollouts: canary ${s.canary.ver} starting at 10% of traffic`, "warn"); reconcile(); };
  s.serving = serving;
  log(`cluster healthy, 4 replicas of ${s.stable} serving`, "ok");
  return s;
}

export default function ProdSim() {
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

  useEffect(() => {
    const cv = cvRef.current; if (!cv) return;
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const ctx = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    const top = 8, bot = H - 18, y = val => bot - (Math.min(val, 600) / 600) * (bot - top);
    ctx.strokeStyle = v("--line"); ctx.lineWidth = 1; ctx.beginPath(); for (const g of [0, 200, 400, 600]) { ctx.moveTo(0, y(g)); ctx.lineTo(W, y(g)); } ctx.stroke();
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
    <section className="section" id="prod" data-component="ProdSim">
      <div className="wrap">
        <div className="section-head">
          <h2>Try to break my production</h2>
          <p>A simulated cluster, wired the way I wire real ones: health checks that replace dead pods, an autoscaler that adds capacity under load, and canary releases that roll back on their own when errors climb. Throw something at it and watch it recover.</p>
        </div>
        <div className="sim" ref={boxRef}>
          <div className="sim-top">
            <span className={"sim-status " + cls}><i aria-hidden="true" /><span>{txt}</span></span>
            <div className="sim-meta">
              <span>Version <b>{s.canary ? `${s.stable}, canary ${s.canary.ver} at ${s.canary.weight}%` : s.stable}</b></span>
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
            <button className="act danger" type="button" disabled={!!s.canary} onClick={act(() => s.release(true))}>Ship a buggy release</button>
            <button className="act" type="button" disabled={!!s.canary} onClick={act(() => s.release(false))}>Ship a good release</button>
          </div>
          <ol className="sim-log" aria-live="polite">{s.logs.map(l => <li key={l.id} className={l.kind}><time>{l.ts}</time><span>{l.msg}</span></li>)}</ol>
        </div>
      </div>
    </section>
  );
}
