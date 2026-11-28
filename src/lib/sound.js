/* Wheel sound is on by default. Browsers only allow audio after the visitor's first
   tap or key press, so the audio context is created lazily and unlocked then.
   Mobile notes:
   - iOS Safari only counts touchend/click (not pointerdown/touchstart) as a gesture that may start audio,
     so we listen to several events and keep listening until the context is actually running.
   - Older iOS also needs a (silent) sound played inside that gesture to fully unlock.
   - Phone speakers are quiet, so touch devices get a volume boost. */
let ctx = null, on = true;
const touch = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
const BOOST = touch ? 3 : 1;

function ensure() {
  if (!ctx) {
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
  const EVENTS = ["touchend", "click", "keydown", "pointerdown", "touchstart"];
  const unlock = () => {
    const c = ensure(); if (!c) return done();
    playSilence(c);
    if (c.state === "running") done();
    else c.resume().then(() => { if (c.state === "running") done(); }).catch(() => {});
  };
  const done = () => EVENTS.forEach(e => removeEventListener(e, unlock, true));
  EVENTS.forEach(e => addEventListener(e, unlock, { capture: true, passive: true }));
  // iOS suspends audio when the tab is backgrounded; wake it again on return
  document.addEventListener("visibilitychange", () => { if (!document.hidden && ctx && ctx.state !== "running") ctx.resume().catch(() => {}); });
}

export function setSound(v) { on = v; if (v) ensure(); return on; }
export function blip(freq, vol, len) {
  if (!on || !ctx) return;
  if (ctx.state !== "running") { ctx.resume().catch(() => {}); return; }
  const o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
  o.type = "triangle"; o.frequency.value = freq;
  g.gain.setValueAtTime(Math.min(0.6, vol * BOOST), now); g.gain.exponentialRampToValueAtTime(0.0001, now + len);
  o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + len + 0.02);
}
