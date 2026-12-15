import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { WORK } from "../lib/data.js";
import { reduceMotion } from "../lib/ui.jsx";
import { blip } from "../lib/sound.js";
import { scrollState } from "../lib/scroll.js";
import { toCss, pageZoom } from "../lib/fit.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/* Work as a cartoon treasure map: torn paper with a rolled corner, forests, snowy mountains, a river with a waterfall,
   a lake with a boat and a compass. A dashed trail runs from base camp (university) → the company castle (checkpoint)
   → a numbered mini checkpoint per project (with its score) → the boat ("you are here") → and on under the folded
   corner of the map: no X yet, the journey continues. Each stop has a bouncing "!" until explored; tapping one opens
   a treasure chest and the details rise out of it. */

const SHORT = ["Klarifai Notebook", "Coca-Cola RCG", "VISA Automation", "MarinkAI"];
const SCORE = ["~70% cost", "<30 min", "1 apply", "0 manual"];

const STOPS = [
  { id: "soa", kind: "camp", label: "Base camp", sub: "University · 2020–24",
    d: { eyebrow: "Base camp · 2020 – 2024", title: "Siksha 'O' Anusandhan University", body: "Where the journey began: a B.Tech in Computer Science and Engineering, finished with a CGPA of 8.54 out of 10. Along the way I picked up certifications in Machine Learning (NPTEL, IIT Kharagpur), AI & ML (upGrad) and later Microsoft Fabric Data Engineer Associate.", found: "B.Tech CSE · CGPA 8.54 / 10", stack: ["Computer Science", "Machine Learning", "Python", "SQL"] } },
  { id: "bsc", kind: "fort", label: "Brandscapes\nConsultancy\nPvt. Ltd.", sub: "Oct 2024 → now",
    d: { eyebrow: "Checkpoint · October 2024 → now", title: "Brandscapes Consultancy Pvt. Ltd.", body: "My current post as DevOps & GenAI Engineer. From here I set out on four expeditions for enterprise clients like Coca-Cola, VISA and Johnson & Johnson: GenAI platforms, CI/CD pipelines and cloud infrastructure on Azure and AWS.", found: "4 expeditions shipped · 2+ years on the trail", stack: ["Azure", "AWS", "GitHub Actions", "Terraform", "LangGraph"] } },
  ...WORK.map((w, i) => ({ id: "w" + i, kind: "mini", n: i + 1, label: SHORT[i], score: SCORE[i],
    d: { eyebrow: `Mini checkpoint ${i + 1} · ${w.client}`, title: w.title, body: w.body, found: w.outcome, stack: w.stack, metric: w.metric } }))
];
const ALL = STOPS;

const L = {
  wide: {
    vb: "0 0 1000 680", end: [906, 598],
    paper: "M46 72 L515 44 L532 70 L550 40 L975 32 L966 182 L992 198 L962 214 L972 562 L884 654 L752 650 L738 630 L722 654 L26 644 L36 424 L10 408 L36 394 Z",
    fold: "M972 562 Q920 578 878 563 Q894 612 884 654 Z", foldG: [926, 610, 878, 563],
    curl: { x: 46, y: 86, rx: 20, ry: 23, wedge: "M46 63 Q210 32 364 53 Q210 64 46 109 Z", g: [200, 40, 200, 84] },
    at: { soa: [120, 525], bsc: [160, 245], w0: [372, 150], w1: [590, 225], w2: [800, 205], w3: [590, 452], here: [712, 520] },
    tagHere: [712, 556], cont: [962, 478],
    scene: {
      river: "M24 428 C200 404 300 452 450 412 S700 386 862 372", cliff: [880, 340],
      lake: "M590 700 C600 540 640 500 712 494 C790 488 820 470 900 462 C980 456 990 540 990 700 Z",
      forests: [[290, 360, 1], [660, 92, .8]], mountains: [[455, 318, 1]], palms: [[430, 520], [458, 540], [404, 548]], compass: [904, 100, 34],
      xs: [[520, 200, 8], [706, 330, -10], [236, 478, 4], [936, 262, 12], [528, 566, -6]]
    }
  },
  tall: {
    vb: "0 0 420 1120", end: [338, 1030],
    paper: "M42 62 L390 42 L398 300 L416 312 L392 326 L398 990 L320 1082 L252 1084 L236 1062 L220 1086 L24 1078 L34 700 L12 688 L33 676 Z",
    fold: "M398 990 Q352 1008 305 1003 Q318 1046 320 1082 Z", foldG: [352, 1044, 305, 1003],
    curl: { x: 42, y: 74, rx: 16, ry: 18, wedge: "M42 56 Q140 33 234 51 Q130 58 42 92 Z", g: [130, 36, 130, 74] },
    at: { soa: [110, 160], bsc: [282, 362], w0: [124, 490], w1: [300, 620], w2: [120, 760], w3: [302, 885], here: [170, 1010] },
    tagHere: [268, 1012], cont: [302, 1066],
    scene: {
      river: null, cliff: null,
      lake: "M10 1120 C20 1010 60 975 140 980 C220 985 270 960 330 950 C400 940 430 1020 430 1120 Z",
      forests: [[120, 376, .75], [86, 890, .7]], mountains: [[126, 625, .7]], palms: [], compass: [336, 124, 22],
      xs: [[366, 400, 8], [222, 712, -8], [68, 262, 6], [212, 560, 10]]
    }
  }

};

