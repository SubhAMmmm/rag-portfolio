import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { STAGES } from "../lib/data.js";
import { istTime, sunTimes, fmtH, solarElevation } from "../lib/sun.js";
import { useTime } from "../lib/time.jsx";
import { blip } from "../lib/sound.js";
import { bus, reduceMotion, useToast } from "../lib/ui.jsx";
import { PirateBack, PirateFront, ShipSea, pirateTurn, LITE } from "./Pirate.jsx";
import { glideTo } from "../lib/scroll.js";
import { introOn } from "./Intro.jsx";

const pt = (deg, r) => { const a = deg * Math.PI / 180; return [+(r * Math.sin(a)).toFixed(2), +(-r * Math.cos(a)).toFixed(2)]; };
const BOLTS = Array.from({ length: 16 }, (_, i) => pt(i * 22.5 + 11.25, 136));
// Kubernetes-style plate: rounded octagon whose corners sit between the helm's handles
const PLATE = Array.from({ length: 8 }, (_, i) => pt(i * 45 + 22.5, 236).join(",")).join(" ");
// a turned ship's-wheel handle, drawn pointing up from the rim (half-widths mirrored)
const HANDLE_R = [[6, 206], [6, 218], [11, 222], [11, 228], [5.5, 233], [7.5, 249], [10, 254], [5, 259]];
const HANDLE = [...HANDLE_R.map(([w, r]) => `${w},${-r}`), ...HANDLE_R.slice().reverse().map(([w, r]) => `${-w},${-r}`)].join(" ");
// one icon per DevOps stage, drawn on the handle knobs (24x24 stroke icons)
const ICONS = [
  "M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9",          // plan: branch
  "M8 6l-6 6 6 6M16 6l6 6-6 6",                                                                           // code
  "M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",                                                        // build: container
  "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5",                                      // test: shield check
  "M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2M9 15l-3-3c1-4 4-8 11-9 0 0 .5 6-9 12zM14.5 9.5h.01",                 // release: rocket
  "M12 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM12 8v13M5 13a7 7 0 0 0 14 0M8 11h8",                        // deploy: anchor
  "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1", // operate: gear
  "M3 12h4l3-8 4 16 3-8h4"                                                                                // monitor: pulse
];
const arc = (r, a1, a2) => { const [x1, y1] = pt(a1, r), [x2, y2] = pt(a2, r); return `M${x1},${y1} A${r},${r} 0 0 1 ${x2},${y2}`; };
// pipeline progress ring inside the hub: one segment per stage
const SEGMENTS = Array.from({ length: 8 }, (_, i) => arc(111, i * 45 - 19, i * 45 + 19));
// sea swell under the helm: a sine path twice the view width, slid sideways forever
const WAVE = (() => { let d = "M-620,0"; for (let x = -620; x < 620; x += 60) d += ` q15,-9 30,0 t30,0`; return d; })();
const ORBIT_PODS = [0, 120, 240].map(a => pt(a, 301));

