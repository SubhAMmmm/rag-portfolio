import React, { useCallback, useEffect, useRef, useState } from "react";
import { blip, splashSound } from "../lib/sound.js";
import { reduceMotion } from "../lib/ui.jsx";

/* The Kraken delivers the resume: whenever any resume PDF link is clicked (header icon, contact button, chat link,
   terminal `download`), a ship's brass porthole rises showing a night sea. Bubbles come up, then a Kraken's tentacle
   bursts out of the water and out through the porthole with a rolled scroll wrapped in its tip, which unrolls into
   the resume; the
   Kraken's eye surfaces in the porthole and winks, and a badge says it was delivered. All motion is CSS, timed by
   delays from mount; the timers here only play the sounds and close the show. The download itself starts
   immediately; click or Esc skips. */

const TOTAL_MS = 4450;

/* the tentacle: a centreline of cubic curves, drawn as a filled shape that tapers from base to tip, with suckers
   along its inner edge. Coords are the clip box's (360 x 390, waterline at the bottom): it rises from under the water,
   climbs behind the scroll, arches over its top rod (y 68 to 90) and ends with its tip curled down in front of it. */
const CURVE = [[216, 404], [256, 356], [140, 330], [170, 260], [196, 196], [150, 130], [158, 72], [160, 36], [206, 38], [192, 90]];
function bez(p0, p1, p2, p3, t) { const u = 1 - t; return [0, 1].map(k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]); }
const TENTACLE = (() => {
  const pts = [];
  for (let s = 0; s < 3; s++) for (let i = 0; i < 24; i++) pts.push(bez(CURVE[s * 3], CURVE[s * 3 + 1], CURVE[s * 3 + 2], CURVE[s * 3 + 3], i / 24));
  pts.push(CURVE[9]);
  const n = pts.length, L = [], R = [], suckers = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d, ny = dx / d, w = 18 * (1 - i / n) + 3.5;
    L.push([p[0] + nx * w, p[1] + ny * w]); R.push([p[0] - nx * w, p[1] - ny * w]);
    if (i % 5 === 2 && i < n - 10) suckers.push([p[0] - nx * w * .5, p[1] - ny * w * .5, Math.max(2.2, w * .36)]);
  });
  const f = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  return { d: `M${L.map(f).join(" L")} L${R.reverse().map(f).join(" L")} Z`, suckers };
})();
const BOLTS = [...Array(8)].map((_, i) => [150 + 139 * Math.cos(i * Math.PI / 4 + Math.PI / 8), 150 + 139 * Math.sin(i * Math.PI / 4 + Math.PI / 8)]);
const STARS = [[60, 70], [110, 40], [200, 55], [240, 95], [90, 120], [170, 105]];

