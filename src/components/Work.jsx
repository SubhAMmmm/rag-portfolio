import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { WORK } from "../lib/data.js";
import { reduceMotion } from "../lib/ui.jsx";
import { blip } from "../lib/sound.js";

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
const SIDE = [
  { id: "s1", kind: "side", label: "Side quest: GitOps",
    d: { eyebrow: "Side quest", title: "GitOps CI/CD pipeline on AWS", body: "Containerized with Docker and paired Jenkins CI with Argo CD GitOps across segregated Kubernetes namespaces, so cluster state reconciles from Git with no manual kubectl steps.", found: "Cluster state reconciles straight from Git", stack: ["Jenkins", "Argo CD", "Docker", "Kubernetes", "AWS"] } },
  { id: "s2", kind: "side", label: "Side quest: ML",
    d: { eyebrow: "Side quest", title: "Lead conversion prediction model", body: "A logistic-regression model in Python with data preprocessing and feature selection, evaluated on precision, recall and ROC-AUC to sharpen sales targeting.", found: "Sharper sales targeting", stack: ["Python", "scikit-learn", "Logistic regression"] } }
];
const ALL = [...STOPS, ...SIDE];

const L = {
  wide: {
    vb: "0 0 1000 680", end: [906, 598],
    paper: "M46 72 L515 44 L532 70 L550 40 L975 32 L966 182 L992 198 L962 214 L972 562 L884 654 L752 650 L738 630 L722 654 L26 644 L36 424 L10 408 L36 394 Z",
    fold: "M972 562 Q920 578 878 563 Q894 612 884 654 Z", foldG: [926, 610, 878, 563],
    curl: { x: 46, y: 86, rx: 20, ry: 23, wedge: "M46 63 Q210 32 364 53 Q210 64 46 109 Z", g: [200, 40, 200, 84] },
    at: { soa: [120, 525], bsc: [160, 245], w0: [372, 150], w1: [590, 225], w2: [800, 205], w3: [590, 452], here: [712, 520], s1: [300, 560], s2: [106, 392] },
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
    at: { soa: [110, 160], bsc: [282, 362], w0: [124, 490], w1: [300, 620], w2: [120, 760], w3: [302, 885], here: [170, 1010], s1: [314, 100], s2: [326, 192] },
    tagHere: [268, 1012], cont: [302, 1066],
    scene: {
      river: null, cliff: null,
      lake: "M10 1120 C20 1010 60 975 140 980 C220 985 270 960 330 950 C400 940 430 1020 430 1120 Z",
      forests: [[332, 470, .8], [86, 890, .7]], mountains: [[126, 625, .7]], palms: [], compass: [368, 778, 22],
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
    <ellipse className="patch" rx="74" ry="44" cy="8" />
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
    <ellipse className="mtn-base" rx="92" ry="16" cy="30" />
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
      onMouseEnter={() => setHot(s.id)} onMouseLeave={() => setHot("")} onFocus={() => setHot(s.id)} onBlur={() => setHot("")}>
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
    h.style.overflow = "hidden"; b.style.overflow = "hidden"; if (sw > 0) b.style.paddingRight = sw + "px";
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
      style={{ "--ox": (s.ox || innerWidth / 2) + "px", "--oy": (s.oy || innerHeight / 2) + "px" }}>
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

export default function Work() {
  const tall = useTall(), lay = tall ? L.tall : L.wide;
  const [go, setGo] = useState(false), [sel, setSel] = useState(null), [hot, setHot] = useState("");
  // the hunt starts fresh on every visit (every stop back to "!"); the old saved progress is cleared once
  const [seen, setSeen] = useState([]);
  useEffect(() => { try { localStorage.removeItem("map-seen"); } catch { /* private mode */ } }, []);
  const ref = useRef(null);
  useEffect(() => {
    if (reduceMotion) { setGo(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setGo(true); io.disconnect(); } }, { threshold: .2 });
    io.observe(ref.current); return () => io.disconnect();
  }, []);
  const open = (s, e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setSel({ ...s, ox: e.clientX || r.left + r.width / 2, oy: e.clientY || r.top + r.height / 2 }); setHot("");
    setSeen(v => v.includes(s.id) ? v : [...v, s.id]);
  };
  const path = route([...STOPS.map(s => lay.at[s.id]), lay.at.here, lay.end]);
  const side = SIDE.map(s => { const a = lay.at.soa, b = lay.at[s.id]; return `M${a[0]},${a[1]} Q${(a[0] + b[0]) / 2 + (tall ? 0 : 30)},${(a[1] + b[1]) / 2 + (tall ? 30 : 0)} ${b[0]},${b[1]}`; });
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
          <svg viewBox={lay.vb} className="tm-svg" role="group" aria-label="Career treasure map">
            <defs>
              <radialGradient id="tm-paper" cx="50%" cy="48%" r="62%"><stop offset="0" stopColor="#FFF9E8" /><stop offset=".62" stopColor="#FBEFD2" /><stop offset="1" stopColor="#E9C88F" /></radialGradient>
              <clipPath id="tm-clip"><path d={lay.paper} /></clipPath>
              <filter id="tm-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7" /></filter>
              <mask id="tm-reveal" maskUnits="userSpaceOnUse"><path d={path} pathLength="1" className="tm-draw" /></mask>
            </defs>
            <path d={lay.paper} className="tm-paper" />
            <g clipPath="url(#tm-clip)"><Scene sc={lay.scene} /></g>
            {/* rolled-up corner */}
            {side.map((d, k) => <path key={k} d={d} className="tm-side" />)}
            <path d={path} className="tm-trail" mask="url(#tm-reveal)" />
            {/* the trail runs on under the folded corner: no X yet */}
            <linearGradient id="tm-fold-g" gradientUnits="userSpaceOnUse" x1={lay.foldG[0]} y1={lay.foldG[1]} x2={lay.foldG[2]} y2={lay.foldG[3]}><stop offset="0" stopColor="#B98F55" /><stop offset=".18" stopColor="#E6C88F" /><stop offset=".55" stopColor="#FFF3D6" /><stop offset=".85" stopColor="#F7E2B4" /><stop offset="1" stopColor="#E2C182" /></linearGradient>
            <path d={lay.fold} className="tm-fold-sh" />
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
            {SIDE.map((s, k) => <Stop key={s.id} s={s} x={lay.at[s.id][0]} y={lay.at[s.id][1]} i={1.4 + k * .35} seen={seen.includes(s.id)} open={open} hot={hot} setHot={setHot} />)}
            {STOPS.map((s, k) => <Stop key={s.id} s={s} x={lay.at[s.id][0]} y={lay.at[s.id][1]} i={k} seen={seen.includes(s.id)} open={open} hot={hot} setHot={setHot} />)}
          </svg>
        </div>
      </div>
      {sel && <Chest s={sel} onClose={() => setSel(null)} />}
    </section>
  );
}