export default function Wheel() {
  const toast = useToast();
  const svgRef = useRef(null), rotorRef = useRef(null), nodes = useRef(null);
  const rot = useRef(0), activeRef = useRef(-1), notch = useRef(0), anim = useRef(0), auto = useRef(0), pausedUntil = useRef(0), inView = useRef(true);
  const [active, setActive] = useState(0);
  const [hubHover, setHubHover] = useState(false);
  const [hubDrag, setHubDrag] = useState(false);
  const { minutes, travel } = useTime();
  const minutesRef = useRef(minutes); minutesRef.current = minutes;
  const sun = useMemo(() => sunTimes(), []);

  const apply = useCallback(r => {
    rot.current = r; pirateTurn(r);
    const rotor = rotorRef.current;
    if (rotor) {
      rotor.setAttribute("transform", `rotate(${r.toFixed(3)})`);
      if (!nodes.current) nodes.current = { lbl: [...rotor.querySelectorAll(".lbl")], knum: [...rotor.querySelectorAll(".knum")] };
      // labels run along the rim and flip on the lower half; knob icons always stay upright
      for (const el of nodes.current.lbl) {
        const e = ((+el.dataset.a + r) % 360 + 360) % 360, flip = e > 95 && e < 265;
        if (el._flip !== flip) { el._flip = flip; el.setAttribute("transform", flip ? "rotate(180)" : ""); }
      }
      for (const el of nodes.current.knum) el.setAttribute("transform", `rotate(${(-(+el.dataset.a) - r).toFixed(2)} 0 -274)`);
    }
    const n = Math.round(r / 15); if (n !== notch.current) { notch.current = n; blip(2200 + Math.random() * 300, .025, .03); }
    const i = ((Math.round(-r / 45) % 8) + 8) % 8;
    if (i !== activeRef.current) { if (activeRef.current >= 0) blip(900 + i * 90, .09, .12); activeRef.current = i; setActive(i); }
  }, []);
  const animateTo = useCallback((target, dur = 650) => {
    cancelAnimationFrame(anim.current);
    if (reduceMotion) { apply(target); return; }
    const from = rot.current, t0 = performance.now();
    const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); apply(from + (target - from) * e); if (p < 1) anim.current = requestAnimationFrame(step); };
    anim.current = requestAnimationFrame(step);
  }, [apply]);
  const goTo = useCallback(i => { const t = -i * 45, d = ((t - rot.current) % 360 + 540) % 360 - 180; animateTo(rot.current + d); }, [animateTo]);
  // Interacting pauses the auto-turn; it resumes by itself after a quiet spell
  // (on phones a finger scrolling past the wheel counts as a touch, so it must not stop for good).
  const stopAuto = (ms = 9000) => { pausedUntil.current = Date.now() + ms; };

  // opening turn, auto-advance, clock
  useEffect(() => {
    // the opening turn; behind the welcome intro it waits until the welcome screen has lifted away
    const turn = () => { if (reduceMotion) apply(0); else { apply(225); requestAnimationFrame(() => animateTo(0, 1900)); } };
    let offIntro = () => {};
    if (introOn) { apply(225); pausedUntil.current = Date.now() + 7000; offIntro = bus.on("intro:open", () => { pausedUntil.current = Date.now() + 2600; turn(); }); } else turn();
    if (!reduceMotion) auto.current = setInterval(() => { if (inView.current && !document.hidden && !drag.current.on && Date.now() > pausedUntil.current) goTo(activeRef.current + 1); }, 3500);
    // phones/tablets: hold the auto-turn while the page is scrolling, so the wheel and pirate don't repaint mid-scroll
    const onScroll = () => { pausedUntil.current = Math.max(pausedUntil.current, Date.now() + 1200); };
    if (LITE) addEventListener("scroll", onScroll, { passive: true });
    const io = new IntersectionObserver(es => { inView.current = es[0].isIntersecting; }, { threshold: .15 });
    io.observe(svgRef.current);
    return () => { offIntro(); clearInterval(auto.current); io.disconnect(); cancelAnimationFrame(anim.current); removeEventListener("scroll", onScroll); };
  }, [apply, animateTo, goTo]);

  // loop + spin requested from elsewhere
  useEffect(() => {
    let timer;
    const loop = () => {
      stopAuto(15000); clearTimeout(timer);
      glideTo(svgRef.current, { block: "center" });
      let n = 0; const start = activeRef.current;
      const step = () => { n++; goTo(start + n); if (n < 8) timer = setTimeout(step, reduceMotion ? 900 : 1100); else toast("Loop complete. Back to where it started."); };
      timer = setTimeout(step, 500);
    };
    const offA = bus.on("wheel:loop", loop);
    const offB = bus.on("wheel:spin", () => { stopAuto(4000); animateTo(rot.current - 720, 2200); });
    return () => { offA(); offB(); clearTimeout(timer); };
  }, [goTo, animateTo, toast]);

  // touch: a finger that lands on the rim steers the wheel (the page must not scroll under it);
  // one that lands on the hub or the corners can still scroll the page
  useEffect(() => {
    const svg = svgRef.current; let grab = false;
    const ts = e => {
      const t = e.touches[0], r = svg.getBoundingClientRect();
      const d = Math.hypot(t.clientX - (r.left + r.width / 2), t.clientY - (r.top + r.height / 2)) / (r.width / 2);
      grab = d > .42 && d < .97;
      // Lenis scrolls the page under a finger itself (syncTouch), so the touch must be kept from it too, not only
      // from the browser: it reads this mark on every touch event that passes through the wheel (on an HTML element:
      // Lenis skips SVG ones, so it goes on the wheel's box)
      const box = svg.parentElement;
      if (grab) box.setAttribute("data-lenis-prevent-touch", ""); else box.removeAttribute("data-lenis-prevent-touch");
    };
    const tm = e => { if (grab && e.cancelable) e.preventDefault(); };
    svg.addEventListener("touchstart", ts, { passive: true });
    svg.addEventListener("touchmove", tm, { passive: false });
    return () => { svg.removeEventListener("touchstart", ts); svg.removeEventListener("touchmove", tm); };
  }, []);

  // drag
  const drag = useRef({ on: false });
  const center = e => { const r = svgRef.current.getBoundingClientRect(); return { dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2), w: r.width }; };
  const angle = e => { const c = center(e); return Math.atan2(c.dy, c.dx) * 180 / Math.PI; };
  const hubDist = e => { const c = center(e); return Math.hypot(c.dx, c.dy) / c.w; };
  const onDown = e => {
    stopAuto(); cancelAnimationFrame(anim.current);
    const spoke = e.target.closest && e.target.closest("[data-i]");
    drag.current = { on: true, last: angle(e), t: performance.now(), vel: 0, moved: 0, spoke: spoke ? +spoke.dataset.i : null, hub: hubDist(e) < .2 };
    if (drag.current.hub) setHubDrag(true);
    svgRef.current.setPointerCapture(e.pointerId);
  };
  const onMove = e => {
    setHubHover(hubDist(e) < .2);
    const d = drag.current; if (!d.on) return;
    if (d.hub) {
      const c = center(e), cw = (Math.atan2(c.dx, -c.dy) * 180 / Math.PI + 360) % 360;
      d.moved += Math.abs(angle(e) - d.last) % 360; d.last = angle(e);
      if (d.moved > 3) {
        const m = cw * 2;                       // 360° = 12 hours
        const cands = [m, m + 720];             // keep the same half of the day, moving smoothly past 12
        const cur = minutesRef.current;
        const dist = x => Math.min(Math.abs(x - cur), 1440 - Math.abs(x - cur));
        travel(dist(cands[0]) <= dist(cands[1]) ? cands[0] : cands[1]);
      }
      return;
    }
    const a = angle(e); let inc = a - d.last; if (inc > 180) inc -= 360; if (inc < -180) inc += 360;
    const t = performance.now(), dt = Math.max(1, t - d.t);
    d.vel = d.vel * .6 + (inc / dt) * .4; d.moved += Math.abs(inc); d.last = a; d.t = t;
    apply(rot.current + inc);
  };
  const onUp = () => {
    const d = drag.current; if (!d.on) return; d.on = false; setHubDrag(false);
    if (d.moved < 3 && d.hub) { toast(`The hand follows the sun: it’s ${istTime()} IST here. Sunrise ${fmtH(sun.rise)}, sunset ${fmtH(sun.set)} today. Drag it to move the sky.`); return; }
    if (d.moved < 3 && d.spoke != null) { goTo(d.spoke); return; }
    animateTo(Math.round((rot.current + d.vel * 220) / 45) * 45, 700);
  };
  const onKey = e => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); stopAuto(); goTo(activeRef.current + 1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); stopAuto(); goTo(activeRef.current - 1); }
  };

  const s = STAGES[active];
  const hourDeg = (minutes % 720) / 2;          // 12-hour hand (the sun/moon hand)
  const minDeg = (minutes % 60) * 6;             // minute hand
  const day = solarElevation(minutes) > 0;

  return (
    <div className="wheel-box" data-component="Wheel">
      <div className="helm-scene">
      <div className="helm-rock">
      <PirateBack />
      <div className={"wheel-stage" + (hubHover ? " hub-hover" : "") + (hubDrag ? " hub-drag" : "")}>
        <svg id="wheel" ref={svgRef} viewBox="-310 -310 620 620" tabIndex={0} role="group" aria-roledescription="rotating wheel"
          aria-label="The DevOps loop. Use the left and right arrow keys, or drag, to turn the wheel."
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={() => setHubHover(false)} onKeyDown={onKey}>
          <defs>
            <radialGradient id="hw-plate" cx="38%" cy="30%" r="80%">
              <stop offset="0" className="st-plate-hi" /><stop offset=".55" className="st-plate" /><stop offset="1" className="st-plate-lo" />
            </radialGradient>
            <linearGradient id="hw-helm" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" className="st-helm-hi" /><stop offset="1" className="st-helm-lo" />
            </linearGradient>
            <linearGradient id="hw-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FBE3A0" /><stop offset=".5" stopColor="#D99B22" /><stop offset="1" stopColor="#9A6508" />
            </linearGradient>
            <clipPath id="hw-clip"><circle r="306" /></clipPath>
            <filter id="hw-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16" /></filter>
          </defs>
          {/* static layers: soft shadow + slow "pod" orbit (cheap: never re-rasterised by the spin) */}
          <ellipse cx="0" cy="22" rx="236" ry="226" className="helm-shadow" filter="url(#hw-soft)" />
          <g className="sea" clipPath="url(#hw-clip)">
            <path d={WAVE} transform="translate(0,246)" className="wave w1" />
            <path d={WAVE} transform="translate(0,264)" className="wave w2" />
            <path d={WAVE} transform="translate(0,282)" className="wave w3" />
          </g>
          <g className="orbit">
            <circle r="301" className="orbit-ring" />
            {ORBIT_PODS.map(([x, y], i) => <rect key={i} x={x - 4} y={y - 4} width="8" height="8" rx="2" className="orbit-pod" transform={`rotate(45 ${x} ${y})`} />)}
          </g>
          <g ref={rotorRef}>
            <polygon points={PLATE} className="k8s-plate" />
            <circle r="224" className="plate-dots" />
            {STAGES.map((st, i) => (
              <g key={st.name} transform={`rotate(${i * 45})`} className={"spoke" + (i === active ? " is-active" : "")} data-i={i}>
                <polygon points="-7,-136 7,-136 5,-196 -5,-196" className="spoke-body" />
                <polygon points={HANDLE} className="handle" />
                <g className="knob-g">
                  <circle cx="0" cy="-274" r="17" className="knob" />
                  <path d="M-11,-282 a13,13 0 0 1 16,-6" className="knob-shine" />
                  <g className="knum" data-a={i * 45}>
                    <g transform="translate(-9.6,-283.6) scale(.8)"><path d={ICONS[i]} className="knob-ico" /></g>
                  </g>
                </g>
              </g>
            ))}
            <circle r="196" className="helm-rim" />
            <circle r="196" className="helm-rope" />
            <circle r="184" className="helm-rim-line" /><circle r="208" className="helm-rim-line" />
            {STAGES.map((_, i) => { const [x, y] = pt(i * 45, 196); return <circle key={i} cx={x} cy={y} r="4.5" className="rivet" />; })}
            {STAGES.map((st, i) => { const w = st.name.length * 8.4 + 42; return (
              <g key={st.name} transform={`rotate(${i * 45}) translate(0,-161)`} className={"spoke" + (i === active ? " is-active" : "")} data-i={i}>
                <g className="lbl" data-a={i * 45}>
                  <rect x={-w / 2} y="-13" width={w} height="26" rx="13" className="lbl-pill" />
                  <circle cx={-w / 2 + 13} cy="0" r="8.5" className="lbl-badge" />
                  <text x={-w / 2 + 13} y="0.5" className="lbl-num">{i + 1}</text>
                  <text x="9" y="0" className="spoke-label">{st.name}</text>
                </g>
              </g>); })}
            <circle r="133" className="hub-collar" />
            {BOLTS.map((b, i) => <circle key={i} cx={b[0]} cy={b[1]} r="2.6" className="bolt" />)}
          </g>
          <path d={`M${pt(-19, 215).join(",")} A215,215 0 0 1 ${pt(19, 215).join(",")}`} className="active-arc" />
          <g>
            <circle r="128" className="hub" /><circle r="128" className="hub-ring" />
            <circle r="111" className="pseg-track" />
            {SEGMENTS.map((d, i) => <path key={i} d={d} className={"pseg" + (i < active ? " done" : i === active ? " now" : "")} />)}
            <circle r="96" className="hub-inner" />
            {/* Docker whale sits under the clock hands; taps pass through to the hand */}
            <g transform="translate(-2,-40) scale(1.3)" aria-hidden="true" className="docker-pos">
              <g className="docker">
                <g className="docker-boxes">
                  {[[-21, -9], [-12.5, -9], [-4, -9], [4.5, -9], [13, -9], [-12.5, -17.5], [-4, -17.5], [4.5, -17.5], [4.5, -26]].map(([x, y], i) =>
                    <rect key={i} x={x} y={y} width="7" height="7" rx="1" style={{ animationDelay: `${i * 0.32}s` }} />)}
                </g>
                <path d="M-30,0 H22 C24,-3 27,-6 31,-5 C33,-4.5 34,-3 33,-1 C31,0.5 28,0.5 26,0.3 C22,12 10,19 -6,19 C-20,19 -28,11 -30,0 Z" className="docker-whale" />
                <circle cx="-19" cy="6" r="1.7" className="docker-eye" />
              </g>
            </g>
            <g transform={`rotate(${minDeg})`} className="min-hand-g">
              <path d="M-2.6,16 L-1.3,-80 L0,-92 L1.3,-80 L2.6,16 Z" className="min-hand" />
              <circle cx="0" cy="16" r="4.2" className="min-hand-tail" />
            </g>
            <g transform={`rotate(${hourDeg})`}>
              <polygon points="-5,0 0,-72 5,0" className="gnomon" />
              <circle cx="0" cy="-72" r="7" className={"sun-dot" + (day ? "" : " moon")} />
            </g>
            <circle r="7" className="axle" />
            <polygon points="-13,-308 13,-308 0,-290" className="pointer" />
          </g>
        </svg>
        <span className="portrait-tip">Drag the sundial’s hand to move the sky through the day</span>
      </div>
      <PirateFront />
      </div>
      <ShipSea />
      </div>
      <div className="wheel-controls steer-nav">
        <SteerArrow dir="prev" onClick={() => { stopAuto(); goTo(activeRef.current - 1); }} />
        <span className="steer-hub" aria-hidden="true"><i /></span>
        <SteerArrow dir="next" onClick={() => { stopAuto(); goTo(activeRef.current + 1); }} />
      </div>
      <p className="wheel-touch-hint" aria-hidden="true">Spin the wheel · tilt your screen to rock the ship</p>
      <p className="sr-only" aria-live="polite">Stage {active + 1} of 8, {s.name}: {s.title}</p>
    </div>
  );
}

/** Curved "steer the helm" arrow: an arc that follows the wheel's curve, ending in an arrowhead. */
function SteerArrow({ dir, onClick }) {
  const left = dir === "prev", id = `steer-${dir}`;
  // arc from the bottom inner end out and up toward the wheel's side
  const d = left ? "M58 34 A46 46 0 0 1 14 12" : "M14 34 A46 46 0 0 0 58 12";
  return (
    <button type="button" className={"steer " + dir} onClick={onClick} aria-label={left ? "Previous stage" : "Next stage"}>
      <svg viewBox="0 0 72 46" aria-hidden="true">
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={left ? 58 : 14} y1="34" x2={left ? 14 : 58} y2="12">
            <stop offset="0" className="steer-s0" /><stop offset="1" className="steer-s1" />
          </linearGradient>
          <marker id={id + "-h"} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 L3 5 Z" className="steer-head" />
          </marker>
        </defs>
        <path d={d} className="steer-track" />
        <path d={d} className="steer-flow" />
        <path d={d} className="steer-arc" stroke={`url(#${id})`} markerEnd={`url(#${id}-h)`} />
      </svg>
    </button>
  );
}
