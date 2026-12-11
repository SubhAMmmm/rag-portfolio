import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTime } from "../lib/time.jsx";
import { solarElevation, sunTimes } from "../lib/sun.js";
import { bus, reduceMotion, useToast } from "../lib/ui.jsx";
import { toCss } from "../lib/fit.js";

/* sky colour keyframes by solar elevation: [elevation, zenith, middle, horizon] */
const KEYS = [
  [-90, "#050818", "#0A1030", "#121A40"], [-18, "#070B22", "#101845", "#1B2452"], [-10, "#0E1438", "#2A2C64", "#4A3A6E"],
  [-4, "#1E2A5E", "#6A4C7E", "#E0805A"], [0, "#2F4A86", "#C47A72", "#F6A55E"], [5, "#4A79BC", "#A8B8D8", "#F7C98A"],
  [12, "#4E8DD6", "#8EC1EC", "#DCEEFA"], [30, "#3F86D9", "#7DB8EE", "#D5ECFB"], [90, "#2F7AD6", "#6FB0EE", "#CFE8FB"]
];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
export function skyColors(e) {
  let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1][0]) i++;
  const [e0, ...a] = KEYS[i], [e1, ...b] = KEYS[i + 1], t = Math.max(0, Math.min(1, (e - e0) / (e1 - e0)));
  return a.map((c, j) => mix(c, b[j], t));
}
/** CSS variables for the hero so text and the wheel stay readable on any sky. */
export function heroVars(e) {
  const [zen, mid, hor] = skyColors(e);
  const dark = e < 3;
  return dark
    ? { "--ink": "#F3EFE5", "--hero-on-ink": "#121A40", "--muted": "#DCDDEB", "--bg": mid, "--surface": "rgba(14,19,48,.62)", "--line": "rgba(243,239,229,.22)", "--gold": "#F0BC52", "--gold-soft": "rgba(240,188,82,.18)", "--sea": "#5FD3C7", "--hor": hor, "--zen": zen }
    : { "--ink": "#121D3D", "--hero-on-ink": "#F7F4EC", "--muted": "#34426A", "--bg": mid, "--surface": "rgba(255,255,255,.62)", "--line": "rgba(18,29,61,.18)", "--gold": "#8E5C04", "--gold-soft": "rgba(142,92,4,.14)", "--sea": "#0B6A63", "--hor": hor, "--zen": zen };
}

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const STARS = Array.from({ length: 130 }, () => ({ x: rnd() * 1000, fy: rnd(), r: rnd() * 1.4 + .3, d: (rnd() * 4).toFixed(2) }));