function route(pts) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, k = 6;
    d += ` C${(p1[0] + (p2[0] - p0[0]) / k).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / k).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / k).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / k).toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return d;
}
function useTall() {
  const q = "(max-width: 700px)";
  const [t, setT] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), on = () => setT(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  return t;
}

/* ---------- scenery (cartoon, black outlines) ---------- */
const Pine = ({ x, y }) => <g transform={`translate(${x} ${y})`}><rect x="-2" y="2" width="4" height="9" className="tr" /><path className="pine" d="M0 -30 L-10 -10 H-5 L-13 4 H13 L5 -10 H10 Z" /></g>;
const Round = ({ x, y }) => <g transform={`translate(${x} ${y})`}><rect x="-2" y="-4" width="4" height="15" className="tr" /><path className="leaf" d="M-10 -6 a8 8 0 0 1 2 -14 a9 9 0 0 1 16 0 a8 8 0 0 1 2 14 Z" /></g>;
const TREES = [[-44, 4, 0], [-26, -10, 1], [-8, 6, 0], [10, -14, 0], [26, 2, 1], [44, -6, 0], [-30, 22, 1], [-10, 26, 0], [12, 20, 1], [34, 24, 0]];
function Forest({ x, y, s }) {
  return (<g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse className="patch" rx="88" ry="58" cy="8" />
    {TREES.map(([dx, dy, r], k) => r ? <Round key={k} x={dx} y={dy} /> : <Pine key={k} x={dx} y={dy} />)}
  </g>);
}
function Mountains({ x, y, s }) {
  const peak = (cx, h, w, k) => (<g key={k}>
    <path className="mtn" d={`M${cx - w} 30 L${cx} ${30 - h} L${cx + w} 30 Z`} />
    <path className="mtn-sh" d={`M${cx} ${30 - h} L${cx + w} 30 L${cx + w * .2} 30 Z`} />
    <path className="snow" d={`M${cx} ${30 - h} L${cx - w * .3} ${30 - h * .7} L${cx - w * .12} ${30 - h * .76} L${cx} ${30 - h * .66} L${cx + w * .14} ${30 - h * .76} L${cx + w * .3} ${30 - h * .7} Z`} />
  </g>);
  return (<g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse className="mtn-base" rx="106" ry="30" cy="30" />
    {peak(-42, 62, 40, "a")}{peak(26, 84, 50, "b")}{peak(74, 40, 30, "c")}
  </g>);
}
const Palm = ({ x, y }) => <g transform={`translate(${x} ${y})`} className="palm"><path className="pt" d="M0 12 Q-3 -6 4 -22" /><path className="pl" d="M4 -22 q-14 -4 -20 6 q10 -9 20 -6 q-4 -14 -16 -15 q14 0 16 15 q8 -12 20 -10 q-12 2 -20 10 q14 0 18 12 q-8 -9 -18 -12 Z" /></g>;
function Compass({ x, y, r }) {
  const pts = (len, rot, cls) => [0, 90, 180, 270].map(a => <g key={cls + a} transform={`rotate(${a + rot})`}><path className={cls} d={`M0 ${-len} L${len * .16} 0 L0 0 Z`} /><path className={cls + "2"} d={`M0 ${-len} L${-len * .16} 0 L0 0 Z`} /></g>);
  return (<g transform={`translate(${x} ${y})`} className="cmp">
    <circle r={r} className="cmp-c" />{pts(r * .72, 45, "cs")}{pts(r * 1.18, 0, "cb")}<circle r="3" className="cmp-dot" />
    <text y={-r - 10} className="cmp-n">N</text>
  </g>);
}
function Scene({ sc }) {
  return (<g aria-hidden="true">
    <path d={sc.lake} className="lake" />
    <path d={sc.lake} className="lake-in" />
    {sc.river && <><path d={sc.river} className="river-o" /><path d={sc.river} className="river" /><path d={sc.river} className="river-hi" /></>}
    {sc.cliff && <g transform={`translate(${sc.cliff[0]} ${sc.cliff[1]})`}>
      <path className="cliff" d="M-40 26 L-46 -10 L-30 -34 L10 -40 L52 -30 L60 20 L20 34 Z" />
      <path className="crack" d="M-20 -20 l10 12 l-6 10 M20 -26 l-8 16 l14 8 M34 0 l-10 14" />
      <path className="fall" d="M-38 -14 H-24 V30 H-38 Z" /><path className="fall-hi" d="M-33 -10 V26" />
      <g className="splash"><circle cx="-36" cy="32" r="7" /><circle cx="-26" cy="30" r="6" /><circle cx="-44" cy="30" r="5" /></g>
    </g>}
    {sc.forests.map(([x, y, s], k) => <Forest key={k} x={x} y={y} s={s} />)}
    {sc.mountains.map(([x, y, s], k) => <Mountains key={k} x={x} y={y} s={s} />)}
    {sc.palms.map(([x, y], k) => <Palm key={k} x={x} y={y} />)}
    <Compass x={sc.compass[0]} y={sc.compass[1]} r={sc.compass[2]} />
    {sc.xs.map(([x, y, r], k) => <g key={"x" + k} className="xmark" transform={`translate(${x} ${y}) rotate(${r})`}><path className="xo" d="M-9 -9 L9 9 M9 -9 L-9 9" /><path className="xi" d="M-9 -9 L9 9 M9 -9 L-9 9" /></g>)}
  </g>);
}

/* ---------- stops ---------- */
// a wall/keep with battlements along the top
function crenel(x0, x1, top, bot, w = 5) {
  const n = Math.max(3, Math.round((x1 - x0) / w) | 1), step = (x1 - x0) / n;
  let d = `M${x0} ${bot} V${top}`;
  for (let k = 0; k < n; k++) d += k % 2 === 0 ? ` v-5 h${step.toFixed(2)} v5` : ` h${step.toFixed(2)}`;
  return d + ` V${bot} Z`;
}
function Glyph({ s }) {
  if (s.kind === "camp") return (<g>
    <path className="tent" d="M-24 10 L-2 -26 L18 10 Z" /><path className="tent2" d="M-2 -26 L26 4 L18 10 Z" /><path className="tdoor" d="M-9 10 L-2 -6 L5 10 Z" />
    <path className="pole" d="M-2 -26 V-46" /><path className="flag mk-wave" d="M-2 -46 L16 -40 L-2 -34 Z" /></g>);
  if (s.kind === "fort") return (<g>
    <ellipse className="hill" rx="60" ry="9" cy="21" />
    <path className="stone" d={crenel(-34, 34, -4, 20)} />
    <path className="brick" d="M-30 4 h10 M-14 4 h8 M18 4 h12 M-26 12 h8 M20 12 h8 M-30 -0 v4 M26 -0 v4" />
    {[-1, 1].map(k => <g key={k}>
      <path className="stone2" d={`M${k * 30 - 10} 20 V-30 H${k * 30 + 10} V20 Z`} />
      <path className="roof" d={`M${k * 30 - 14} -30 L${k * 30} -56 L${k * 30 + 14} -30 Z`} />
      <path className="pole" d={`M${k * 30} -56 V-68`} /><path className="flag flag-s mk-wave" d={`M${k * 30} -68 L${k * 30 + 11} -64 L${k * 30} -60 Z`} />
      <path className="slit" d={`M${k * 30 - 1.5} -20 h3 v9 h-3 Z M${k * 30 - 1.5} -2 h3 v9 h-3 Z`} />
    </g>)}
    <path className="stone" d={crenel(-15, 15, -48, -4)} />
    <path className="banner" d="M-6 -38 h12 v16 l-6 -5 l-6 5 Z" /><path className="banner-s" d="M0 -35 l1.6 3.4 l3.6 .4 l-2.7 2.4 l.8 3.6 l-3.3 -1.9 l-3.3 1.9 l.8 -3.6 l-2.7 -2.4 l3.6 -.4 Z" />
    <path className="gate" d="M-9 20 V8 a9 9 0 0 1 18 0 V20 Z" /><path className="portc" d="M-5 20 V4 M0 20 V-1 M5 20 V4 M-9 12 H9" />
    <path className="pole" d="M0 -53 V-86" /><path className="flag mk-wave" d="M0 -86 L24 -78 L0 -70 Z" /></g>);
  if (s.kind === "mini") return (<g><circle r="16" className="mk-dot" /><text y="5.5" className="mini-n">{s.n}</text></g>);
  return (<g><circle r="12" className="sideq" /><text y="4.5" className="sideq-t">?</text></g>);
}
const QY = { camp: -66, fort: -104, mini: -36, side: -30 };
const TAGY = { camp: 36, fort: 46, mini: 34, side: 30 };

function Stop({ s, x, y, i, seen, open, hot, setHot }) {
  // a label may hold "\n" for a second line (long names); the tag grows downward and the subtitle moves with it
  const lines = s.label.split("\n"), name = lines.join(" "), ex = (lines.length - 1) * 16;
  const small = s.kind === "side" || s.kind === "mini", tw = Math.max(...lines.map(l => l.length)) * (s.kind === "side" ? 6.4 : 7.8) + 26;
  return (
    <g className={"mk mk-" + s.kind + (hot === s.id ? " hot" : "") + (hot && hot !== s.id ? " dim" : "") + (seen ? " seen" : "")} transform={`translate(${x} ${y})`} style={{ "--i": i }}
      role="button" tabIndex={0} aria-label={`${name}: explore`} onClick={e => open(s, e)}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(s, e); } }}
      onPointerEnter={e => { if (e.pointerType === "mouse") setHot(s.id, true); }} onPointerLeave={e => { if (e.pointerType === "mouse") setHot(""); }} onFocus={() => setHot(s.id)} onBlur={() => setHot("")}>
      <circle r={small ? 30 : s.kind === "fort" ? 58 : 46} cy={small ? 4 : s.kind === "fort" ? -26 : -10} className="mk-hit" />
      {/* fixed hover area from the speech bubble down to the glyph, so the hover can't flicker as the marker lifts */}
      <rect className="mk-hit" x={small ? -34 : s.kind === "fort" ? -62 : -46} y={QY[s.kind] - ({ fort: 24, camp: 14 }[s.kind] || 6) - 22} width={small ? 68 : s.kind === "fort" ? 124 : 92} height={-(QY[s.kind] - ({ fort: 24, camp: 14 }[s.kind] || 6) - 22) + (small ? 18 : 22)} />
      <ellipse className="mk-glow" rx={small ? 26 : s.kind === "fort" ? 62 : 40} ry={small ? 9 : 13} cy={small ? 14 : s.kind === "fort" ? 21 : 14} />
      <g className="mk-in"><g className="mk-pop"><Glyph s={s} /></g>
        <g className="mk-q" transform={`translate(0 ${QY[s.kind]})`}><g className="mk-qb"><circle r={small ? 10 : 11.5} /><text y={small ? 4 : 4.6}>{seen ? "✓" : "!"}</text></g></g>
      </g>
      <g className="mk-tag" transform={`translate(0 ${TAGY[s.kind]})`}>
        <rect x={-tw / 2} y={s.kind === "side" ? -10 : -12} width={tw} height={(s.kind === "side" ? 20 : 24) + ex} rx={s.kind === "side" ? 10 : 12} />
        <text y={s.kind === "side" ? 4 : 4.8} className={s.kind === "side" ? "sm" : ""}>{lines.map((l, k) => <tspan key={k} x="0" dy={k ? 16 : 0}>{l}</tspan>)}</text>
      </g>
      {s.sub && <text className="mk-sub" y={TAGY[s.kind] + 25 + ex}>{s.sub}</text>}
      {s.score && <g className="mk-score" transform={`translate(0 ${TAGY[s.kind] + 27 + ex})`}>
        <rect x={-(s.score.length * 3.7 + 20)} y="-11" width={s.score.length * 7.4 + 40} height="22" rx="11" />
        <text x="0" y="4">★ {s.score}</text>
      </g>}
      <g transform={`translate(0 ${QY[s.kind] - ({ fort: 24, camp: 14 }[s.kind] || 6)})`}><g className="mk-tip"><g className="mk-tip-in">
        <g className="tip-sh" transform="translate(3 3)"><rect x="-60" y="-16" width="120" height="28" rx="13" /><path d="M-8 11 L0 21 L8 11 Z" /></g><rect className="tip-b" x="-60" y="-16" width="120" height="28" rx="13" /><path className="tip-b" d="M-8 11 L0 20 L8 11" /><rect className="tip-cover" x="-6.5" y="9.6" width="13" height="3.2" />
        <g className="tip-ic" transform="translate(-42 -2)"><path d="M-6 -1 h12 v7 h-12 Z" className="tic-box" /><path d="M-6 -1 v-2 a6 4 0 0 1 12 0 v2 Z" className="tic-lid" /><path d="M-1 1 h2 v2 h-2 Z" className="tic-lock" /></g>
        <text x="7" y="3">Open chest ›</text></g></g></g>
    </g>
  );
}

/* Opening a checkpoint: a spyglass circle opens out of the checkpoint you tapped → a shovel digs, dirt flies →
   the chest rises out of the ground → the lid bursts open with light and coins → the details unfold like a folded
   map and the lines fade in one by one. Closing plays it back in reverse into the same spot on the map. */
function Chest({ s, onClose }) {
  const [closing, setClosing] = useState(false);
  const card = useRef(null), [lift, setLift] = useState(0);
  const close = () => { if (closing) return; if (reduceMotion) return onClose(); setClosing(true); setTimeout(onClose, 720); };
  useEffect(() => { const k = e => { if (e.key === "Escape") close(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); });
  useLayoutEffect(() => { if (card.current) setLift(card.current.offsetHeight / 2); }, []);
  // lock the page behind the chest (and keep its layout from jumping when the scroll bar disappears)
  useEffect(() => {
    const h = document.documentElement, b = document.body, sw = innerWidth - h.clientWidth;
    const prev = [h.style.overflow, b.style.overflow, b.style.paddingRight];
    h.style.overflow = "hidden"; b.style.overflow = "hidden"; if (sw > 0) b.style.paddingRight = toCss(sw) + "px";
    return () => { h.style.overflow = prev[0]; b.style.overflow = prev[1]; b.style.paddingRight = prev[2]; };
  }, []);
  useEffect(() => {
    if (reduceMotion) return;
    const t = [[330, 190], [560, 170]].map(([ms, f]) => setTimeout(() => blip(f, .05, .09), ms));
    t.push(setTimeout(() => { blip(1318, .03, .12); setTimeout(() => blip(1760, .03, .18), 80); setTimeout(() => blip(2093, .025, .22), 160); }, 900));
    return () => t.forEach(clearTimeout);
  }, []);
  const d = s.d;
  return createPortal(
    <div className={"ch-back" + (closing ? " out" : "")} onClick={close} role="dialog" aria-modal="true" aria-label={d.title}
      style={{ "--ox": toCss(s.ox || innerWidth / 2) + "px", "--oy": toCss(s.oy || innerHeight / 2) + "px" }}>
      <div className="ch-stage" onClick={e => e.stopPropagation()} style={{ "--lift": lift + "px" }}>
        <div className="ch-card" ref={card}>
          <button className="ch-x" onClick={close} aria-label="Close">✕</button>
          <p className="ch-eye">{d.eyebrow}</p>
          <h3>{d.title}</h3>
          {d.metric && <div className="ch-metric"><b>{d.metric.prefix}{d.metric.value}{d.metric.suffix}</b><span>{d.metric.label}</span></div>}
          <p className="ch-body">{d.body}</p>
          <div className="ch-found"><i aria-hidden="true">★</i><div><span>Treasure found</span>{d.found}</div></div>
          <ul className="ch-stack">{d.stack.map(t => <li key={t}>{t}</li>)}</ul>
        </div>
        <div className="ch-dig" aria-hidden="true">
          <div className="ch-rays" />
          <div className="ch-hole"><div className="ch-chest">
            <div className="ch-lid"><i /></div>
            <div className="ch-box"><i className="ch-lock" /></div>
          </div></div>
          {[1, 2, 3, 4, 5, 6].map(n => <span key={n} className={"ch-coin c" + n} />)}
          <div className="ch-mound" />
          {[1, 2, 3, 4, 5, 6].map(n => <span key={n} className={"ch-dirt d" + n} />)}
          <svg className="ch-shovel" viewBox="0 0 40 120"><path className="sh-h" d="M20 4 V82" /><path className="sh-g" d="M12 4 H28" /><path className="sh-b" d="M8 80 H32 V100 Q20 118 8 100 Z" /></svg>
          {[1, 2, 3, 4, 5].map(n => <i key={n} className={"ch-spark s" + n}>✦</i>)}
        </div>
      </div>
    </div>, document.body);
}

/** The map's soft drop shadow, painted once into a canvas with the canvas's own shadow (the same look as the old CSS
    drop-shadow), and repainted only when the map changes size or the theme changes. Scrolling just moves a finished
    picture: no filter to recompute, nothing to redraw when a fast scroll brings it back on screen. */
function MapShadow({ vb, paper, mapRef }) {
  const ref = useRef(null);
  useEffect(() => {
    const img = ref.current, svg = mapRef.current; if (!img || !svg) return;
    const [vx, vy, vw] = vb.split(/[\s,]+/).map(Number);
    let raf = 0, url = "", dead = false;
    // drawn off screen and shown as a plain picture: a <canvas> on the page is a layer of its own in Safari, and the
    // map stacked over it then becomes one too, a map-sized layer that flickers as its tiles catch up with the scroll
    const draw = () => {
      raf = 0;
      const cr = img.getBoundingClientRect(), sr = svg.getBoundingClientRect(); if (!cr.width || !sr.width) return;
      const dpr = Math.min(2, devicePixelRatio || 1), dark = document.documentElement.dataset.theme === "dark";
      const c = document.createElement("canvas");
      c.width = Math.round(cr.width * dpr); c.height = Math.round(cr.height * dpr);
      const x = c.getContext("2d"), k = sr.width / vw, FAR = 20000;
      // shadows are in device pixels; draw the paper far off to the left so only its shadow lands on the canvas
      x.shadowColor = dark ? "rgba(0,0,0,.6)" : "rgba(40,25,5,.28)";
      const z = pageZoom();   // (the blur and offset in the page's own px, drawn smaller as the page is: fit.js)
      x.shadowBlur = (dark ? 30 : 24) * dpr * z; x.shadowOffsetX = FAR * dpr; x.shadowOffsetY = 18 * dpr * z;
      x.setTransform(k * dpr, 0, 0, k * dpr, (sr.left - cr.left - FAR) * dpr - vx * k * dpr, (sr.top - cr.top) * dpr - vy * k * dpr);
      x.fillStyle = "#000"; x.fill(new Path2D(paper));
      c.toBlob(bl => {
        if (dead || !bl) return;
        const old = url; url = URL.createObjectURL(bl); img.src = url;
        // (and its copies for the unrolling map: the one it uncovers with the paper, and the strip beyond where the paper
        // stops, Work, the unroll)
        img.parentElement?.querySelectorAll(".tm-ur-sd,.tm-sd-tail").forEach(el => { el.src = url; });
        if (old) URL.revokeObjectURL(old);
      });
    };
    const later = () => { if (!raf) raf = requestAnimationFrame(draw); };
    draw();
    const ro = new ResizeObserver(later); ro.observe(svg);
    const mo = new MutationObserver(later); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); if (url) URL.revokeObjectURL(url); };
  }, [vb, paper, mapRef]);
  return <img ref={ref} className="tm-shadow" alt="" aria-hidden="true" />;
}

/* the folded corner's soft shadow, blurred once into a picture (a live SVG blur is redrawn whenever the map repaints) */
function FoldShadow({ fold }) {
  const pic = useMemo(() => {
    const n = fold.match(/-?\d+(\.\d+)?/g).map(Number), xs = n.filter((_, i) => !(i % 2)), ys = n.filter((_, i) => i % 2);
    const PAD = 30, S = 3, dx = -7, dy = -5, FAR = 10000;
    const x0 = Math.min(...xs) - PAD, y0 = Math.min(...ys) - PAD, w = Math.max(...xs) + PAD - x0, h = Math.max(...ys) + PAD - y0;
    const c = document.createElement("canvas"); c.width = Math.ceil(w * S); c.height = Math.ceil(h * S);
    const x = c.getContext("2d");
    x.shadowColor = "rgba(70,40,8,.45)"; x.shadowBlur = 14 * S; x.shadowOffsetX = FAR * S; x.shadowOffsetY = 0;
    x.setTransform(S, 0, 0, S, (dx - x0 - FAR) * S, (dy - y0) * S);
    x.fillStyle = "#000"; x.fill(new Path2D(fold));
    return { href: c.toDataURL(), x: x0, y: y0, w, h };
  }, [fold]);
  return <image href={pic.href} x={pic.x} y={pic.y} width={pic.w} height={pic.h} preserveAspectRatio="none" aria-hidden="true" />;
}

/* The scenery (paper, lake, river, forests, mountains, compass...) never changes, so it is drawn once into a picture
   and the live drawing is hidden: scrolling past a picture costs nothing, while Safari re-rasterised the big SVG every
   time something near it changed. Its text (the compass "N") is left out of the copy and drawn into the picture in
   the page's own font instead (a picture of an SVG can't use it). The
   parts of the top drawing that never come and go (the folded corner and its shadow, the paper's outline, the rolled
   edge) become a second picture, laid over the trail as they were. Redrawn only when the map changes size. The
   unrolling map shows the same two pictures, so the live map and the paper match to the pixel. */
const LIVE = "text";
// (not visibility: once the pictures show, the drawing itself is hidden, and a redraw for a new size must not copy that)
const PROPS = ["fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "opacity", "display", "paint-order", "stop-color", "stop-opacity"];
/* a copy of a drawing with each element's look written into it (a picture of an SVG can't see the page's stylesheet),
   leaving out the elements `drop` picks */
function styledCopy(svg, drop) {
  const copy = svg.cloneNode(true), src = svg.querySelectorAll("*"), dst = copy.querySelectorAll("*"), out = [];
  src.forEach((el, i) => {
    const c = dst[i];
    if (drop(el)) { out.push(c); return; }
    const cs = getComputedStyle(el);
    c.removeAttribute("class");
    let st = PROPS.map(k => `${k}:${cs.getPropertyValue(k)}`).join(";");
    const tf = cs.transform; if (tf && tf !== "none" && !el.hasAttribute("transform")) st += `;transform:${tf}`;
    c.setAttribute("style", st.replace(/url\("?[^#")]*#([^")]+)"?\)/g, "url(#$1)"));
  });
  out.forEach(c => c.remove());
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg"); copy.removeAttribute("class"); copy.removeAttribute("style");
  return copy;
}
const svgData = (copy, w, h) => { copy.setAttribute("width", w); copy.setAttribute("height", h); return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy)); };
const picture = async src => { const pic = new Image(); pic.src = src; await pic.decode(); return pic; };
const pngUrl = c => new Promise(r => c.toBlob(b => r(b ? URL.createObjectURL(b) : ""), "image/png"));
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h); return c; };
// a drawing's text, in the page's fonts, where the drawing puts it
function drawText(x, svg, dpr) {
  svg.querySelectorAll("text").forEach(t => {
    const m = t.getCTM(); if (!m || t.closest("defs")) return;
    const cs = getComputedStyle(t);
    x.setTransform(m.a * dpr, m.b * dpr, m.c * dpr, m.d * dpr, m.e * dpr, m.f * dpr);
    x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    x.fillStyle = cs.fill; x.textAlign = { middle: "center", end: "right" }[cs.textAnchor] || "left";
    x.fillText(t.textContent, t.x.baseVal[0]?.value || 0, t.y.baseVal[0]?.value || 0);
  });
  x.setTransform(1, 0, 0, 1, 0, 0);
}

/* The crease of the map's folded bottom right corner (lay.fold: a flap folded over along the paper's edge from A to B,
   its tip at P): the unrolling paper stops along it (Work, the unroll). n: square to it, pointing off the paper */
function creaseOf(lay) {
  const v = lay.fold.match(/-?\d+(\.\d+)?/g).map(Number), A = [v[0], v[1]], P = [v[4], v[5]], B = [v[8], v[9]];
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / l, (B[1] - A[1]) / l];
  let n = [u[1], -u[0]]; if (n[0] * (P[0] - A[0]) + n[1] * (P[1] - A[1]) > 0) n = [-n[0], -n[1]];
  return { A, B, n };
}

/* o: { base, top, scene, over, roll } refs (the two drawings, the two pictures, the unrolling paper's box), onReady
   (told the layout once the paper can unroll) */
function useBakedScene(key, o) {
  const opts = useRef(o); opts.current = o;
  useEffect(() => {
    const { base: bRef, top: tRef, scene: sRef, over: oRef } = opts.current;
    const svg = bRef.current, top = tRef.current, img = sRef.current, overImg = oRef.current; if (!svg || !top || !img || !overImg) return;
    let dead = false, t = 0, gen = 0, urls = [], done = "", doing = "", geo = null;
    const show = async (el, u) => { el.src = u; try { await el.decode(); } catch { /* shown when it loads */ } };
    // the map's size in device pixels: the pictures are drawn at exactly that size and shown at exactly that size, so
    // a picture pixel is a screen pixel (never stretched by a fraction, which blurs it a little differently on a layer
    // of its own than on the page)
    const measure = () => {
      const r = svg.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1);   // sharp on 3x phones too
      const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
      return { dpr, W, H, id: `${W} ${H} ${dpr}` };
    };
    // lay the pictures and the unrolling paper out to the size they were drawn for (g), or back to plain proportions
    // (null) while a new size waits for its pictures: the paper, unrolled, shows exactly the pixels the live map shows
    const fit = g => {
      // (g is in screen px, the styles in the page's own: they differ while the page is zoomed to fit, fit.js)
      for (const el of [img, overImg]) { el.style.width = g ? toCss(g.w) + "px" : ""; el.style.height = g ? toCss(g.h) + "px" : ""; }
      const box = opts.current.roll.current; if (!box) return;
      if (g) { box.style.setProperty("--rw", toCss(g.w) + "px"); box.style.setProperty("--rh", toCss(g.h) + "px"); }
      else { box.style.removeProperty("--rw"); box.style.removeProperty("--rh"); }
    };
    const bake = async () => {
      if (dead) return;
      const { dpr, W, H, id } = measure(); if (!W || !H) return;
      if (id === done) { fit(geo); return; }
      if (id === doing) return;
      const my = ++gen, stale = () => dead || my !== gen; doing = id;
      const w = W / dpr, h = H / dpr;
      const vb = svg.viewBox.baseVal, kx = w / vb.width, ky = h / vb.height, mine = [];
      const drop = () => { mine.forEach(u => URL.revokeObjectURL(u)); if (my === gen) doing = ""; };
      // the drawings fill the pictures exactly (the rounding to whole pixels moves nothing by more than half of one)
      const fill = copy => { copy.setAttribute("preserveAspectRatio", "none"); return copy; };
      try {
        // the scenery, then the compass "N" on it
        const sc = canvas(W, H), x = sc.getContext("2d");
        x.drawImage(await picture(svgData(fill(styledCopy(svg, el => el.matches(LIVE) && !el.closest("defs,clipPath"))), w, h)), 0, 0, W, H);
        drawText(x, svg, dpr * pageZoom());
        // the folded corner's shadow (a picture itself: drawn straight from its data), then the corner, the outline, the rolled edge
        const oc = canvas(W, H), y = oc.getContext("2d"), im = top.querySelector("image");
        if (im) y.drawImage(await picture(im.getAttribute("href")), (im.x.baseVal.value - vb.x) * kx * dpr, (im.y.baseVal.value - vb.y) * ky * dpr, im.width.baseVal.value * kx * dpr, im.height.baseVal.value * ky * dpr);
        y.drawImage(await picture(svgData(fill(styledCopy(top, el => el.matches("image") || !!el.closest(".mk,.tm-boat,.tm-here,.tm-cont"))), w, h)), 0, 0, W, H);
        const pics = [sc, oc];
        for (const c of pics) { const u = await pngUrl(c); if (!u) throw new Error("no picture"); mine.push(u); }
      } catch { drop(); return; }   // a browser that can't draw an SVG into a canvas keeps the live drawing
      if (stale()) { drop(); return; }
      const [sceneUrl, overUrl] = mine;
      await Promise.all([show(img, sceneUrl), show(overImg, overUrl)]);
      if (stale()) { drop(); return; }
      geo = { w, h }; fit(geo); done = id; doing = "";
      svg.classList.add("baked"); top.classList.add("baked");
      const box = opts.current.roll.current;
      if (box) [["--tm-scene", sceneUrl], ["--tm-over", overUrl]].forEach(([v, u]) => box.style.setProperty(v, `url("${u}")`));
      urls.forEach(u => URL.revokeObjectURL(u)); urls = mine;
      if (box && !reduceMotion) opts.current.onReady(key);
    };
    // a new size: the old pictures stretch to it (and the paper goes back to plain proportions) until new ones are
    // drawn; back at the size they were drawn for, they fit again (and any drawing for another size is dropped)
    const later = () => {
      const { id } = measure();
      if (id === doing) return;
      gen++; doing = ""; clearTimeout(t);
      if (id === done) { fit(geo); return; }
      if (geo) fit(null);
      t = setTimeout(bake, 250);
    };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => !dead && bake());
    const ro = new ResizeObserver(later); ro.observe(svg);
    return () => { dead = true; clearTimeout(t); ro.disconnect(); fit(null); svg.classList.remove("baked"); top.classList.remove("baked"); urls.forEach(u => URL.revokeObjectURL(u)); };
  }, [key]);
}

/* the unrolling map (styles.css, .tm-unroll): the map and its shadow in a window turned to lie across the map's
   diagonal, which slides open toward the folded bottom right corner while what is in it slides back by just as much (so it
   stays put and is uncovered, not moved), and the roll of paper still to come, riding along the window's edge: drawn
   in the map's own paper and outline, its body, its two outlines and its two ends each moved on their own (so the
   outlines keep their width as the roll thins). Each end is the roll's end seen a little from the side (an oval, TILT
   as tall as it is wide), the paper wound in it showing as a spiral round a hollow core, which turns as it rolls */
const TILT = .42;
// the paper's turns, seen end on: from the outside in, two and a half turns down to the core
const WOUND = (() => {
  const pts = []; for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 5 * Math.PI, r = 45 - 34 * t; pts.push(`${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`); }
  return "M" + pts.join(" L");
})();
function Unroll({ boxRef, vb, path, paper }) {
  const end = (
    <div className="tm-ur-end">
      <svg className="tm-ur-face" viewBox={`-50 ${-50 * TILT} 100 ${100 * TILT}`}><ellipse rx="48" ry={48 * TILT} /></svg>
      <div className="tm-ur-sp"><svg viewBox="-50 -50 100 100"><path d={WOUND} /><circle r="7" /></svg></div>
    </div>);
  return (
    <div ref={boxRef} className="tm-unroll" aria-hidden="true">
      <div className="tm-ur-box">
        <div className="tm-ur-clip"><div className="tm-ur-win"><div className="tm-ur-in"><img className="tm-ur-sd" alt="" /><div className="tm-ur-pic" /><svg className="tm-ur-trail" viewBox={vb} preserveAspectRatio="none"><path d={path} className="tm-trail" /></svg><div className="tm-ur-ov" /></div></div></div>
        <div className="tm-ur-cut"><div className="tm-ur-cover" /></div>
        <svg className="tm-ur-dim" viewBox={vb} preserveAspectRatio="none"><path d={paper} /></svg>
        <div className="tm-ur-roll"><i /></div>
        <i className="tm-ur-ln" /><i className="tm-ur-ln" />
        {end}{end}
      </div>
    </div>
  );
}

export default function Work() {
  const tall = useTall(), lay = tall ? L.tall : L.wide;
  const [go, setGo] = useState(false), [sel, setSel] = useState(null), [hot, setHotNow] = useState("");
  // while the page scrolls, the map slides under a resting mouse pointer (a mouse wheel leaves it over the map), so
  // checkpoints kept passing under it: each one lit up and dimmed all the others, again and again, which flickered.
  // Hovering is ignored mid-scroll and any highlight clears when a scroll starts; keyboard focus and clicks still work.
  const setHot = (id, byPointer) => { if (id && byPointer && scrollState.scrolling) return; setHotNow(id); };
  useEffect(() => { const off = () => setHotNow(h => h && ""); addEventListener("scroll", off, { passive: true }); return () => removeEventListener("scroll", off); }, []);
  // the hunt starts fresh on every visit (every stop back to "!"); the old saved progress is cleared once
  const [seen, setSeen] = useState([]);
  useEffect(() => { try { localStorage.removeItem("map-seen"); } catch { /* private mode */ } }, []);
  const ref = useRef(null), stageRef = useRef(null), mapRef = useRef(null), topRef = useRef(null), trailRef = useRef(null), bakeRef = useRef(null), overRef = useRef(null), rollRef = useRef(null);
  // which layout the paper's pictures are ready for (the map unrolls only once they are)
  const [paperOk, setPaperOk] = useState("");
  const hinge = useMemo(() => creaseOf(lay), [lay]);
  useBakedScene(lay.vb, { base: mapRef, top: topRef, scene: bakeRef, over: overRef, roll: rollRef, onReady: setPaperOk });
  useEffect(() => {
    if (reduceMotion) { setGo(true); return; }
    // start as soon as the map's top is well into view (not once a fifth of the tall map is showing)
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setGo(true); io.disconnect(); } }, { rootMargin: "0px 0px -12% 0px" });
    io.observe(ref.current); return () => io.disconnect();
  }, []);
  /* The map unrolls as it scrolls into view, and the trail is drawn across it as it opens.
     Unrolling: the scroll sets how far the paper is unrolled, and the paper and its roll glide there in a CSS transition
     of transforms only, which the compositor plays at the screen's full rate (even while Safari holds the page's own
     drawing to 30 frames a second, Low Power Mode); a new scroll position just sends them on from wherever they are.
     Scrolling back rolls it up again. Once it lies fully open the live map takes over (the same picture).
     The trail is drawn by the scroll, frame by frame: scrolling down the dashed line grows along the route and each
     checkpoint pops up the moment the line reaches it (then the boat and "you are here" at its end); scrolling back up
     the line shrinks and the checkpoints drop away again, in reverse. Each stop's distance along the route is measured
     once, so a stop switches exactly where the line passes it. While the map is unrolling, the line only runs over the
     paper already lying flat (the route goes left to right, as the paper opens): it follows the roll, the checkpoints
     coming out as the roll passes them, and it is wound back in, checkpoints and all, as the paper rolls up. */
  useEffect(() => {
    const svg = mapRef.current, top = topRef.current, stage = stageRef.current; if (!svg || !top || !stage || !trailRef.current) return;
    const trail = trailRef.current.querySelector(".tm-trail");
    const stops = [...top.querySelectorAll(".mk")], ends = [...top.querySelectorAll(".tm-boat,.tm-here,.tm-cont")];
    if (!trail) return;
    const showAll = () => { trail.style.strokeDasharray = ""; trail.style.visibility = ""; stops.concat(ends).forEach(el => el.setAttribute("data-on", "")); };
    if (reduceMotion) { showAll(); return; }
    // On a touch screen the page scrolls smoothly by itself, and a glide restarted on every scroll step is what makes it
    // flicker there (the phone plays it on its own clock, so each restart nudges the roll): there the paper just goes
    // where the scroll has it, step for step (.tm-stage.direct, styles.css). And there nothing is redrawn as it unrolls
    // (a phone repaints a big layer behind the scroll, and shows it half done: flicker): the trail isn't drawn on bit by
    // bit, a copy of it is printed on the paper (.tm-ur-trail) and uncovered with it, while the live one waits, clear
    const direct = matchMedia("(hover: none), (pointer: coarse)").matches;
    // ...and where the browser can tie an animation to the scroll itself (ScrollTimeline: Chrome), the roll is moved by
    // the scroll on the compositor, in the same frame as the page, never a frame behind it: set from script, the roll
    // waited for the page's own thread, and on a phone that falls behind now and then, so it jittered against the page
    // (.tm-stage.sda). The paper is then the live map itself, lying still and whole, checkpoints, trail and all, and a
    // cover in the page's colour slides off it instead of a turned window sliding open over a copy of it: a plain colour
    // costs the phone nothing to move, a turned picture a lot. And when the roll is done nothing is swapped (the copy
    // for the live map made the phone draw the whole map's pictures again in one go, and the screen blinked): only
    // the cover over the folded corner fades away
    const sda = direct && typeof ScrollTimeline === "function";
    // On a phone the map is taller than the screen: unrolled by the scroll, its roll ran along the screen's foot, under
    // the nav, out of sight. There it unrolls by itself, all the way, once its top is 40% up from the screen's foot, and
    // rolls itself back up once the page goes back above that (so not tied to the scroll: set frame by frame here)
    // On a computer too it unrolls by itself, all the way, the moment the map comes in (60% up from the screen's foot),
    // never waiting on the scroll; there the trail is drawn on live behind the roll, frame by frame (.tm-stage.timed)
    const timed = !direct || innerWidth <= 640;
    // (Lenis, lib/scroll.js, eases the page's real scroll, so the scroll timeline follows it just as well)
    // where along the route (0..1) the line passes each stop: the nearest of 600 samples to the stop's position
    const L = trail.getTotalLength(), samples = Array.from({ length: 601 }, (_, i) => { const p = trail.getPointAtLength(L * i / 600); return [p.x, p.y]; });
    const along = ([x, y]) => { let best = 0, bd = Infinity; samples.forEach(([sx, sy], i) => { const d = (sx - x) ** 2 + (sy - y) ** 2; if (d < bd) { bd = d; best = i; } }); return best / 600; };
    const at = STOPS.map(st => along(lay.at[st.id])), hereAt = along(lay.at.here);
    // the map unrolls from its top left corner: the paper's edge, where it comes off the roll, is a straight line that
    // sweeps across toward the bottom right, turning a little as it goes until it lies along the crease of the folded
    // bottom right corner, where it stops. How far each checkpoint reaches (its bottom right corner, glyph and name tag
    // and score and all, in the map's own units), so it only shows on paper lying flat
    const vb = svg.viewBox.baseVal;
    const reach = stops.map((el, i) => {
      const [x, y] = lay.at[STOPS[i].id]; let x1 = 64, y1 = 0;
      el.querySelectorAll(".mk-hit,.mk-tag>rect,.mk-score>rect").forEach(r => {
        let dy = 0; for (let g = r.parentNode; g && g !== el; g = g.parentNode) dy += g.transform?.baseVal.consolidate()?.matrix.f || 0;
        const bb = r.getBBox(); x1 = Math.max(x1, bb.x + bb.width); y1 = Math.max(y1, dy + bb.y + bb.height);
      });
      return [x + x1 + 4 - vb.x, y + y1 + 4 - vb.y];
    });
    let last = -1, lastB = "";
    // the trail's own 9-on 8-off dashes as far as len along it, then one gap longer than the route
    const dashTo = len => { const n = Math.floor(len / 17), r = len - n * 17; return "9 8 ".repeat(n) + (Math.min(r, 9) || 0.001).toFixed(2) + " " + Math.ceil(L + 20); };
    // p: how much of the route is drawn; flat: where the flat paper ends (null: everywhere), as { c, s, v }: the line
    // of points whose x·c + y·s is v (in the map's own units, from its top left corner)
    const set = (p, flat = null) => {
      const key = flat ? `${flat.c.toFixed(4)} ${flat.v.toFixed(1)}` : "";
      if (Math.abs(p - last) < .0005 && key === lastB) return; last = p; lastB = key;
      // the drawn part is the trail's own 9-on 8-off dashes up to p, then one gap longer than the route: no mask, which
      // Safari would repaint into a buffer of its own on every scroll frame
      const len = L * Math.max(0, p);
      stops.forEach((el, i) => el.toggleAttribute("data-on", p >= at[i] - .002 && (!flat || reach[i][0] * flat.c + reach[i][1] * flat.s <= flat.v)));
      // (on a touch screen the trail is all there from the start: the boat and its tags wait for the paper to lie open)
      ends.forEach(el => el.toggleAttribute("data-on", p >= hereAt - .002 && !(direct && flat)));
      const dash = dashTo(len);
      if (dash !== trail.style.strokeDasharray) trail.style.strokeDasharray = dash;
      trail.style.visibility = len < .5 ? "hidden" : "";   // (nothing drawn yet: not even the round cap's dot)
    };
    // the line runs until the route first comes near the paper's edge, and never as far as the boat: the route's tail
    // runs under the folded corner, so it waits for the live map
    const pts0 = samples.map(([x, y]) => [x - vb.x, y - vb.y]);
    const reachAt = flat => {
      if (flat) for (let i = 0; i <= 600; i++) if (pts0[i][0] * flat.c + pts0[i][1] * flat.s > flat.v - 8) return Math.min(Math.max(0, i - 1) / 600, hereAt - .004);
      return hereAt - .004;
    };
    let live = true, want = 0, flat = null;
    // (cap: on the live map the route's tail is drawn on from where the paper left it)
    // (on a touch screen the trail is drawn whole, once: on paper the live one is hidden and the paper's copy shows)
    const trailSvg = trailRef.current, onPaper = on => { trailSvg.style.visibility = on ? "hidden" : ""; };
    const cap = { v: 1 }, draw = () => {
      // (sda: the live map is the paper, all drawn from the start, uncovered as it unrolls: nothing to change)
      if (sda) { onPaper(false); return set(1); }
      if (direct) { onPaper(!live); return set(1, live ? null : flat); }
      set(Math.min(want, live ? cap.v : reachAt(flat)), live ? null : flat);
    };
    set(0);
    // where the map's top is when the unroll and the trail start and end: they run all the way through the map's
    // coming into view, starting as its top comes onto the screen and done (the glide that follows the scroll
    // included) by the time 90% of the map is on screen; a map taller than the screen is done as it fills it
    const when = () => {
      const vh = innerHeight, h = svg.getBoundingClientRect().height, from = Math.round(vh * .97);
      return [`top ${from}px`, `top ${Math.round(Math.min(from - 200, Math.max(0, vh - .86 * h)))}px`];
    };
    // (unrolled by itself on a computer, the trail goes as far as the flat paper does: want stays 1)
    const ahead = timed && !direct, toWant = self => ahead ? 1 : self.progress;
    const st = ScrollTrigger.create({ trigger: svg, start: () => when()[0], end: () => when()[1], onUpdate: self => { want = toWant(self); draw(); }, onRefresh: self => { want = toWant(self); draw(); } });
    const box = rollRef.current;
    if (paperOk !== lay.vb || !box) return () => { st.kill(); showAll(); };

    // the glide to a new scroll position (styles.css, .tm-unroll: the same time and curve)
    const GLIDE = direct ? 0 : 450;
    const clip = box.querySelector(".tm-ur-clip"), cut = box.querySelector(".tm-ur-cut"), cover = box.querySelector(".tm-ur-cover"), win = box.querySelector(".tm-ur-win"), inner = box.querySelector(".tm-ur-in"), roll = box.querySelector(".tm-ur-roll"), sd = box.querySelector(".tm-ur-sd");
    const pic = box.querySelector(".tm-ur-box"), shadow = stage.querySelector(".tm-shadow"), tail = stage.querySelector(".tm-sd-tail");
    const lines = [...box.querySelectorAll(".tm-ur-ln")], caps = [...box.querySelectorAll(".tm-ur-end")], turns = caps.map(e => e.querySelector(".tm-ur-sp"));
    // the paper's outline, to measure the roll against: it is as long as the paper is wide where it lies
    const pts = []; lay.paper.match(/-?\d+(\.\d+)?/g).map(Number).forEach((n, i, a) => { if (i % 2) pts.push([a[i - 1] - vb.x, n - vb.y]); });
    // which way the paper's edge faces: level at first (the roll lies along the map's top edge, the whole width of it,
    // a rolled-up map), square to the crease at the end; it rolls down and only turns as it nears the folded corner
    // (by u^1.5: any later and its edge, turning, would sweep back over paper already lying open)
    const t0 = Math.PI / 2, t1 = Math.atan2(hinge.n[1], hinge.n[0]), turn = u => t0 + (t1 - t0) * Math.pow(u, 1.5);
    const top0 = Math.min(...pts.map(p => p[1]));
    const A = [hinge.A[0] - vb.x, hinge.A[1] - vb.y];
    stage.classList.toggle("direct", direct); stage.classList.toggle("sda", sda); stage.classList.toggle("timed", ahead);
    // (the paper's copy of the trail: drawn once, as far as the live one goes on paper)
    const copy = box.querySelector(".tm-ur-trail path"); if (copy) copy.style.strokeDasharray = dashTo(L);
    let target = -1, first = true, swap = 0, until = 0, raf = 0, W = 0, D = 0, k = 1, geo = "", s0 = 0, s1 = 0, L0 = 1, Ww = 0, Wh = 0;
    // the size of things, again whenever the map's size changes: the roll's width (--rd), where the shadow lies, where
    // the edge starts (s0) and stops (s1: just past the crease, its outline and all), the window's own size (big enough
    // to hold the whole map, turned), and the strip of shadow beyond the crease (.tm-sd-tail)
    const measure = () => {
      W = parseFloat(getComputedStyle(pic).width) || pic.offsetWidth; k = W / vb.width;
      // (in the page's own px, as the styles set from them: fit.js)
      const own = r => ({ left: toCss(r.left), top: toCss(r.top), right: toCss(r.right), bottom: toCss(r.bottom), width: toCss(r.width), height: toCss(r.height) });
      const sr = own(shadow.getBoundingClientRect()), mr = own(pic.getBoundingClientRect()), H = vb.height * k, diag = Math.hypot(W, H);
      const id = [W, sr.left - mr.left, sr.top - mr.top, sr.width, sr.height].map(v => v.toFixed(1)).join(" ");
      if (id === geo) return; geo = id;
      D = Math.round(Math.min(72, Math.max(46, W * .065))); box.style.setProperty("--rd", D + "px");
      // the outlines as thick as the map's own (2.2 of its units), on the ends too (drawn 100 units across)
      const line = 2.2 * k; box.style.setProperty("--sw", line.toFixed(2) + "px");
      // (the end's rim as thick as the map's outline; the paper's turns in it thinner)
      caps.forEach(e => {
        e.querySelector(".tm-ur-face ellipse").style.strokeWidth = (line * 100 / D).toFixed(2);
        e.querySelector(".tm-ur-sp path").style.strokeWidth = (line * 55 / D).toFixed(2);
      });
      Object.assign(sd.style, { left: sr.left - mr.left + "px", top: sr.top - mr.top + "px", width: sr.width + "px", height: sr.height + "px" });
      // (rolled up, the roll lies over the paper's top edge, a little of it standing above it)
      s0 = top0 * k + D * .35; s1 = (A[0] * hinge.n[0] + A[1] * hinge.n[1]) * k + 3; L0 = diag * .6; Ww = diag + 300; Wh = diag * 2 + 400;
      // the window is far bigger than the map (it turns): it shows only through the map and its shadow, so it never
      // reaches past the page's sides (a phone would zoom the whole page out to fit it)
      const cl = Math.min(0, sr.left - mr.left), ct = Math.min(0, sr.top - mr.top), cr = Math.max(W, sr.right - mr.left), cb = Math.max(H, sr.bottom - mr.top);
      Object.assign(clip.style, { left: cl + "px", top: ct + "px", width: cr - cl + "px", height: cb - ct + "px" });
      Object.assign(win.style, { width: Ww + "px", height: Wh + "px", left: -cl + "px", top: -ct + "px" });
      // (the cover: as big as the window, held where the window is; cut off just above the map, so it never hides the
      // treasure bar over it)
      const ctop = Math.max(ct, -8);
      Object.assign(cut.style, { left: cl + "px", top: ctop + "px", width: cr - cl + "px", height: cb - ctop + "px" });
      Object.assign(cover.style, { width: Ww + "px", height: Wh + "px", left: -cl + "px", top: -ctop + "px" });
      for (const el of [roll, ...lines]) { el.style.height = L0 + "px"; el.style.marginTop = -L0 / 2 + "px"; }
      if (tail) {
        // the half of the plane beyond the line the paper's edge stops on, in the shadow picture's own px
        const ox = mr.left - sr.left, oy = mr.top - sr.top, [nx, ny] = hinge.n, [ux, uy] = [-ny, nx], B = 4000;
        const q = [A[0] * k + nx * 3 + ox, A[1] * k + ny * 3 + oy], P = (a, b) => `${(q[0] + ux * a + nx * b).toFixed(2)}px ${(q[1] + uy * a + ny * b).toFixed(2)}px`;
        tail.style.clipPath = `polygon(${P(-B, 0)},${P(B, 0)},${P(B, B)},${P(-B, B)})`;
      }
    };
    // where the paper crosses the line { x·c + y·sn = s } (px): from v0 to v1 along the line
    const across = (s, c, sn) => {
      let v0 = Infinity, v1 = -Infinity;
      pts.forEach(([x0, y0], i) => {
        const [x1, y1] = pts[(i + 1) % pts.length], a = (x0 * c + y0 * sn) * k - s, b = (x1 * c + y1 * sn) * k - s;
        if (a * b > 0 || a === b) return;
        const t = a / (a - b), v = ((-x0 * sn + y0 * c) + t * ((-x1 * sn + y1 * c) - (-x0 * sn + y0 * c))) * k;
        v0 = Math.min(v0, v); v1 = Math.max(v1, v);
      });
      return v0 < v1 ? [v0, v1] : [0, 0];
    };
    // u (0..1): how far unrolled. The paper's edge (the window's edge, and the roll's middle) runs from near the top left
    // corner to the crease, turning as it goes; the roll thins as it goes (the paper left on it: its width goes with the
    // square root) and is as long as the paper is wide there, so it settles on the crease, the folded corner all that is
    // left of it. Window and picture turn and slide by exactly opposite amounts, so the picture always lies exactly
    // where the live map is
    const pose = u => {
      const t = turn(u), c = Math.cos(t), sn = Math.sin(t), ang = t.toFixed(5) + "rad";
      const s = s0 + u * (s1 - s0), th = Math.sqrt(Math.max(0, 1 - u)), a = s - Ww, r = th * D / 2;
      // (as long as the paper is wide all across the roll's thickness, not only along its middle: rolled up, over the
      // map's uneven top edge, it is the whole map wide)
      let v0 = Infinity, v1 = -Infinity;
      for (const d of [-1, -.5, 0, .5, 1]) { const [p0, p1] = across(Math.min(s + d * r, s1 - 4), c, sn); if (p1 > p0) { v0 = Math.min(v0, p0); v1 = Math.max(v1, p1); } }
      // (the ends stand a little past the paper's edges, so their round faces cover its corners too)
      const e = r * TILT;
      if (v1 > v0) { v0 -= e * .5; v1 += e * .5; } else v0 = v1 = 0;
      // (the ends lie inside those, their tips on them; the body runs between their middles; the turns in them go
      // round as a roll its size would, rolling that far)
      const vm = (v0 + v1) / 2, m = Math.max(0, v1 - v0 - 2 * e) / L0, spin = (s / (D / 2) * 180 / Math.PI).toFixed(1);
      return {
        win: `rotate(${ang}) translate(${a}px, ${-Wh / 2}px)`,
        inner: `translate(${-a}px, ${Wh / 2}px) rotate(-${ang})`,
        cover: `rotate(${ang}) translate(${s}px, ${-Wh / 2}px)`,
        roll: `rotate(${ang}) translate(${s}px, ${vm}px) scale(${th}, ${m})`,
        // (its outlines keep their width as it thins, until it is all but gone: then they go with it)
        lines: [-r, r].map(d => `rotate(${ang}) translate(${s + d}px, ${vm}px) scale(${Math.min(1, th * 6).toFixed(3)}, ${m})`),
        caps: [v0 + e, v1 - e].map(v => `rotate(${ang}) translate(${s}px, ${v}px) scale(${v1 > v0 ? th : 0})`),
        turn: `scaleY(${TILT}) rotate(${spin}deg)`
      };
    };
    // (where the flat paper ends at u: the line { x·c + y·s = v }, in the map's own units)
    const flatAt = u => {
      const t = turn(u), s = s0 + u * (s1 - s0), th = Math.sqrt(Math.max(0, 1 - u));
      return th < .02 ? null : { c: Math.cos(t), s: Math.sin(t), v: (s - th * D / 2) / k };
    };
    const put = u => {
      tail?.classList.toggle("on", u >= 1);
      // (rolled right up there is no flat paper beside the roll for its shadow to fall on: .tm-stage.rolled)
      stage.classList.toggle("rolled", u < .03);
      // (with the scroll moving the roll and uncovering the live map, there is nothing to do here; on a phone, where it
      // unrolls by itself, the same poses are set here, frame by frame)
      if (sda) {
        if (!timed) return;
        measure();
        const P = pose(u);
        cover.style.transform = P.cover; roll.style.transform = P.roll;
        lines.forEach((el, i) => { el.style.transform = P.lines[i]; });
        caps.forEach((el, i) => { el.style.transform = P.caps[i]; });
        turns.forEach(el => { el.style.transform = P.turn; });
        return;
      }
      // (on a computer the map is measured only when it is set up or changes size (update, below), not on every step of
      // the scroll: reading its place on the page there, after the frame's other scroll effects had written their
      // styles, made the browser lay the page out again in the middle of every frame; on a zoomed page (fit.js) the
      // reading also wavered by a fraction of a px as the page moved, and the map's window was sized again each time)
      if (direct) measure();
      const P = pose(u);
      win.style.transform = P.win; inner.style.transform = P.inner; roll.style.transform = P.roll;
      lines.forEach((el, i) => { el.style.transform = P.lines[i]; });
      caps.forEach((el, i) => { el.style.transform = P.caps[i]; });
      turns.forEach(el => { el.style.transform = P.turn; });
      if (direct || ahead) flat = flatAt(u);
    };
    // the roll and the cover tied to the scroll (sda): every pose from rolled up to open, between the scroll positions
    // the unroll runs between (the same ones as here), for the compositor to move them by; again whenever those or
    // the map's size change
    // (the range is put in the keyframes, over the page's whole scroll, rolled up before it and open after it: Chrome
    // takes px rangeStart/rangeEnd on a plain ScrollTimeline its own way, off from the start, and once such an
    // animation had run to its end it stayed there, open, however far the page went back up. So the page's scroll
    // length is part of the key, and the roll is tied again whenever the page grows or shrinks.)
    let anims = [], armed = "", ust = null;
    const arm = () => {
      if (!ust || !sda || timed) return;
      measure();
      const se = document.scrollingElement, max = se.scrollHeight - se.clientHeight;
      const key = `${geo} ${ust.start} ${ust.end} ${max}`;
      if (key === armed || !(ust.end > ust.start) || !(max > 0)) return;
      armed = key; anims.forEach(a => a.cancel()); anims = [];
      const r0 = Math.min(1, Math.max(0, ust.start / max)), r1 = Math.min(1, ust.end / max);
      // (if the page ends before the unroll does, it opens as far as the page lets it)
      const uEnd = Math.min(1, (max - ust.start) / (ust.end - ust.start));
      const N = 160, P = Array.from({ length: N + 1 }, (_, i) => pose(i / N * uEnd));
      const off = P.map((p, i) => r0 + (r1 - r0) * i / N);
      const tl = new ScrollTimeline({ source: se, axis: "block" });
      const tie = (el, f) => anims.push(el.animate([
        { transform: f(P[0]), offset: 0 },
        ...P.map((p, i) => ({ transform: f(p), offset: off[i] })),
        { transform: f(P[N]), offset: 1 }
      ], { timeline: tl, fill: "both", easing: "linear" }));
      tie(cover, p => p.cover); tie(roll, p => p.roll);
      lines.forEach((el, i) => tie(el, p => p.lines[i]));
      caps.forEach((el, i) => tie(el, p => p.caps[i]));
      turns.forEach(el => tie(el, p => p.turn));
    };
    // where the flat paper ends right now, read from the roll as it glides (so the trail keeps up with it)
    const track = () => {
      raf = 0;
      const tf = getComputedStyle(roll).transform;
      if (tf.startsWith("matrix(")) {
        const [a, b, , , e, f] = tf.slice(7, -1).split(",").map(Number), th = Math.hypot(a, b);
        if (th < .02) flat = null;
        else { const c = a / th, sn = b / th; flat = { c, s: sn, v: ((e * c + f * sn) - th * D / 2) / k }; }
      }
      if (!live) draw();
      if (performance.now() < until) raf = requestAnimationFrame(track);
    };
    const toLive = now => {
      if (live) return;
      live = true; stage.classList.remove("paper");
      gsap.killTweensOf(cap); cap.v = now ? 1 : reachAt(flat);
      if (!now) gsap.to(cap, { v: 1, duration: .3, ease: "power1.out", onUpdate: draw });
      draw();
    };
    const toPaper = () => { if (!live) return; live = false; gsap.killTweensOf(cap); stage.classList.add("paper"); draw(); };
    const glide = u => {
      if (u === target) return;
      target = u; clearTimeout(swap);
      if (u < 1) toPaper();
      put(u);
      const step = direct || ahead;
      if (step) { if (!live) draw(); }
      else { until = performance.now() + GLIDE + 50; if (!raf) raf = requestAnimationFrame(track); }
      // the live map takes over once the paper lies open
      if (u >= 1) { if (step) toLive(false); else swap = setTimeout(() => toLive(false), GLIDE + 60); }
    };
    // the first look (and a page opened partway down, or a new screen size): straight there, nothing glides
    const jump = u => {
      stage.classList.add("still"); clearTimeout(swap);
      target = u; put(u);
      void stage.offsetWidth; stage.classList.remove("still");
      if (sda) draw(); else track();
      if (u >= 1) toLive(true); else toPaper();
    };
    const update = (prog, refresh) => {
      const q = direct || ahead ? 4000 : 240, u = Math.round(prog * q) / q;
      if (sda && refresh) arm();
      const was = W;
      if (first || refresh) measure();
      // (a re-measure that changed nothing on the map, after the page grew elsewhere, lets a glide carry on)
      if (first || (refresh && W !== was)) { first = false; jump(u); return; }
      glide(u);
    };
    const now = { u: 0 };
    // (all the way: 1.8s, on a computer's bigger map 2.2s; from partway, that much less)
    const rollTo = open => gsap.to(now, { u: open ? 1 : 0, duration: (ahead ? .5 : .4) + (ahead ? 1.7 : 1.4) * Math.abs((open ? 1 : 0) - now.u), ease: "power2.inOut", overwrite: true, onUpdate: () => update(now.u) });
    ust = timed
      ? ScrollTrigger.create({ trigger: svg, start: () => `top ${Math.round(innerHeight * .6)}px`, end: "max", onToggle: self => rollTo(self.isActive), onRefresh: () => { if (!first) update(now.u, true); } })
      : ScrollTrigger.create({ trigger: svg, start: () => when()[0], end: () => when()[1], onUpdate: self => update(self.progress), onRefresh: self => update(self.progress, true) });
    if (timed && first) { now.u = svg.getBoundingClientRect().top <= innerHeight * .6 ? 1 : 0; update(now.u); }
    if (sda) arm();
    // (the page's length changes as its sections settle: the roll is tied to the scroll again then)
    const grow = sda && !timed ? new ResizeObserver(() => arm()) : null;
    grow?.observe(document.body);
    if (first) update(ust.progress);
    return () => {
      grow?.disconnect(); gsap.killTweensOf(now); st.kill(); ust.kill(); clearTimeout(swap); anims.forEach(a => a.cancel()); cancelAnimationFrame(raf); gsap.killTweensOf(cap);
      stage.classList.remove("paper", "still", "direct", "sda", "timed", "rolled"); tail?.classList.remove("on"); onPaper(false);
      showAll();
    };
  }, [lay, paperOk, hinge]);
  const open = (s, e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setSel({ ...s, ox: e.clientX || r.left + r.width / 2, oy: e.clientY || r.top + r.height / 2 }); setHot("");
    setSeen(v => v.includes(s.id) ? v : [...v, s.id]);
  };
  const path = route([...STOPS.map(s => lay.at[s.id]), lay.at.here, lay.end]);
  const [hx, hy] = lay.at.here, c = lay.curl;
  const done = seen.filter(id => ALL.some(s => s.id === id)).length;
  return (
    <section className="section" id="work" data-component="Work">
      <div className="wrap">
        <div className="section-head">
          <h2>Work that shipped</h2>
          <p>My journey so far, as a treasure map. Each company is a checkpoint and each project a mini checkpoint with the treasure it found. There's no X on this map yet: the trail keeps going.</p>
        </div>
        <div className={"tmap" + (go ? " go" : "")} ref={ref}>
          <div className="qbar">
            <div className="qcard">
              <span className="qc-ic" aria-hidden="true"><b>!</b></span>
              <span className="qc-tx"><b>Treasure hunt</b><span>Tap a checkpoint with a <i className="qc-bang" aria-label="yellow exclamation marker">!</i> to dig up its story</span></span>
            </div>
            <div className={"qprog" + (done >= ALL.length ? " done" : "")} role="status" aria-label={`${done} of ${ALL.length} treasures found`}>
              <span className="qp-lbl">{done >= ALL.length ? "All treasure found! 🏆" : "Treasures found"}</span>
              <span className="qp-coins" aria-hidden="true">{ALL.map(x => <i key={x.id} className={seen.includes(x.id) ? "on" : undefined} title={x.label.replace("\n", " ")} />)}</span>
              <span className="qp-n">{done}/{ALL.length}</span>
            </div>
          </div>
          {/* the map's soft shadow is a picture drawn once (MapShadow), and the dark theme's dimming a plain tint, instead
              of CSS filters on the map: a filter made the browser recompute the whole map's shadow every time anything
              on it moved, and a blurred layer had to be redrawn each time a fast scroll brought it back on screen */}
          <div className="tm-stage" ref={stageRef}>
            <MapShadow vb={lay.vb} paper={lay.paper} mapRef={mapRef} />
            {!reduceMotion && <img className="tm-sd-tail" alt="" aria-hidden="true" />}
            {/* the paper the map unrolls from, under the live map (styles.css, .tm-unroll) */}
            {!reduceMotion && <Unroll boxRef={rollRef} vb={lay.vb} path={path} paper={lay.paper} />}
            <img ref={bakeRef} className="tm-bake" alt="" aria-hidden="true" />
            <svg ref={mapRef} viewBox={lay.vb} className="tm-svg tm-base" aria-hidden="true">
              <defs>
                <radialGradient id="tm-paper" cx="50%" cy="48%" r="62%"><stop offset="0" stopColor="#FFF9E8" /><stop offset=".62" stopColor="#FBEFD2" /><stop offset="1" stopColor="#E9C88F" /></radialGradient>
                <clipPath id="tm-clip"><path d={lay.paper} /></clipPath>
                {/* soft-edged patches are gradients, not blur filters: Safari re-runs an SVG blur in software every time the
                    map repaints around it, and the scroll-drawn trail repaints the map on every frame */}
                <radialGradient id="tm-soft-patch"><stop offset=".6" stopColor="#9CCF7A" /><stop offset=".8" stopColor="#9CCF7A" stopOpacity=".5" /><stop offset=".9" stopColor="#9CCF7A" stopOpacity=".12" /><stop offset="1" stopColor="#9CCF7A" stopOpacity="0" /></radialGradient>
                <radialGradient id="tm-soft-mtn"><stop offset=".4" stopColor="#8D8C96" /><stop offset=".7" stopColor="#8D8C96" stopOpacity=".5" /><stop offset=".85" stopColor="#8D8C96" stopOpacity=".12" /><stop offset="1" stopColor="#8D8C96" stopOpacity="0" /></radialGradient>
              </defs>
              <path d={lay.paper} className="tm-paper" />
              <g clipPath="url(#tm-clip)"><Scene sc={lay.scene} /></g>
            </svg>
            {/* everything that changes as you scroll (the trail drawing itself, the checkpoints dropping in, the boat) is
                a second drawing stacked on the paper, on a layer of its own: changing it never repaints the scenery
                underneath, which Safari otherwise redrew on every frame of the scroll */}
            {/* the trail on a layer of its own, holding nothing else: drawing it further as you scroll repaints one dashed
                line, not the checkpoints, labels and folded corner around it */}
            <svg ref={trailRef} viewBox={lay.vb} className="tm-svg tm-trail-l" aria-hidden="true"><path d={path} className="tm-trail" /></svg>
            {/* the folded corner, the paper's outline and the rolled edge, as a picture (useBakedScene), over the trail */}
            <img ref={overRef} className="tm-over" alt="" aria-hidden="true" />
            <svg ref={topRef} viewBox={lay.vb} className="tm-svg tm-top" role="group" aria-label="Career treasure map">
              {/* the trail runs on under the folded corner: no X yet */}
              <linearGradient id="tm-fold-g" gradientUnits="userSpaceOnUse" x1={lay.foldG[0]} y1={lay.foldG[1]} x2={lay.foldG[2]} y2={lay.foldG[3]}><stop offset="0" stopColor="#B98F55" /><stop offset=".18" stopColor="#E6C88F" /><stop offset=".55" stopColor="#FFF3D6" /><stop offset=".85" stopColor="#F7E2B4" /><stop offset="1" stopColor="#E2C182" /></linearGradient>
              <FoldShadow fold={lay.fold} />
              <path d={lay.fold} className="tm-fold" />
              <g className="tm-cont" transform={`translate(${lay.cont[0]} ${lay.cont[1]})`}><text>the journey continues…</text></g>
              {/* you are here: the boat */}
              <g className="tm-boat" transform={`translate(${hx} ${hy})`} aria-hidden="true">
                <g className="tm-boat-b"><path className="hull" d="M-26 -4 Q0 16 26 -4 L20 -11 H-20 Z" /><path className="seat" d="M-8 -11 V-2 M8 -11 V-2" />
                  <path className="pin" d="M0 -22 C-9 -32 -10 -37 -10 -41 A10 10 0 0 1 10 -41 C10 -37 9 -32 0 -22 Z" /><circle cy="-41" r="3.6" className="pin-h" /></g>
              </g>
              <g className="tm-here" transform={`translate(${lay.tagHere[0]} ${lay.tagHere[1]})`}><rect x="-50" y="-11" width="100" height="22" rx="11" /><circle cx="-38" r="3.5" /><text x="6" y="4">You are here</text></g>
              <path d={lay.paper} className="tm-edge" />
              {/* rolled-up top edge: a tube that tapers into the paper, with the spiral end showing */}
              <linearGradient id="tm-roll-g" gradientUnits="userSpaceOnUse" x1={c.g[0]} y1={c.g[1]} x2={c.g[2]} y2={c.g[3]}><stop offset="0" stopColor="#F9E3B4" /><stop offset=".35" stopColor="#F3D29A" /><stop offset=".75" stopColor="#D9AC66" /><stop offset="1" stopColor="#B98845" /></linearGradient>
              <path d={c.wedge} className="tm-roll" />
              <ellipse cx={c.x} cy={c.y} rx={c.rx} ry={c.ry} className="tm-roll-end" />
              <path d={`M${c.x + c.rx * .5} ${c.y} a${c.rx * .5} ${c.ry * .5} 0 1 0 ${-c.rx * .5} ${c.ry * .5} a${c.rx * .3} ${c.ry * .3} 0 1 1 ${-c.rx * .1} ${-c.ry * .55}`} className="tm-spiral" />
              {STOPS.map((s, k) => <Stop key={s.id} s={s} x={lay.at[s.id][0]} y={lay.at[s.id][1]} i={k} seen={seen.includes(s.id)} open={open} hot={hot} setHot={setHot} />)}
            </svg>
            <svg viewBox={lay.vb} className="tm-svg tm-dim" aria-hidden="true"><path d={lay.paper} /></svg>
          </div>
        </div>
      </div>
      {sel && <Chest s={sel} onClose={() => setSel(null)} />}
    </section>
  );
}