export default function PrintShow() {
  const [run, setRun] = useState(0);          // 0 = hidden; increments per show so animations restart
  const [out, setOut] = useState(false);
  const timers = useRef([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const close = useCallback(() => { clear(); setOut(true); timers.current.push(setTimeout(() => { setRun(0); setOut(false); }, 380)); }, []);

  const show = useCallback(() => {
    if (reduceMotion) return;
    clear();
    setRun(r => r + 1); setOut(false);
    const at = (ms, fn) => timers.current.push(setTimeout(fn, ms));
    [150, 230, 310, 390, 470].forEach((t, i) => at(t, () => blip(300 + i * 70, .03, .06)));          // bubbles: blub, blub
    at(550, () => splashSound(1));                                                                   // the tentacle bursts out
    at(620, () => blip(90, .08, .35));
    for (let i = 0; i < 5; i++) at(1110 + i * 90, () => blip(240 + i * 35, .012, .05));              // scroll unrolling
    at(1800, () => splashSound(.45));                                                                 // the eye surfaces
    at(2350, () => { blip(1760, .03, .08); setTimeout(() => blip(2350, .03, .12), 70); });           // wink ✦
    at(2600, () => { blip(880, .04, .12); setTimeout(() => blip(1320, .04, .2), 120); });
    at(TOTAL_MS, close);
  }, [close]);

  // any click on a resume PDF download link (also the terminal's programmatic one) starts the show
  useEffect(() => {
    const onClick = e => {
      const a = e.target.closest && e.target.closest("a[download]");
      if (a && /\.pdf($|\?)/i.test(a.getAttribute("href") || "")) show();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [show]);
  useEffect(() => {
    if (!run) return;
    const esc = e => { if (e.key === "Escape") close(); };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [run, close]);
  useEffect(() => () => clear(), []);

  if (!run) return null;
  return (
    <div className={"ps-wrap" + (out ? " ps-out" : "")} key={run} onClick={close} role="status" aria-live="polite">
      <span className="ps-sr">Downloading Subham Sahu’s resume</span>
      <div className="ps-stage kr-stage" aria-hidden="true">
        {/* the porthole: a night sea seen from below deck */}
        <div className="kr-window">
          <i className="kr-moon" />
          {STARS.map(([x, y], i) => <i key={i} className="kr-star" style={{ left: x + "px", top: y + "px", "--i": i }} />)}
          <i className="kr-sea kr-sea-back" />
          <div className="kr-eye">
            <svg viewBox="0 0 120 70" width="120" height="70">
              <path d="M4 70 C4 20 40 2 60 2 C80 2 116 20 116 70 Z" fill="#7A3A9A" stroke="#2A1236" strokeWidth="4" />
              <circle cx="32" cy="34" r="5" fill="#A35FC4" /><circle cx="92" cy="40" r="4" fill="#A35FC4" />
              <ellipse cx="60" cy="36" rx="22" ry="19" fill="#FFF6E0" stroke="#2A1236" strokeWidth="3.5" />
              <ellipse cx="62" cy="38" rx="9" ry="13" fill="#E0A82E" /><ellipse cx="62" cy="38" rx="3.5" ry="10" fill="#14081C" />
              <circle cx="57" cy="31" r="3" fill="#fff" />
              <path className="kr-lid" d="M36 36 C36 10 84 10 84 36 Z" fill="#7A3A9A" stroke="#2A1236" strokeWidth="3.5" strokeLinejoin="round" />
            </svg>
          </div>
          {[0, 1, 2, 3, 4].map(i => <i key={i} className="kr-bubble" style={{ "--i": i, left: 168 + (i % 3) * 12 + "px" }} />)}
          <i className="kr-sea kr-sea-front" />
          <i className="kr-glass" />
        </div>
        <div className="kr-ring">{BOLTS.map(([x, y], i) => <i key={i} style={{ left: x + "px", top: y + "px" }} />)}</div>

        {/* the tentacle and the scroll it carries: hidden below the waterline, rising out through the porthole */}
        <div className="kr-clip">
          <div className="kr-rise">
            <div className="kr-sway">
              {/* the tentacle climbs behind the scroll; a second copy, cut to the part past the top of the arch, brings the tip
                  over the top rod and down in front of it */}
              <svg className="kr-tentacle" viewBox="0 0 360 390" width="360" height="390">
                <defs>
                  <linearGradient id="kr-skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6A2E8A" /><stop offset=".55" stopColor="#9B4FC0" /><stop offset="1" stopColor="#B873D6" /></linearGradient>
                </defs>
                <path d={TENTACLE.d} fill="url(#kr-skin)" stroke="#2A1236" strokeWidth="3.5" strokeLinejoin="round" />
                {TENTACLE.suckers.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#F4C9EA" stroke="#2A1236" strokeWidth="1.6" />)}
              </svg>
              <div className="kr-scroll">
                <div className="kr-sheet">
                  <div className="kr-head"><b>Subham Sahu</b><i>DevOps &amp; GenAI Engineer · Bhubaneswar</i></div>
                  {[["Experience", [92, 78, 85]], ["Projects", [88, 70]], ["Skills", [75, 90, 55]]].map(([h, ls]) => (
                    <div className="kr-sec" key={h}>
                      <em>{h}</em>
                      {ls.map((w, j) => <span key={j} style={{ width: w + "%" }} />)}
                    </div>
                  ))}
                </div>
                <i className="kr-rod kr-rod-top" /><i className="kr-rod kr-rod-bot" /><i className="kr-ribbon" />
              </div>
              <svg className="kr-tentacle kr-front" viewBox="0 0 360 390" width="360" height="390">
                <path d={TENTACLE.d} fill="url(#kr-skin)" stroke="#2A1236" strokeWidth="3.5" strokeLinejoin="round" />
                {TENTACLE.suckers.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#F4C9EA" stroke="#2A1236" strokeWidth="1.6" />)}
              </svg>
            </div>
          </div>
        </div>
        <i className="kr-foam" />
        <div className="kr-splash">{[-46, -30, -14, 2, 18, 34, 50].map((x, i) => <i key={i} style={{ "--x": x + "px", "--y": -40 - (i % 3) * 22 + "px" }} />)}</div>

        <div className="kr-done"><span>✓</span> Delivered by the Kraken · resume downloaded</div>
      </div>
      <p className="ps-skip">click anywhere to close</p>
    </div>
  );
}