export default function Sky() {
  const { minutes } = useTime();
  const toast = useToast();
  const sun = useMemo(() => sunTimes(), []);
  // keep the drawing scaled by width so stars and the sun stay crisp on tall phones
  const ref = useRef(null);
  const [VH, setVH] = useState(600);
  const [W, setW] = useState(1000);
  useEffect(() => {
    const el = ref.current && ref.current.parentElement; if (!el) return;
    const ro = new ResizeObserver(() => { const { width, height } = el.getBoundingClientRect(); if (width) { setVH(Math.max(420, Math.round(1000 * height / width))); setW(toCss(width)); } });
    ro.observe(el); return () => ro.disconnect();
  }, []);
  // horizon: tall phone layouts get a deeper sea so the water under the wheel is actually visible
  const SEA = VH > 1000 ? 380 : 130, H = VH - SEA;
  const elev = solarElevation(minutes);
  const [zen, mid, hor] = skyColors(elev);
  const night = Math.max(0, Math.min(1, (-elev - 2) / 10));
  const rise = sun.rise * 60, set = sun.set * 60;

  // sun or moon position along an arc
  const isDay = elev > -4;
  const f = isDay ? (minutes - rise) / (set - rise) : (((minutes - set) + 1440) % 1440) / (((rise - set) + 1440) % 1440);
  const x = 80 + Math.max(-.08, Math.min(1.08, f)) * 840;
  // tall phone layouts: the horizon sits far down behind the wheel, so the sun and the moon share one arc across
  // the top of the sky (highest at noon / midnight) and are drawn a little larger; wide layouts keep the real horizon
  const portrait = VH > 1000, R = portrait ? 1.5 : 1;
  const arc = Math.sin(Math.max(0, Math.min(1, f)) * Math.PI);
  // (+170 viewBox units on phones ≈ the navbar height, since the sky now runs up behind the transparent bar)
  const y = portrait ? 240 + (1 - arc) * 170 + (isDay && elev < 0 ? -elev * 12 : 0)
    : isDay ? H - Math.max(-30, elev) / 90 * Math.min(560, H * 1.15) : 150 - arc * 100;
  const sunCol = mix("#FF8A3D", "#FFF4D6", Math.max(0, Math.min(1, elev / 25)));

  // shooting stars at night: catch one for a wish
  const [shot, setShot] = useState(null);
  useEffect(() => {
    if (reduceMotion || night < .6) { setShot(null); return; }
    let t; const spawn = () => { setShot({ id: Math.random(), x: 120 + Math.random() * 600, y: 95000 / W + Math.random() * 160 }); t = setTimeout(spawn, 7000 + Math.random() * 6000); };
    t = setTimeout(spawn, 2500);
    return () => clearTimeout(t);
  }, [night >= .6, W]);
  const catchStar = () => { setShot(null); toast("You caught a shooting star. Wish granted:"); setTimeout(() => bus.emit("hire"), 900); };

  return (
    <>
      <svg ref={ref} className="sky" viewBox={`0 0 1000 ${VH}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={zen} /><stop offset=".55" stopColor={mid} /><stop offset=".78" stopColor={hor} /></linearGradient>
          <linearGradient id="seaG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mix(hor, zen, .35)} /><stop offset="1" stopColor={mix(zen, "#02040E", .45)} /></linearGradient>
          <radialGradient id="glow"><stop offset="0" stopColor={sunCol} stopOpacity=".95" /><stop offset=".25" stopColor={sunCol} stopOpacity=".35" /><stop offset="1" stopColor={sunCol} stopOpacity="0" /></radialGradient>
          <linearGradient id="refl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sunCol} stopOpacity=".55" /><stop offset="1" stopColor={sunCol} stopOpacity="0" /></linearGradient>
        </defs>
        <rect width="1000" height={H} fill="url(#skyG)" />
      </svg>
      {/* stars: three groups on their own GPU layers that twinkle out of step. Each layer fades as a whole (opacity on
          the layer, done by the compositor) instead of 130 circles animating inside one big SVG, which made Safari
          repaint the whole sky, and re-blur everything frosted on top of it, every frame.
          No stars in the navbar band, so nothing twinkles behind the logo. */}
      {night > 0 && [0, 1, 2].map(g => (
        <svg key={g} className={"sky-layer sky-stars g" + g} viewBox={`0 0 1000 ${VH}`} preserveAspectRatio="xMidYMax slice">
          <g opacity={night}>{STARS.filter((s, i) => i % 3 === g && s.fy * H * .85 * W / 1000 > 80).map((s, i) => <circle key={i} cx={s.x} cy={s.fy * H * .85} r={s.r} className="star" />)}</g>
        </svg>
      ))}
      <svg className="sky-layer sky-front" viewBox={`0 0 1000 ${VH}`} preserveAspectRatio="xMidYMax slice">
        {isDay ? <>
          <circle cx={x} cy={y} r={120 * R} fill="url(#glow)" />
          <circle cx={x} cy={y} r={22 * R} fill={sunCol} />
        </> : <g opacity={Math.max(.3, night)}>
          <circle cx={x} cy={y} r={70 * R} fill="url(#glow)" opacity=".25" />
          <mask id="moonCut"><rect x={x - 40 * R} y={y - 40 * R} width={80 * R} height={80 * R} fill="#fff" /><circle cx={x + 7 * R} cy={y - 4 * R} r={15 * R} fill="#000" /></mask>
          <circle cx={x} cy={y} r={17 * R} fill="#F4F1E6" mask="url(#moonCut)" />
        </g>}
        <rect y={H} width="1000" height={VH - H} fill="url(#seaG)" />
        {isDay && y < H + 10 && <rect x={x - 26} y={H} width="52" height={VH - H} fill="url(#refl)" opacity={Math.max(0, Math.min(1, (elev + 4) / 10))} />}
      </svg>
      {/* the sea's glints: two layers drifting against each other, each moved as a whole on the GPU */}
      {[0, 1].map(g => (
        <svg key={g} className={"sky-layer sky-waves g" + g} viewBox={`0 0 1000 ${VH}`} preserveAspectRatio="xMidYMax slice">
          <g stroke={mix(hor, "#FFFFFF", .3)} strokeOpacity=".35" strokeLinecap="round">
            {Array.from({ length: 14 }, (_, i) => i).filter(i => i % 2 === g).map(i => <line key={i} x1={(i * 137) % 1000} y1={H + 12 + (i * 23) % (SEA - 20)} x2={(i * 137) % 1000 + 40 + (i % 3) * 20} y2={H + 12 + (i * 23) % (SEA - 20)} strokeWidth={1.5} />)}
          </g>
        </svg>
      ))}
      <svg className="sky-fx" viewBox={`0 0 1000 ${VH}`} preserveAspectRatio="xMidYMax slice">

        {shot && <g key={shot.id} className="shoot" transform={`translate(${shot.x} ${shot.y})`} onClick={catchStar} role="button" aria-label="Catch the shooting star">
          <line x1="0" y1="0" x2="-90" y2="-30" stroke="transparent" strokeWidth="40" />
          <line x1="0" y1="0" x2="-90" y2="-30" stroke="url(#refl)" strokeWidth="2.5" strokeLinecap="round" className="shoot-tail" />
          <circle r="2.6" fill="#FFF8E6" />
        </g>}
      </svg>
    </>
  );
}
