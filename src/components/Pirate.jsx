import React, { useEffect, useRef } from "react";
import { reduceMotion } from "../lib/ui.jsx";
import { lenis } from "../lib/scroll.js";

/* The helmsman on his ship: an original cartoon pirate steering the DevOps wheel from the deck of a pirate ship seen
   side-on (raised stern with lit windows, bow and bowsprit, cannons, anchor, black sail, crow's nest, Jolly Roger),
   riding waves that are the same water as the hero's sea. Two layers share the wheel's coordinates (origin = wheel
   centre, the wheel spans -310..310):
   <PirateBack/> is drawn under the wheel (sail, rigging, cargo on deck, the pirate), <PirateFront/> over it (the
   hull, whose rail passes in front of the wheel so the helm stands on the deck, the waves, his arms and hands).
   pirateTurn(deg) is called by the wheel on every frame it turns: his hands ride the rim with it, he leans into the
   turn, and when the wheel settles he lets go and takes a fresh grip near the top. */

export const VB = "-310 -660 620 970"; // the wheel's square sits at the bottom of this box

const INK = "#1B1A22", COAT = "#1F5068", GOLD = "#E0A82E", GOLD_D = "#9A6A10";
const SKIN = "#F4CDA5", SKIN_D = "#8A5A36", BEARD = "#C9692E", BEARD_D = "#7A3A16";
const WOOD = "#8B5523", WOOD_D = "#5A3414", WOOD_L = "#B07438";

const rad = d => d * Math.PI / 180;
const onRim = (deg, r) => [r * Math.sin(rad(deg)), -r * Math.cos(rad(deg))];
const rotAbout = ([x, y], deg, [cx, cy]) => { const a = rad(deg), dx = x - cx, dy = y - cy; return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)]; };

/* ---------- turning: shared state between the wheel and the two layers ---------- */
const GRIP = 34, RIM = 200, PIVOT = [0, -300], SHOULDER = 124;
const st = { leaners: new Set(), r: null, h: 0, vel: 0, lean: 0, last: 0, raf: 0, front: null, back: null, scene: null, roll: 0, rollV: 0, push: 0, tilt: 0 };
export function pirateTurn(r) {
  if (st.r != null) {
    let d = r - st.r; if (Math.abs(d) > 90) d = 0;     // ignore jumps (first frame, resets)
    st.h = Math.max(-40, Math.min(40, st.h + d));       // hands ride the rim, as far as his arms reach
    st.vel = st.vel * .5 + d * .5; st.last = performance.now();
  }
  st.r = r; kick();
}
// phones and tablets: skip the purely decorative SVG animations (each one repaints a whole SVG every frame)
export const LITE = typeof matchMedia !== "undefined" && matchMedia("(hover: none), (max-width: 900px)").matches;
const kick = () => { if (!st.raf && !reduceMotion) st.raf = requestAnimationFrame(frame); };
function frame(t) {
  st.raf = 0;
  if (t - st.last > 140) st.h *= .84;                   // wheel at rest: slide the grip back to the top
  st.vel *= .86;
  st.lean += (Math.max(-7, Math.min(7, st.vel * 2.2)) - st.lean) * .18;
  // the boat heels away from the way he steers (the right arrow rolls it left, the left arrow right), then eases back
  // upright on a loose spring, a bit unsteady
  st.push = st.push * .965 + Math.max(-3, Math.min(3, st.vel * .9)) * .035;   // slow build-up
  st.rollV += (st.push * 2.5 + st.tilt - st.roll) * .007 - st.rollV * .11;              // soft, slow, barely-overshooting spring
  st.roll += st.rollV;
  if (st.scene) st.scene.style.rotate = Math.abs(st.roll) < .005 ? "" : `${st.roll.toFixed(3)}deg`;
  draw();
  if (Math.abs(st.h) > .15 || Math.abs(st.lean) > .05 || Math.abs(st.vel) > .02 || Math.abs(st.roll) > .005 || Math.abs(st.rollV) > .002 || Math.abs(st.push) > .005 || Math.abs(st.tilt - st.roll) > .01) kick();
}
let drawn = "";
function draw() {
  const lean = st.lean;
  const key = lean.toFixed(2) + "|" + st.h.toFixed(1);
  if (key === drawn) return;                            // nothing he does has changed: don't repaint his SVGs
  drawn = key;
  const lt = `rotate(${lean.toFixed(2)} ${PIVOT[0]} ${PIVOT[1]})`;
  if (st.back) st.back.setAttribute("transform", lt);
  st.leaners.forEach(g => g.setAttribute("transform", lt));   // his head and the parrot's, on their own layers
  const f = st.front; if (!f) return;
  [-1, 1].forEach((s, k) => {
    const a = s * GRIP + st.h;
    const [hx, hy] = onRim(a, RIM);
    const ox = Math.sin(rad(a)), oy = -Math.cos(rad(a));
    const [sx, sy] = rotAbout([s * SHOULDER, -322], lean, PIVOT);
    const [ex, ey] = [hx + 34 * ox, hy + 34 * oy]; // cuff end, pointing out of the rim
    const d = `M${sx.toFixed(1)},${sy.toFixed(1)} C${(sx + s * 18).toFixed(1)},${(sy + 44).toFixed(1)} ${(ex + s * 10 + 24 * ox).toFixed(1)},${(ey - 30).toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`;
    f.arms[k].forEach(p => p.setAttribute("d", d));
    f.hands[k].setAttribute("transform", `translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${a.toFixed(1)}) scale(${s} 1)`);
  });
}

