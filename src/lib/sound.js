/* Wheel sound is on by default. Browsers only allow audio after the visitor's first
   click or key press, so the audio context is created lazily and resumed then. */
let ctx = null, on = true;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { on = false; return null; } }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}
if (typeof window !== "undefined") {
  const unlock = () => { ensure(); removeEventListener("pointerdown", unlock); removeEventListener("keydown", unlock); };
  addEventListener("pointerdown", unlock); addEventListener("keydown", unlock);
}
export function setSound(v) { on = v; if (v) ensure(); return on; }
export function blip(freq, vol, len) {
  if (!on || !ctx || ctx.state !== "running") return;
  const o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
  o.type = "triangle"; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + len);
  o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + len + 0.02);
}
