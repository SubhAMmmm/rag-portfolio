import { useEffect, useRef } from "react";
import { useTime } from "../lib/time.jsx";
import { solarElevation } from "../lib/sun.js";
import { bus } from "../lib/ui.jsx";

/* The page follows the hero's sun: warm sand by day → golden hour → dusk → the lantern-lit night desk, and back at
   sunrise. Background colours blend smoothly; text flips light/dark at the midpoint (with a short fade) so it stays
   readable. The theme button is a manual override until the visitor time-travels or plays a day again. */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const STOPS = {   // [darkness, colour]: a day ramp (0 → .5) and a night ramp (.5 → 1); text flips where they meet
  bg: { day: [[0, "#F3E7CF"], [.25, "#EEDDB8"], [.5, "#DDBB86"]], night: [[.5, "#4E3A29"], [.75, "#2B2017"], [1, "#1A140F"]] },
  surface: { day: [[0, "#FFF8EA"], [.5, "#F6E6C6"]], night: [[.5, "#3A2B1F"], [1, "#251C15"]] },
  line: { day: [[0, "#E0CFAE"], [.5, "#D2B07E"]], night: [[.5, "#4F3C2B"], [1, "#3B2E22"]] }
};
function at(ramp, d) {
  const stops = d < .5 ? ramp.day : ramp.night;
  let i = 0; while (i < stops.length - 2 && d > stops[i + 1][0]) i++;
  const [d0, c0] = stops[i], [d1, c1] = stops[i + 1], t = Math.min(1, Math.max(0, (d - d0) / (d1 - d0)));
  const a = hex(c0), b = hex(c1);
  return "#" + a.map((v, k) => Math.round(v + (b[k] - v) * t).toString(16).padStart(2, "0")).join("");
}

export default function DayNight() {
  const { minutes, live } = useTime();
  const manual = useRef(false), last = useRef(-1);
  useEffect(() => bus.on("theme:manual", () => {
    manual.current = true; last.current = -1;
    const st = document.documentElement.style; ["--bg", "--surface", "--line"].forEach(p => st.removeProperty(p));
  }), []);
  useEffect(() => { if (!live) manual.current = false; }, [live, minutes]);   // time travel / play a day: the sun drives again
  useEffect(() => {
    if (manual.current) return;
    const e = solarElevation(minutes);
    const x = Math.min(1, Math.max(0, (16 - e) / 26)), d = x * x * (3 - 2 * x);   // sun at +16° = full day, −10° = full night
    if (Math.abs(d - last.current) < .004) return;
    last.current = d;
    const root = document.documentElement;
    root.style.setProperty("--bg", at(STOPS.bg, d));
    root.style.setProperty("--surface", at(STOPS.surface, d));
    root.style.setProperty("--line", at(STOPS.line, d));
    const theme = d >= .5 ? "dark" : "light";
    if (root.dataset.theme !== theme) root.dataset.theme = theme;
  }, [minutes, live]);
  return null;
}