/* ---------- the boat + pirate (under the wheel) ---------- */
// mast stands just left of him, the sail billows behind him, the crow's nest and flag ride above his hat
const MX = -28;
const FLAG = [
  `M${MX + 4},-700 C${MX + 26},-708 ${MX + 46},-692 ${MX + 74},-700 L${MX + 74},-660 C${MX + 46},-652 ${MX + 26},-668 ${MX + 4},-660 Z`,
  `M${MX + 4},-700 C${MX + 28},-692 ${MX + 50},-710 ${MX + 74},-696 L${MX + 74},-656 C${MX + 50},-670 ${MX + 28},-652 ${MX + 4},-660 Z`,
  `M${MX + 4},-700 C${MX + 30},-704 ${MX + 44},-696 ${MX + 74},-704 L${MX + 74},-664 C${MX + 44},-656 ${MX + 30},-664 ${MX + 4},-660 Z`
];
// black sail filling with wind (bellies out to the right), scalloped canvas edge along the yard
const SAIL = "M-236,-574 C-90,-560 120,-560 262,-580 C300,-470 300,-330 254,-196 C110,-176 -100,-178 -228,-196 C-258,-330 -258,-460 -236,-574 Z";
const SCALLOP = Array.from({ length: 10 }, (_, i) => { const x = -230 + i * 49; return `M${x},-570 q24.5,22 49,0`; }).join(" ");

function Skull({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g stroke="#F4EFE2" strokeWidth="9" strokeLinecap="round"><line x1="-34" y1="-26" x2="34" y2="30" /><line x1="34" y1="-26" x2="-34" y2="30" /></g>
      <g stroke={INK} strokeWidth="2.5" fill="#F4EFE2">
        <circle cx="-36" cy="-28" r="6" /><circle cx="36" cy="-28" r="6" /><circle cx="-36" cy="32" r="6" /><circle cx="36" cy="32" r="6" />
        <circle r="24" cy="-4" /><rect x="-13" y="12" width="26" height="15" rx="4" />
      </g>
      <circle cx="-9" cy="-4" r="7" fill={INK} /><circle cx="9" cy="-4" r="7" fill={INK} />
      <path d="M-3,8 L0,3 L3,8 Z" fill={INK} />
    </g>
  );
}

/** a group that leans with him when he steers (his own layers' copy of the back SVG's lean) */
function useLeaner() {
  const ref = useRef(null);
  useEffect(() => { const g = ref.current; if (!g) return; st.leaners.add(g); drawn = ""; draw(); return () => { st.leaners.delete(g); }; }, []);
  return ref;
}

