import React, { useEffect, useRef, useState } from "react";

/* Cartoon treasure-map scenery that lives in the page margins under every
   section below the hero: forests, islands, a ship, a lighthouse, a camp…
   Purely decorative: aria-hidden, no pointer events, animated only in view. */

const Pine = ({ x, y, s = 1 }) => (<g transform={`translate(${x} ${y}) scale(${s})`}>
  <rect x="-2.5" y="0" width="5" height="10" className="bx-trunk" />
  <path className="bx-pine" d="M0 -34 L-11 -14 H-5 L-15 2 H15 L5 -14 H11 Z" /></g>);
const Round = ({ x, y, s = 1 }) => (<g transform={`translate(${x} ${y}) scale(${s})`}>
  <rect x="-2.5" y="-6" width="5" height="16" className="bx-trunk" />
  <path className="bx-leaf" d="M-11 -6 a9 9 0 0 1 2 -16 a10 10 0 0 1 18 0 a9 9 0 0 1 2 16 Z" /></g>);
const Palm = ({ x, y, s = 1, flip }) => (<g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
  <path className="bx-palm-t" d="M0 14 Q-4 -8 5 -28" />
  <path className="bx-palm-l" d="M5 -28 q-16 -5 -24 7 q12 -11 24 -7 q-5 -17 -19 -18 q17 0 19 18 q10 -14 24 -12 q-14 2 -24 12 q17 0 21 14 q-9 -11 -21 -14 Z" /></g>);
const Waves = ({ y, x0 = 20, n = 3, w = 22 }) => (<g className="bx-wave">{Array.from({ length: n }, (_, k) =>
  <path key={k} d={`M${x0 + k * (w + 14)} ${y + (k % 2) * 6} q${w / 4} -6 ${w / 2} 0 t${w / 2} 0`} />)}</g>);
const Fireflies = ({ pts }) => (<g className="bx-fly">{pts.map(([x, y], k) =>
  <circle key={k} cx={x} cy={y} r="2.2" style={{ animationDelay: `${(k * .7) % 2.4}s` }} />)}</g>);

