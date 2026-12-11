/* Wheel sound is on by default. Browsers only allow audio after the visitor's first
   tap or key press, so the audio context is created lazily and unlocked then.
   Mobile notes:
   - iOS Safari only counts touchend/click (not pointerdown/touchstart) as a gesture that may start audio,
     so we listen to several events and keep listening until the context is actually running.
   - Older iOS also needs a (silent) sound played inside that gesture to fully unlock.
   - Phone speakers are quiet, so touch devices get a volume boost. */
let ctx = null, on = (() => { try { return localStorage.getItem("sound") !== "off"; } catch { return true; } })();
const touch = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
const BOOST = touch ? 3 : 1;

// Safari only lets audio start inside a real activation (click, key press, touchend). A context created or resumed
// in pointerdown stays stuck silent there, so only those events may create it (create = true).
function ensure(create) {
  if (!ctx) {
    if (!create) return null;
    const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
    if (!AC) { on = false; return null; }
    try { ctx = new AC(); } catch { on = false; return null; }
  }
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  return ctx;
}

function playSilence(c) {
  try {
    const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource();
    s.buffer = b; s.connect(c.destination); s.start(0);
  } catch { /* ignore */ }
}

if (typeof window !== "undefined") {
  const EVENTS = ["touchend", "click", "keydown"];
  // (a touch that scrolled the page is no tap, and grants no activation: starting the audio engine then only stalls the
  // end of the scroll, so wait for a real tap)
  let x0 = 0, y0 = 0;
  addEventListener("touchstart", e => { const t = e.touches[0]; if (t) { x0 = t.clientX; y0 = t.clientY; } }, { capture: true, passive: true });
  const unlock = e => {
    if (e.type === "touchend") { const t = e.changedTouches[0]; if (t && Math.hypot(t.clientX - x0, t.clientY - y0) > 10) return; }
    const c = ensure(true); if (!c) return done();
    playSilence(c);
    if (c.state === "running") done();
    else c.resume().then(() => { if (c.state === "running") done(); }).catch(() => {});
  };
  const done = () => EVENTS.forEach(e => removeEventListener(e, unlock, true));
  EVENTS.forEach(e => addEventListener(e, unlock, { capture: true, passive: true }));
  // iOS suspends audio when the tab is backgrounded; wake it again on return
  document.addEventListener("visibilitychange", () => { if (!document.hidden && ctx && ctx.state !== "running") ctx.resume().catch(() => {}); });
}

export const soundOn = () => on;
/** Sound on/off for the whole site (game and wheel), remembered for next time. */
export function setSound(v) { on = v; try { localStorage.setItem("sound", v ? "on" : "off"); } catch { /* private mode */ } if (v) ensure(true); return on; }
export function blip(freq, vol, len) {
  if (!on || !ctx) return;
  if (ctx.state !== "running") { ctx.resume().catch(() => {}); return; }
  const o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
  o.type = "triangle"; o.frequency.value = freq;
  g.gain.setValueAtTime(Math.min(0.6, vol * BOOST), now); g.gain.exponentialRampToValueAtTime(0.0001, now + len);
  o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + len + 0.02);
}

/* ---- Ship It! water splash sounds (synthesised, no audio files). ---- */
const bufs = {};
// 4 s noise buffers: white (spray, hiss), pink (wave body, Paul Kellet's filter) and brown (deep rumble)
function buf(c, kind) {
  if (bufs[kind]) return bufs[kind];
  const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === "white") d[i] = w;
    else if (kind === "brown") { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; }
  }
  return (bufs[kind] = b);
}
function noiseSrc(c, kind, t, dur, loop) {
  const s0 = c.createBufferSource(); s0.buffer = buf(c, kind); s0.loop = !!loop;
  s0.start(t, Math.random() * 3); if (dur) s0.stop(t + dur);
  return s0;
}
/* A real splash is mostly bubbles: each air bubble pulled under rings at a pitch that RISES quickly as it
   shrinks (a short "plip"). Dozens of them over half a second, on top of a whoosh of water and a low body
   "whump", is what makes it read as water rather than noise. */
function bubble(c, out, t, f, dur, vol) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (1.6 + Math.random() * .9), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
}
/** Water splash. `p` ~0.5 when the whale leaves the water, ~1 for a landing (bigger = heavier). */
export function splashSound(p = 1) {
  if (!on || !ctx || ctx.state !== "running") return;
  const c = ctx, t = c.currentTime, v = Math.min(1, BOOST * .6) * p, land = p > .7;
  const out = c.createGain(); out.gain.value = .35; out.connect(c.destination);   // kept soft: it plays on every jump
  if (land) {                                                              // the body hitting the water
    const w = noiseSrc(c, "brown", t, .35), wl = c.createBiquadFilter(), wg = c.createGain();
    wl.type = "lowpass"; wl.frequency.value = 260;
    wg.gain.setValueAtTime(0.0001, t); wg.gain.exponentialRampToValueAtTime(.9 * v, t + .02); wg.gain.exponentialRampToValueAtTime(0.0001, t + .2);
    w.connect(wl).connect(wg).connect(out);
  }
  // the water itself: a bright whoosh that darkens as it falls back, with an uneven, sloshing level
  const L = .22 + .12 * p, sl = noiseSrc(c, "pink", t, L + .1), lp = c.createBiquadFilter(), sg = c.createGain(), grain = c.createGain();
  lp.type = "lowpass"; lp.Q.value = .8; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(700, t + L);
  sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime((land ? .45 : .3) * v, t + .02); sg.gain.exponentialRampToValueAtTime(.1 * v, t + .12); sg.gain.exponentialRampToValueAtTime(0.0001, t + L);
  const curve = new Float32Array(32).map(() => .35 + Math.random() * .65);
  grain.gain.setValueCurveAtTime(curve, t, L);
  sl.connect(lp).connect(sg).connect(grain).connect(out);
  // the big "plunk" bubble right at entry, then a cluster of small bubbles, most of them early
  bubble(c, out, t + .01, (land ? 300 : 520) + Math.random() * 120, land ? .11 : .07, .55 * v);
  for (let i = 0, n = Math.round(2 + 5 * p); i < n; i++) {
    const at = t + .03 + Math.pow(Math.random(), 1.5) * (.15 + .12 * p);
    bubble(c, out, at, 380 + Math.random() * 700, .03 + Math.random() * .04, (.05 + Math.random() * .1) * v);
  }
  setTimeout(() => out.disconnect(), 1600);
}