// phones: squeeze the hull, barrels and rigging toward the centre line so the whole ship fits on screen
const SQUEEZE = "(max-width: 640px)";
function useSqueeze(ref) {
  useEffect(() => {
    const svg = ref.current?.ownerSVGElement || ref.current; if (!svg) return;
    const mq = matchMedia(SQUEEZE);
    const set = () => svg.querySelectorAll(".squeeze").forEach(g => mq.matches ? g.setAttribute("transform", "matrix(.78 0 0 1 0 0)") : g.removeAttribute("transform"));
    set(); mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, [ref]);
}

export function PirateBack() {
  const body = useRef(null), eye = useRef(null), pupil = useRef(null), tilt = useRef(null);
  const peye = useRef(null), ppupil = useRef(null), ptilt = useRef(null);   // the parrot looks too
  useSqueeze(body);
  useEffect(() => { st.back = body.current; st.scene = body.current?.ownerSVGElement?.parentElement || null; drawn = ""; draw(); return () => { st.back = null; st.scene = null; }; }, []);
  // his good eye follows the cursor (or a finger) anywhere on the page, and his head tilts a little toward it
  useEffect(() => {
    let raf = 0, px = 0, py = 0, cur = { a: 0, x: 0, y: 0 }, goal = { a: 0, x: 0, y: 0 };
    // where the eyes are (page coordinates), measured from the pointer event, when the layout is already up to date,
    // and at most twice a second: measuring inside the animation frame, after the head had just been turned, forced
    // the browser to lay the page out again on every frame of the look
    const scrollPos = () => (lenis ? lenis.scroll : window.scrollY);
    let eyeC = null, peyeC = null, measuredAt = -1e9;
    const centre = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2 + scrollPos()] : null; };
    const remeasure = () => { eyeC = centre(eye.current); peyeC = centre(peye.current); measuredAt = performance.now(); };
    const look = () => {
      raf = 0;
      const e = eye.current, p = pupil.current, h = tilt.current; if (!e || !p || !h || !eyeC) return;
      const y0 = scrollPos();
      const dx = px - eyeC[0], dy = py - (eyeC[1] - y0), d = Math.hypot(dx, dy);
      const k = Math.min(1, d / 120) * 6.5 / (d || 1);   // up to 6.5 units off-centre, easing in near the eye
      p.setAttribute("transform", `translate(${(dx * k).toFixed(2)} ${(dy * k).toFixed(2)})`);
      // head: up to ±9° of tilt toward the side the cursor is on, and a small lean toward it
      const sx = Math.max(-1, Math.min(1, dx / 500)), sy = Math.max(-1, Math.min(1, dy / 400));
      goal = { a: sx * 9, x: sx * 7, y: sy * 5 };
      const ease = reduceMotion ? 1 : .14;
      cur = { a: cur.a + (goal.a - cur.a) * ease, x: cur.x + (goal.x - cur.x) * ease, y: cur.y + (goal.y - cur.y) * ease };
      h.setAttribute("transform", `translate(${cur.x.toFixed(2)} ${cur.y.toFixed(2)}) rotate(${cur.a.toFixed(2)} 0 -330)`);
      // the parrot: its eye follows the same point and its head cocks a little further than his
      const pe = peye.current, pp = ppupil.current, pt = ptilt.current;
      if (pe && pp && pt && peyeC) {
        const qx = px - peyeC[0], qy = py - (peyeC[1] - y0), qd = Math.hypot(qx, qy);
        const qk = Math.min(1, qd / 80) * 3 / (qd || 1);   // up to 3 units inside its little eye
        pp.setAttribute("transform", `translate(${(qx * qk).toFixed(2)} ${(qy * qk).toFixed(2)})`);
        pt.setAttribute("transform", `translate(${(cur.x * .6).toFixed(2)} ${(cur.y * .6).toFixed(2)}) rotate(${(cur.a * 1.6).toFixed(2)} -122 -374)`);
      }
      if (Math.abs(goal.a - cur.a) > .05 || Math.abs(goal.x - cur.x) > .05 || Math.abs(goal.y - cur.y) > .05) raf = requestAnimationFrame(look);
    };
    let touchedAt = 0;
    const onMove = ev => { px = ev.clientX; py = ev.clientY; touchedAt = performance.now(); if (performance.now() - measuredAt > 500) remeasure(); if (!raf) raf = requestAnimationFrame(look); };
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onMove, { passive: true });

    // phones and tablets: tilting the device rolls the boat toward the low side, and he looks that way
    // any touch device (iPads with a trackpad report a "fine" pointer, so check touch points too)
    const touch = (navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches) && typeof DeviceOrientationEvent !== "undefined";
    let sx = 0, sy = 0, lx = 9, ly = 9, eyeAt = null;
    const forget = () => { eyeAt = null; };
    addEventListener("resize", forget, { passive: true });
    const onTilt = ev => {
      if (ev.gamma == null || ev.beta == null) return;
      // iOS Safari's window.orientation is reliable (0, 90, -90, 180); elsewhere use the Screen Orientation API
      const raw = typeof window.orientation === "number" ? window.orientation : (screen.orientation ? screen.orientation.angle : 0);
      const ang = ((raw % 360) + 360) % 360;
      let lr, fb;
      if (ang === 90) { lr = ev.beta; fb = 0; }
      else if (ang === 270) { lr = -ev.beta; fb = 0; }
      else if (ang === 180) { lr = -ev.gamma; fb = -ev.beta - 45; }
      else { lr = ev.gamma; fb = ev.beta - 45; }           // portrait: held at ~45° is "level"
      const tx = Math.max(-1, Math.min(1, lr / 30)), ty = Math.max(-1, Math.min(1, fb / 30));
      sx += (tx - sx) * .12; sy += (ty - sy) * .12;         // smooth out sensor jitter
      const roll = Math.abs(sx) < .03 ? 0 : Math.round(sx * 50) / 10;   // up to ±5° of roll, in 0.1° steps
      if (roll !== st.tilt) { st.tilt = roll; kick(); }
      if (Math.abs(sx - lx) < .02 && Math.abs(sy - ly) < .02) return;   // nothing visible changed
      if (performance.now() - touchedAt < 2500) return;   // a finger on the screen wins for a moment
      lx = sx; ly = sy;
      const e = eye.current; if (!e) return;
      if (!eyeAt) { const r = e.getBoundingClientRect(); if (!r.width) return; eyeAt = [r.left + r.width / 2, r.top + r.height / 2 + scrollY]; }
      px = eyeAt[0] + sx * 450; py = eyeAt[1] - scrollY + sy * 300;
      if (performance.now() - measuredAt > 500) remeasure();
      if (!raf) raf = requestAnimationFrame(look);
    };
    // iOS asks permission for motion sensors, and only from a real tap: keep offering on each tap until it's answered
    let asking = false, listening = false;
    const listen = () => { if (!listening) { listening = true; addEventListener("deviceorientation", onTilt); } };
    const stopAsking = () => { removeEventListener("touchend", ask); removeEventListener("click", ask); };
    const ask = () => {
      if (asking) return; asking = true;
      DeviceOrientationEvent.requestPermission()
        .then(res => { stopAsking(); if (res === "granted") listen(); })
        .catch(() => {})                       // not a tap iOS accepts (e.g. the end of a scroll): try again next tap
        .finally(() => { asking = false; });
    };
    if (touch) {
      if (typeof DeviceOrientationEvent.requestPermission === "function") { addEventListener("touchend", ask, { passive: true }); addEventListener("click", ask); }
      else listen();
    }
    return () => {
      removeEventListener("pointermove", onMove); removeEventListener("pointerdown", onMove); cancelAnimationFrame(raf);
      removeEventListener("deviceorientation", onTilt); stopAsking(); removeEventListener("resize", forget); st.tilt = 0;
    };
  }, []);
  // the parts that move all the time (flag, his head, the parrot's head) are drawn on their own small layers, above
  // the back SVG: their every-frame repaints then stay on those layers instead of repainting the whole ship, the wheel
  // and him (which share one GPU layer, the rocking ship) 60 times a second
  const lean1 = useLeaner(), lean2 = useLeaner();
  return (<>
    <svg className="pirate pirate-back" viewBox={VB} aria-hidden="true">
      <defs>
        <linearGradient id="pr-sail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#14131B" /><stop offset=".55" stopColor="#26252F" /><stop offset="1" stopColor="#3A3946" /></linearGradient>
        <linearGradient id="pr-deck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9C6430" /><stop offset="1" stopColor="#C58A4C" /></linearGradient>
      </defs>

      {/* stays and shrouds from the mast and yard down to the boat */}
      <g className="rig squeeze">
        <line x1={MX + 8} y1="-640" x2="560" y2="-96" />
        <line x1={MX + 8} y1="-640" x2="-470" y2="-50" />
        <line x1="-236" y1="-576" x2="-470" y2="-50" /><line x1="262" y1="-580" x2="460" y2="20" />
        <line x1="-228" y1="-196" x2="-330" y2="160" /><line x1="254" y1="-196" x2="330" y2="160" />
      </g>

      {/* barrels lashed on deck, their tops showing above the rail */}
      <g className="squeeze">{[[300, 186], [356, 192]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}>
        <path d="M-24,0 C-28,-24 -28,-48 -24,-70 L24,-70 C28,-48 28,-24 24,0 Z" fill={WOOD_L} stroke={WOOD_D} strokeWidth="3" />
        <path d="M-27,-18 H27 M-27,-52 H27" stroke="#4A4A55" strokeWidth="5" />
      </g>)}</g>

      {/* mast, sail, crow's nest, flag */}
      <g className="mast">
        <rect x={MX - 8} y="-690" width="16" height="760" rx="5" fill={WOOD} stroke={WOOD_D} strokeWidth="3" />
        <path d={SAIL} fill="url(#pr-sail)" stroke="#08080C" strokeWidth="4" strokeLinejoin="round" />
        <path d="M150,-540 C190,-430 190,-320 150,-214" stroke="#fff" strokeOpacity=".08" strokeWidth="30" fill="none" strokeLinecap="round" />
        <path d={SCALLOP} fill="none" stroke="#E9E2D0" strokeWidth="5" strokeLinecap="round" />
        <rect x="-252" y="-590" width="530" height="14" rx="7" fill={WOOD} stroke={WOOD_D} strokeWidth="3" />
        <rect x="-244" y="-204" width="510" height="12" rx="6" fill={WOOD} stroke={WOOD_D} strokeWidth="3" />
        <path d={`M${MX - 46},-646 L${MX + 46},-646 L${MX + 36},-612 L${MX - 36},-612 Z`} fill={WOOD_L} stroke={WOOD_D} strokeWidth="3" strokeLinejoin="round" />
        <path d={`M${MX - 40},-634 H${MX + 40} M${MX - 38},-622 H${MX + 38}`} stroke={WOOD_D} strokeWidth="2.5" />
        <rect x={MX - 3} y="-712" width="6" height="70" fill={WOOD_D} />
      </g>

      {/* the pirate (leans into each turn) */}
      <g ref={body}>
        <g className="pirate-body">
          <path d="M-140,-290 C-136,-342 -98,-362 -42,-364 L42,-364 C98,-362 136,-342 140,-290 L162,210 L-162,210 Z" fill={COAT} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M-42,-362 L-14,-210 M42,-362 L14,-210" stroke={GOLD} strokeWidth="9" strokeLinecap="round" />
          <rect x="-160" y="-60" width="320" height="26" fill="#2B1C10" stroke={INK} strokeWidth="3" /><rect x="-18" y="-64" width="36" height="34" rx="5" fill="none" stroke={GOLD} strokeWidth="6" />
          <ellipse cx="-118" cy="-336" rx="32" ry="13" fill={GOLD} stroke={GOLD_D} strokeWidth="3" transform="rotate(-14 -118 -336)" />
          <ellipse cx="118" cy="-336" rx="32" ry="13" fill={GOLD} stroke={GOLD_D} strokeWidth="3" transform="rotate(14 118 -336)" />
        </g>
        <g className="parrot">
          <path d="M-150,-318 L-205,-300 L-196,-286 Z M-148,-312 L-198,-276 L-186,-266 Z" fill="#F07A28" stroke="#8C3A0A" strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="-128" cy="-350" rx="24" ry="32" fill="#7DC242" stroke="#2F5A12" strokeWidth="4" transform="rotate(-12 -128 -350)" />
          <path d="M-140,-362 C-160,-352 -160,-322 -146,-312 C-136,-330 -134,-348 -140,-362 Z" fill="#4E9A26" stroke="#2F5A12" strokeWidth="3" />
          <path d="M-136,-320 l-4,8 M-124,-318 l0,9" stroke="#8C5A0A" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </svg>
    <svg className="pirate pirate-layer" viewBox={VB} aria-hidden="true">
      <path d={FLAG[0]} fill="#17161D" stroke="#08080C" strokeWidth="2.5" strokeLinejoin="round">
        {!reduceMotion && !LITE && <animate attributeName="d" dur="2.4s" repeatCount="indefinite" values={[...FLAG, FLAG[0]].join(";")} />}
      </path>
      <Skull x={MX + 40} y={-680} s={.38} />
    </svg>
    <svg className="pirate pirate-layer" viewBox={VB} aria-hidden="true">
      <g ref={lean1}>
          <g ref={tilt}><g className="pirate-head">
            <path d="M-64,-388 C-74,-350 -58,-316 -34,-302 L-18,-280 L-4,-296 L10,-278 L24,-298 L36,-302 C60,-318 74,-350 64,-388 C42,-372 -42,-372 -64,-388 Z" fill={BEARD} stroke={BEARD_D} strokeWidth="4" strokeLinejoin="round" />
            <circle cx="-58" cy="-408" r="13" fill={SKIN} stroke={SKIN_D} strokeWidth="3.5" />
            <circle cx="58" cy="-408" r="13" fill={SKIN} stroke={SKIN_D} strokeWidth="3.5" />
            <ellipse cy="-412" rx="57" ry="50" fill={SKIN} stroke={SKIN_D} strokeWidth="4" />
            <ellipse cx="-38" cy="-398" rx="11" ry="6" fill="#F29B8B" opacity=".55" />
            <ellipse cx="38" cy="-398" rx="11" ry="6" fill="#F29B8B" opacity=".55" />
            <path d="M-60,-446 L-36,-432 M-10,-436 L60,-462" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <ellipse cx="-23" cy="-424" rx="18" ry="15" fill={INK} />
            <circle ref={eye} cx="23" cy="-424" r="14" fill="#fff" stroke={INK} strokeWidth="3.5" />
            <g ref={pupil}><circle cx="23" cy="-424" r="6.5" fill="#3A2412" /><circle cx="25" cy="-427" r="2.2" fill="#fff" /></g>
            <path d="M6,-446 Q24,-456 42,-444" stroke={BEARD_D} strokeWidth="7" strokeLinecap="round" fill="none" />
            <path d="M-50,-380 Q-24,-400 0,-386 Q24,-400 50,-380 Q26,-368 0,-378 Q-26,-368 -50,-380 Z" fill={BEARD} stroke={BEARD_D} strokeWidth="3.5" strokeLinejoin="round" />
            <ellipse cy="-398" rx="13" ry="16" fill="#EDB287" stroke={SKIN_D} strokeWidth="3.5" />
            {/* tricorne pirate hat: a dome peeking over an upturned black brim with gold trim and a skull on the front */}
            <path d="M-74,-468 C-80,-546 -42,-580 0,-580 C42,-580 80,-546 74,-468 Z" fill="#1E1C26" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            <path d="M-50,-548 C-34,-568 -14,-574 6,-572" stroke="#fff" strokeOpacity=".16" strokeWidth="8" strokeLinecap="round" fill="none" />
            <path d="M-168,-536 C-150,-500 -128,-462 -102,-452 Q0,-432 102,-452 C128,-462 150,-500 168,-536 C124,-516 76,-520 44,-544 Q0,-574 -44,-544 C-76,-520 -124,-516 -168,-536 Z" fill="#26232E" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            <path d="M-168,-536 C-124,-516 -76,-520 -44,-544 Q0,-574 44,-544 C76,-520 124,-516 168,-536" fill="none" stroke={GOLD} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M-102,-452 Q0,-432 102,-452" fill="none" stroke="#000" strokeOpacity=".35" strokeWidth="5" />
            <path d="M-140,-514 C-110,-500 -80,-500 -56,-516" stroke="#fff" strokeOpacity=".12" strokeWidth="7" strokeLinecap="round" fill="none" />
            <Skull x={0} y={-497} s={.48} />
          </g></g>
      </g>
    </svg>
    <svg className="pirate pirate-layer" viewBox={VB} aria-hidden="true">
      <g ref={lean2}>
        <g ref={ptilt}><g className="parrot-head">
            <circle cx="-122" cy="-390" r="18" fill="#7DC242" stroke="#2F5A12" strokeWidth="4" />
            <path d="M-108,-394 C-94,-396 -90,-384 -98,-374 C-100,-382 -104,-384 -110,-382 Z" fill="#F7C331" stroke="#8C5A0A" strokeWidth="3" strokeLinejoin="round" />
            <circle ref={peye} cx="-118" cy="-396" r="6" fill="#fff" stroke={INK} strokeWidth="2" /><g ref={ppupil}><circle cx="-118" cy="-396" r="2.6" fill={INK} /></g>
          </g></g>
      </g>
    </svg>
  </>);
}