const ART = {
  forest: (<>
    <ellipse className="bx-grass" cx="80" cy="112" rx="70" ry="26" />
    <Round x={40} y={98} /><Pine x={64} y={92} s={1.15} /><Pine x={92} y={100} /><Round x={114} y={94} s={1.1} /><Pine x={78} y={118} s={.9} />
    <Fireflies pts={[[30, 70], [120, 66], [100, 52], [56, 60]]} />
  </>),
  island: (<>
    <ellipse className="bx-sea" cx="80" cy="118" rx="74" ry="24" />
    <path className="bx-sand" d="M28 118 Q50 92 80 94 Q112 94 132 118 Z" />
    <Palm x={70} y={98} s={1.25} /><Palm x={98} y={104} s={.9} flip />
    <Waves y={136} x0={22} n={4} w={18} />
  </>),
  peaks: (<>
    <ellipse className="bx-grass" cx="80" cy="120" rx="76" ry="16" />
    <path className="bx-mtn" d="M10 120 L52 52 L94 120 Z" /><path className="bx-mtn-sh" d="M52 52 L94 120 L62 120 Z" />
    <path className="bx-snow" d="M52 52 L40 72 L47 69 L52 75 L58 69 L64 72 Z" />
    <path className="bx-mtn" d="M60 120 L108 34 L156 120 Z" /><path className="bx-mtn-sh" d="M108 34 L156 120 L118 120 Z" />
    <path className="bx-snow" d="M108 34 L94 58 L102 55 L108 62 L115 55 L122 58 Z" />
    <Pine x={30} y={126} s={.7} /><Pine x={138} y={128} s={.75} />
  </>),
  ship: (<>
    <g className="bx-bob">
      <path className="bx-hull" d="M30 104 L130 104 L118 126 L44 126 Z" />
      <path className="bx-hull-b" d="M36 112 H124" />
      <rect className="bx-trunk" x="77" y="34" width="5" height="70" />
      <path className="bx-sail" d="M84 40 Q118 58 84 92 Z" /><path className="bx-sail" d="M76 46 Q50 64 76 94 Z" />
      <path className="bx-flag" d="M82 34 L100 28 L82 22 Z" />
    </g>
    <Waves y={130} x0={14} n={4} w={24} />
  </>),
  lighthouse: (<>
    <path className="bx-beam" d="M88 45 L146 30 Q154 46 146 62 Z" />
    <path className="bx-rock" d="M30 140 Q40 112 70 116 Q96 106 124 124 Q136 132 134 140 Z" />
    <path className="bx-tower" d="M62 120 L68 52 H92 L98 120 Z" />
    <path className="bx-stripe" d="M65 92 H95 L96.5 104 H63.5 Z M67 68 H93 L94 78 H66 Z" />
    <rect className="bx-lamp" x="68" y="38" width="24" height="14" rx="2" />
    <path className="bx-roof" d="M64 40 L80 24 L96 40 Z" />
    <Waves y={146} x0={10} n={4} w={22} />
  </>),
  camp: (<>
    <ellipse className="bx-grass" cx="80" cy="122" rx="72" ry="18" />
    <path className="bx-tent" d="M22 122 L58 64 L94 122 Z" /><path className="bx-tent-d" d="M58 64 L50 122 H66 Z" />
    <path className="bx-log" d="M104 126 L136 114 M106 114 L136 126" />
    <g className="bx-fire"><path className="bx-flame" d="M120 118 Q108 104 116 92 Q118 100 122 98 Q120 88 128 82 Q126 94 132 100 Q136 110 126 118 Z" />
      <path className="bx-flame-in" d="M121 117 Q116 108 121 102 Q123 108 126 106 Q129 112 125 117 Z" /></g>
    <Pine x={146} y={112} s={.8} />
    <Fireflies pts={[[110, 70], [140, 60], [96, 84]]} />
  </>),
  sky: (<>
    <g className="bx-drift"><path className="bx-cloud" d="M26 76 a14 14 0 0 1 16 -18 a20 20 0 0 1 36 -4 a15 15 0 0 1 22 14 a11 11 0 0 1 -2 22 H32 a12 12 0 0 1 -6 -14 Z" /></g>
    <g className="bx-birds"><path d="M100 36 q7 -7 14 0 q7 -7 14 0" /><path d="M120 54 q5 -5 10 0 q5 -5 10 0" /><path d="M86 52 q4 -4 8 0 q4 -4 8 0" /></g>
  </>),
  bottle: (<>
    <g className="bx-bob"><g transform="rotate(-24 80 100)">
      <rect className="bx-glass" x="44" y="88" width="64" height="28" rx="12" />
      <rect className="bx-glass" x="104" y="96" width="18" height="12" rx="3" /><rect className="bx-cork" x="120" y="95" width="9" height="14" rx="2" />
      <rect className="bx-scroll" x="56" y="95" width="38" height="14" rx="4" /><path className="bx-scroll-l" d="M62 100 H88 M62 104 H82" />
    </g></g>
    <Waves y={130} x0={18} n={4} w={22} />
  </>),
  xmark: (<>
    <path className="bx-trail" d="M8 30 Q40 70 30 98 T74 128" />
    <path className="bx-x" d="M78 112 L104 138 M104 112 L78 138" />
    <path className="bx-shovel-h" d="M124 60 L140 128" /><path className="bx-shovel" d="M136 118 L148 114 L152 138 Q146 148 140 140 Z" />
  </>),
  tail: (<>
    <path className="bx-whale" d="M80 116 Q76 84 92 66 Q100 56 118 58 Q104 64 98 74 Q112 68 128 74 Q108 76 96 88 Q90 104 96 116 Z" />
    <g className="bx-spray"><circle cx="70" cy="58" r="3" /><circle cx="62" cy="48" r="2.4" /><circle cx="76" cy="44" r="2" /></g>
    <Waves y={120} x0={20} n={4} w={22} />
  </>),
  compass: (<>
    <circle className="bx-cmp" cx="80" cy="84" r="44" />
    <path className="bx-cmp-n" d="M80 30 L88 84 L80 84 Z M80 138 L72 84 L80 84 Z M26 84 L80 76 L80 84 Z M134 84 L80 92 L80 84 Z" />
    <path className="bx-cmp-s" d="M80 30 L72 84 L80 84 Z M80 138 L88 84 L80 84 Z M26 84 L80 92 L80 84 Z M134 84 L80 76 L80 84 Z" />
    <text className="bx-n" x="80" y="22">N</text>
  </>),
  stars: (<>
    <path className="bx-moon" d="M60 40 a26 26 0 1 0 30 34 a20 20 0 1 1 -30 -34 Z" />
    {[[118, 34, 1], [134, 74, .7], [100, 104, .8], [40, 110, .6], [128, 124, .55]].map(([x, y, s], k) =>
      <path key={k} className="bx-star" style={{ animationDelay: `${k * .55}s` }} transform={`translate(${x} ${y}) scale(${s})`} d="M0 -10 Q1.5 -1.5 10 0 Q1.5 1.5 0 10 Q-1.5 1.5 -10 0 Q-1.5 -1.5 0 -10 Z" />)}
  </>),
};

