/* The simulated cluster behind "Try to break my production": pods with liveness/readiness probes,
   an HPA, and Argo-style canary analysis. Pure logic (no React), so it can also be tested headless. */
export const MAX = 12, MIN = 4, BASE = 2, HIST = 120;
const rid = () => Math.random().toString(36).slice(2, 7);
const bump = v => { const p = v.slice(1).split(".").map(Number); return `v${p[0]}.${p[1] + 1}.0`; };

export function createSim() {
  const s = { heals: 0, t: 0, pods: [], desired: 4, traffic: 1, trafficUntil: 0, stable: "v1.4.0", canary: null, budget: 100, blip: 0, lat: [], err: [], curLat: 90, curErr: 0, logs: [] };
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
      if (p.state === "dead" && s.t - p.dt >= 3) { p.gone = true; log(`ReplicaSet saw ${p.id} fail its liveness probe, scheduling a replacement`); s.heals++; }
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
      if (util > .75 && s.desired < MAX) { const n = Math.min(MAX, Math.ceil(s.desired * util / .6)); if (n > s.desired) { log(`HPA: CPU at ${Math.round(util * 100)}% (target 60%), scaling ${s.desired} → ${n} replicas`, "warn"); s.desired = n; s.heals++; } }
      else if (util < .35 && s.desired > MIN) { const n = Math.max(MIN, Math.ceil(s.desired * util / .6)); if (n < s.desired) { log(`HPA: load is down, scaling ${s.desired} → ${n} replicas`); s.desired = n; } }
    }
    if (s.canary && s.canary.liveAt && s.t - (s.canary.checkAt || s.canary.liveAt) >= 10) {
      s.canary.checkAt = s.t;
      if (err > 1) { log(`analysis failed: error rate ${err.toFixed(1)}% is over the 1% limit, rolling back to ${s.stable}`, "bad"); s.canary = null; s.heals++; toast && toast("Bad release caught by the canary and rolled back"); }
      else if (s.canary.weight >= 100) { log(`promoted ${s.canary.ver} to stable with zero downtime`, "ok"); s.stable = s.canary.ver; s.canary = null; }
      else { const steps = [10, 25, 50, 100]; s.canary.weight = steps[steps.indexOf(s.canary.weight) + 1]; log(`analysis passed (errors ${err.toFixed(2)}%), canary ${s.canary.ver} now at ${s.canary.weight}%`, "ok"); }
    }
    reconcile();
  };
  s.kill = () => { const live = s.pods.filter(p => p.state === "run"); if (!live.length) return; const p = live[Math.floor(Math.random() * live.length)]; p.state = "dead"; p.dt = s.t; s.blip = 3; log(`you killed pod ${p.id}`, "bad"); };
  s.zone = () => { const live = s.pods.filter(p => p.state === "run"); const n = Math.ceil(live.length / 2); live.sort(() => Math.random() - .5).slice(0, n).forEach(p => { p.state = "dead"; p.dt = s.t; }); s.blip = 6; log(`zone outage: ${n} pods lost with their node`, "bad"); };
  s.spike = () => { s.traffic = 5; s.trafficUntil = s.t + 56; log("traffic spike, requests ×5", "bad"); };
  s.release = bad => { if (s.canary) return; s.canary = { ver: bump(s.stable), bad, weight: 10 }; log(`Argo Rollouts: canary ${s.canary.ver} starting at 10% of traffic`, "warn"); reconcile(); };
  s.serving = serving;
  log(`cluster healthy, 4 replicas of ${s.stable} serving`, "ok");
  return s;
}
