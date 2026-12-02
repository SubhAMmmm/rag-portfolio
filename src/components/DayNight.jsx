import { useEffect, useRef } from "react";
import { useTime } from "../lib/time.jsx";
import { solarElevation } from "../lib/sun.js";
import { bus } from "../lib/ui.jsx";

/* The page follows the hero's sun: warm sand by day → golden hour → dusk → the lantern-lit night desk, and back at
   sunrise. Background colours blend smoothly; text flips light/dark at the midpoint (with a short fade) so it stays
   readable. The theme button is a manual override until the visitor time-travels or plays a day again. */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const STOPS = {   // [darkness, colour]: a day ramp (0 → .5) and a night ramp (.5 → 1); text flips where they meet
  bg: { day: [[0, "#F3E7CF"], [.25, "#EEDDB8"], [.5, "#DDBB86"]], night: [[.5, "#1F1812"], [1, "#1A140F"]] },
  surface: { day: [[0, "#FFF8EA"], [.5, "#F6E6C6"]], night: [[.5, "#291F17"], [1, "#251C15"]] },
  line: { day: [[0, "#E0CFAE"], [.5, "#D2B07E"]], night: [[.5, "#3E3024"], [1, "#3B2E22"]] }
};
function at(ramp, d) {
  const stops = d < .5 ? ramp.day : ramp.night;
  let i = 0; while (i < stops.length - 2 && d > stops[i + 1][0]) i++;
  const [d0, c0] = stops[i], [d1, c1] = stops[i + 1], t = Math.min(1, Math.max(0, (d - d0) / (d1 - d0)));
  const a = hex(c0), b = hex(c1);
  return a.map((v, k) => v + (b[k] - v) * t);
}
const css = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
const VARS = ["bg", "surface", "line"];

export default function DayNight() {
  const { minutes, live } = useTime();
  const manual = useRef(false), last = useRef(-1), cur = useRef(null), raf = useRef(0), tw = useRef(null);
  useEffect(() => bus.on("theme:manual", () => {
    manual.current = true; last.current = -1; cur.current = null; tw.current = null; cancelAnimationFrame(raf.current);
    const st = document.documentElement.style; ["--bg", "--surface", "--line"].forEach(p => st.removeProperty(p));
  }), []);
  useEffect(() => { if (!live) manual.current = false; }, [live, minutes]);   // time travel / play a day: the sun drives again
  useEffect(() => {
    if (manual.current) return;
    const e = solarElevation(minutes);
    const x = Math.min(1, Math.max(0, (16 - e) / 26)), d = x * x * (3 - 2 * x);   // sun at +16° = full day, −10° = full night
    if (Math.abs(d - last.current) < .004) return;
    last.current = d;
    const root = document.documentElement, theme = d >= .5 ? "dark" : "light";
    const to = VARS.map(v => at(STOPS[v], d));
    const apply = (cols, th) => { VARS.forEach((v, k) => root.style.setProperty("--" + v, css(cols[k]))); if (root.dataset.theme !== th) root.dataset.theme = th; };
    if (tw.current) { tw.current.to = to; tw.current.theme = theme; return; }   // mid-fade: just move the finish line
    const from = cur.current;
    if (!from || root.dataset.theme === theme) { cur.current = to; apply(to, theme); return; }
    // day ↔ night: fade every themed colour together over ~1.2s, text flipping halfway, never parking on a muddy in-between
    const t0 = performance.now(), dur = 1200, was = root.dataset.theme;
    tw.current = { to, theme };
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), q = p * p * (3 - 2 * p), T = tw.current;
      const mix = from.map((c, k) => c.map((v, i) => v + (T.to[k][i] - v) * q));
      cur.current = mix; apply(mix, p < .5 ? was : T.theme);
      if (p < 1) raf.current = requestAnimationFrame(step); else tw.current = null;
    };
    raf.current = requestAnimationFrame(step);
  }, [minutes, live]);
  return null;
}