const ORDER = ["forest", "ship", "peaks", "lighthouse", "island", "camp", "bottle", "xmark", "tail", "compass"];

function layout(H, W) {
  const phone = W < 700, step = phone ? 560 : 380, wide = W >= 1500, items = [];
  let n = 0;
  for (let y = phone ? 140 : 90; y < H - 120; y += step, n++) {
    const side = n % 2 ? "r" : "l", jitter = ((n * 97) % 60) - 30;
    items.push({ kind: ORDER[n % ORDER.length], side, top: y + jitter, k: n });
    // something in the sky on the other margin, half a step later: clouds by day, moon and stars by night
    if (!phone || n % 2 === 0) {
      items.push({ kind: "sky", side: side === "l" ? "r" : "l", top: y + step / 2, k: n + .3, small: true, day: true });
      items.push({ kind: "stars", side: side === "l" ? "r" : "l", top: y + step / 2 - 20, k: n + .6, small: true, night: true });
    }
    if (wide) items.push({ kind: ORDER[(n + 5) % ORDER.length], side, top: y + step / 2 + 40, k: n + .9, far: true });
  }
  return items;
}

export default function Backdrop() {
  const ref = useRef(null);
  const [box, setBox] = useState(null);

  useEffect(() => {
    const el = ref.current, main = el?.parentElement, hero = main?.querySelector(".hero");
    if (!main || !hero) return;
    let raf = 0;   // offsetHeight, not scrollHeight: scrollHeight counts this backdrop itself, so it could only ever grow
    const measure = () => { raf = 0;
      const top = hero.offsetTop + hero.offsetHeight, H = Math.max(0, main.offsetHeight - top), W = main.clientWidth;
      setBox(b => (b && Math.abs(b.top - top) < 2 && Math.abs(b.H - H) < 40 && b.W === W) ? b : { top, H, W }); };
    const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(measure); });
    ro.observe(main); measure();
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  // only animate what's on screen
  useEffect(() => {
    const el = ref.current; if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("on", e.isIntersecting)), { rootMargin: "120px 0px" });
    el.querySelectorAll(".bx-i").forEach(i => io.observe(i));
    return () => io.disconnect();
  }, [box]);

  const items = box ? layout(box.H, box.W) : [];
  return (
    <div ref={ref} className="bx" aria-hidden="true" style={box ? { top: box.top, height: box.H } : { display: "none" }}>
      {items.map(it => (
        <svg key={it.k} viewBox="0 0 160 160" className={`bx-i bx-${it.kind} ${it.side}${it.small ? " small" : ""}${it.far ? " far" : ""}${it.day ? " day" : ""}${it.night ? " night" : ""}`}
          style={{ top: it.top }}>{ART[it.kind]}</svg>
      ))}
    </div>
  );
}