/* ---------- the hull, the waves, then his arms + hands (all over the wheel) ---------- */
// side-on hull: raised stern castle on the left, the rail dips in front of the wheel, the bow rises on the right
const SHEER = "M-486,-40 L-372,-40 C-352,40 -312,160 -246,184 L240,184 C330,178 404,118 456,24";
const HULL = SHEER + " C470,120 428,246 334,300 L-300,302 C-404,284 -470,206 -486,-40 Z";
// the original hand-drawn (uneven) waves and white curls, repeated end to end every 1120 units instead of two
// overlapping copies, so crests never collide into broken curves; one continuous path per layer
const WB_SEG = "C-500,214 -460,214 -420,246 C-380,276 -330,270 -300,236 C-262,196 -210,204 -180,244 C-150,280 -90,276 -60,240 C-24,200 30,204 60,246 C90,282 150,276 180,238 C214,198 270,206 300,246 C330,282 390,276 420,240 C452,204 506,210 560,250";
const WF_SEG = "C-520,262 -480,262 -450,282 C-414,306 -370,300 -344,276 C-312,250 -264,254 -240,282 C-214,310 -160,306 -134,278 C-104,248 -50,252 -24,282 C4,312 60,306 86,278 C116,248 170,252 196,282 C222,310 278,306 304,278 C334,248 390,252 416,282 C444,310 500,304 560,284";
const SPAN = 1120, TILES = [-1, 0, 1];
const shiftX = (d, dx) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${+x + dx},${y}`);
const shiftM = (d, dx) => d.replace(/M(-?\d+(?:\.\d+)?),/g, (_, x) => `M${+x + dx},`);   // curls: only their start points move
const tile = (y0, seg) => `M${-560 - SPAN},${y0} ` + TILES.map(k => shiftX(seg, k * SPAN)).join(" ") + ` L${560 + SPAN},1600 L${-560 - SPAN},1600 Z`;
const WAVES_BACK = tile(250, WB_SEG), WAVES_FRONT = tile(284, WF_SEG);
const FOAM_BACK = TILES.map(k => shiftM("M-420,246 c-6,-16 4,-26 16,-22 M-180,244 c-6,-16 4,-26 16,-22 M60,246 c-6,-16 4,-26 16,-22 M300,246 c-6,-16 4,-26 16,-22", k * SPAN)).join(" ");
const FOAM_FRONT = TILES.map(k => shiftM("M-450,282 q20,-14 40,-4 M-240,282 q20,-14 40,-4 M-24,282 q20,-14 40,-4 M196,282 q20,-14 40,-4 M416,282 q20,-14 40,-4", k * SPAN)).join(" ");

function Hand() {
  return (<>
    <rect x="-21" y="-38" width="42" height="16" rx="6" fill={GOLD} stroke={GOLD_D} strokeWidth="3" />
    <path d="M-22,-22 C-26,-4 -18,16 2,18 C20,19 26,4 24,-10 C22,-20 14,-24 0,-24 C-10,-24 -18,-24 -22,-22 Z" fill={SKIN} stroke={SKIN_D} strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M-14,4 Q-6,10 2,6 M-4,10 Q4,16 12,10" stroke={SKIN_D} strokeWidth="2.6" strokeLinecap="round" fill="none" />
    <path d="M14,-14 Q24,-6 18,6" stroke={SKIN_D} strokeWidth="2.6" strokeLinecap="round" fill="none" />
  </>);
}

// a golden hook in place of his right hand, curled round the rim
function Hook() {
  const J = "M0,-12 V12 C0,40 40,42 42,14 C43,2 38,-6 32,-10";
  return (<>
    <rect x="-21" y="-38" width="42" height="16" rx="6" fill={GOLD} stroke={GOLD_D} strokeWidth="3" />
    <path d="M-16,-23 H16 L12,-8 H-12 Z" fill="#6E4219" stroke={WOOD_D} strokeWidth="3" strokeLinejoin="round" />
    <path d={J} fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
    <path d={J} fill="none" stroke="url(#pr-gold)" strokeWidth="9" strokeLinecap="round" />
    <path d="M32,-10 L28,-22 L40,-14 Z" fill="url(#pr-gold)" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M-2.5,-6 V14 C-2,26 6,32 14,32" fill="none" stroke="#FFF6CF" strokeWidth="2.6" strokeLinecap="round" opacity=".85" />
  </>);
}

export function PirateFront() {
  const root = useRef(null);
  useSqueeze(root);
  useEffect(() => {
    const g = root.current;
    st.front = { arms: [0, 1].map(k => [...g.querySelectorAll(`[data-arm="${k}"]`)]), hands: [0, 1].map(k => g.querySelector(`[data-hand="${k}"]`)) };
    drawn = ""; draw();
    return () => { st.front = null; };
  }, []);
  return (
    <svg className="pirate pirate-front" viewBox={VB} aria-hidden="true">
      <defs>
        <linearGradient id="pr-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFE9A6" /><stop offset=".5" stopColor="#E0A82E" /><stop offset="1" stopColor="#B07A12" /></linearGradient>
        <linearGradient id="pr-hull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#C98E50" /><stop offset=".45" stopColor="#A86C34" /><stop offset="1" stopColor="#7A4A1E" /></linearGradient>
        <clipPath id="pr-hull-c"><path d={HULL} /></clipPath>
      </defs>
      <g className="ship-near squeeze">
        <path d="M440,30 L560,-96" stroke={WOOD_D} strokeWidth="20" strokeLinecap="round" />
        <path d="M440,30 L560,-96" stroke={WOOD} strokeWidth="11" strokeLinecap="round" />
        <path d={HULL} fill="url(#pr-hull)" stroke={WOOD_D} strokeWidth="5" strokeLinejoin="round" />
        <g clipPath="url(#pr-hull-c)" fill="none" stroke={WOOD_D} strokeWidth="3" opacity=".55">
          {[56, 96, 136].map(o => <path key={o} d={`M-500,${-40 + o} C-340,${40 + o} -300,${150 + o} -246,${184 + o} L240,${184 + o} C330,${178 + o} 404,${118 + o} 470,${24 + o}`} />)}
        </g>
        {/* rail cap along the sheer, a gold stripe below it */}
        <path d={SHEER} fill="none" stroke={WOOD_D} strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
        <path d={SHEER} fill="none" stroke={WOOD_L} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-480,10 L-380,10 C-356,90 -316,196 -246,212 L240,212 C336,206 410,150 460,64" fill="none" stroke={GOLD} strokeWidth="8" strokeLinecap="round" />
        {/* stern castle windows */}
        {[-456, -412].map(x => <g key={x}><rect x={x - 14} y="30" width="28" height="34" rx="5" fill="#FFD27A" stroke={WOOD_D} strokeWidth="4" /><path d={`M${x},30 V64 M${x - 14},47 H${x + 14}`} stroke={WOOD_D} strokeWidth="2.5" /></g>)}
        {/* cannons */}
        {[[-400, 246], [-300, 252], [300, 248], [396, 214]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="17" fill="#2A1A0C" stroke={WOOD_D} strokeWidth="3" />
          <rect x={x < 0 ? -30 : 4} y="-7" width="26" height="14" rx="4" fill="#3A3A44" stroke={INK} strokeWidth="2.5" />
        </g>)}
        {/* anchor hanging near the bow */}
        <g transform="translate(424 106)">
          <path d="M0,-30 V40 M-22,24 C-18,44 18,44 22,24 M-12,-8 H12" stroke="#2E2E38" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cy="-36" r="7" fill="none" stroke="#2E2E38" strokeWidth="5" />
        </g>
      </g>
      <g ref={root}>
        {[0, 1].map(k => (
          <g key={k}>
            <path data-arm={k} stroke={INK} strokeWidth="46" strokeLinecap="round" fill="none" />
            <path data-arm={k} stroke={COAT} strokeWidth="37" strokeLinecap="round" fill="none" />
          </g>
        ))}
        <g data-hand={0}><Hand /></g>
        <g data-hand={1}><g transform="translate(0 -8) scale(.66)"><Hook /></g></g>
      </g>
    </svg>
  );
}

// the boat's sea: its own layer OUTSIDE the rocking scene, so the water stays level and only drifts a little sideways
// while the ship rocks and bobs in it
export function ShipSea() {
  return (
    <svg className="pirate ship-sea-layer" viewBox={VB} aria-hidden="true">
      <defs>
        {/* the waves fade out sideways and melt downward into the hero's own sea */}
        <linearGradient id="pr-fade" gradientUnits="userSpaceOnUse" x1="-760" y1="0" x2="760" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".2" stopColor="#fff" /><stop offset=".8" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <linearGradient id="pr-fade-d" gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="420"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient>
        <mask id="pr-sea-m" maskUnits="userSpaceOnUse" x="-780" y="180" width="1560" height="250"><rect x="-780" y="180" width="1560" height="250" fill="url(#pr-fade)" /></mask>
        <mask id="pr-sea-d" maskUnits="userSpaceOnUse" x="-780" y="180" width="1560" height="250"><rect x="-780" y="180" width="1560" height="120" fill="#fff" /><rect x="-780" y="300" width="1560" height="130" fill="url(#pr-fade-d)" /></mask>
      </defs>
      <g className="ship-sea" mask="url(#pr-sea-m)"><g mask="url(#pr-sea-d)">
        <g className="sea-b"><path d={WAVES_BACK} className="wv-back" /><path d={FOAM_BACK} className="wv-foam" /></g>
        <g className="sea-f"><path d={WAVES_FRONT} className="wv-front" /><path d={FOAM_FRONT} className="wv-foam" /></g>
      </g></g>
    </svg>
  );
}
