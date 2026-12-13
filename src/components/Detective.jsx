import React, { useCallback, useEffect, useRef, useState } from "react";
import { blip, setSound, soundOn } from "../lib/sound.js";
import { copyText, useToast } from "../lib/ui.jsx";
import * as D from "../lib/cases.js";

/* 3AM DETECTIVE: PizzaPlz is down at 3am and you're the on-call detective. Flip clue cards (each costs downtime),
   accuse one of three suspects, show the clue that proves it, pick the fix. The cases live in lib/cases.js. */

const money = n => "$" + Math.round(n).toLocaleString("en-US");
const fmtV = (v, u) => (u === "$" ? "$" + v.toLocaleString("en-US") : v.toLocaleString("en-US") + (u === "k" ? "k" : u));
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const Stars = ({ n, big }) => <span className={"dt-stars" + (big ? " big" : "")} aria-label={`${n} of 3 stars`}>{[0, 1, 2].map(i => <i key={i} className={i < n ? "on" : ""} style={big ? { animationDelay: 500 + i * 220 + "ms" } : undefined}>★</i>)}</span>;
const chord = (fs, gap = 80, len = .12) => fs.forEach((f, i) => setTimeout(() => blip(f, .06, len), i * gap));

// ---------- clue bodies ----------
function Graph({ c }) {
  const W = 220, H = 84, pad = 6, top = 12, bottom = 68, n = c.series.length, max = c.max || Math.max(...c.series);
  const X = i => pad + (i / (n - 1)) * (W - pad * 2), Y = v => bottom - (Math.min(v, max) / max) * (bottom - top);
  const pts = c.series.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  const last = c.series[n - 1];
  return (
    <svg className="dt-graph" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${c.title}: ${fmtV(c.series[0], c.unit)} going to ${fmtV(last, c.unit)}`}>
      {c.danger != null && <><rect x={pad} y={top} width={W - pad * 2} height={Y(c.danger) - top} className="dt-danger" /><text x={W - pad - 3} y={top + 9} textAnchor="end" className="dt-dl">DANGER</text></>}
      <line x1={pad} y1={bottom} x2={W - pad} y2={bottom} className="dt-axis" />
      {c.mark && <g className="dt-mark"><line x1={X(c.mark.i)} y1={top - 6} x2={X(c.mark.i)} y2={bottom} /><text x={X(c.mark.i) - 3} y={top + 2} textAnchor="end">{c.mark.text}</text></g>}
      <polygon points={`${X(0)},${bottom} ${pts} ${X(n - 1)},${bottom}`} className="dt-area" />
      <polyline points={pts} className="dt-line" />
      <circle cx={X(n - 1)} cy={Y(last)} r="3.6" className="dt-dot" />
      <text x={pad} y={H - 2} className="dt-xl">{c.x[0]}</text>
      <text x={W - pad} y={H - 2} textAnchor="end" className="dt-xl">{c.x[1]}</text>
    </svg>
  );
}
function ClueBody({ c }) {
  switch (c.kind) {
    case "graph": return <Graph c={c} />;
    case "log": return <ul className="dt-log">{c.lines.map(([t, l, m, hot], i) => <li key={i} className={hot ? "hot" : undefined}><time>{t}</time><b className={l.toLowerCase()}>{l}</b><span>{m}</span></li>)}</ul>;
    case "diff": return <div className="dt-diff"><small>{c.file}</small>{c.lines.map(([s, t, hot], i) => <code key={i} className={(s === "+" ? "add" : s === "-" ? "del" : "ctx") + (hot ? " hot" : "")}><i>{s}</i>{t}</code>)}</div>;
    case "table": return <dl className="dt-table">{c.rows.map(([k, v, hot], i) => <div key={i} className={hot ? "hot" : undefined}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
    case "chat": return <div className="dt-chat">{c.msgs.map(([who, t, hot], i) => <p key={i} className={hot ? "hot" : undefined}><b>{who}</b>{t}</p>)}</div>;
    case "status": return <ul className="dt-status">{c.rows.map(([k, ok], i) => <li key={i} className={ok ? "ok" : "bad"}><i>{ok ? "✓" : "✕"}</i>{k}</li>)}</ul>;
    case "browser": return <div className="dt-browser"><div className="dt-url"><i>⚠</i><s>https://</s>{c.url.replace("https://", "")}</div><div className="dt-warn"><b>⚠ Your connection is not private</b><code>{c.err}</code></div></div>;
    default: return null;
  }
}
function Clue({ c, open, onOpen }) {
  if (!open) return (
    <button type="button" className="dt-clue" onClick={onOpen} aria-label={`Flip clue: ${c.title}, costs ${D.COST.flip} minutes`}>
      <span className="dt-pin" aria-hidden="true" />
      <span className="dt-ci" aria-hidden="true">{c.icon}</span>
      <b>{c.title}</b>
      <em>FLIP · +{D.COST.flip} min</em>
    </button>
  );
  return (
    <article className={"dt-clue open k-" + c.kind}>
      <span className="dt-pin" aria-hidden="true" />
      <header><span aria-hidden="true">{c.icon}</span><b>{c.title}</b>{c.kind === "graph" && <em>now {fmtV(c.series[c.series.length - 1], c.unit)}</em>}</header>
      <ClueBody c={c} />
    </article>
  );
}

export default function Detective() {
  const toast = useToast();
  const box = useRef(null), vis = useRef(true);
  const [prog, setProg] = useState(D.loadProgress);
  const [phase, setPhase] = useState("files");    // files | call | board | closed
  const [ci, setCi] = useState(0);
  const [run, setRun] = useState(null);
  const [sheet, setSheet] = useState(null);        // null | accuse | proof | fix
  const [tweets, setTweets] = useState([]);
  const [bump, setBump] = useState(null);
  const [sound, setSoundUi] = useState(soundOn);
  const c = D.CASES[ci];

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { vis.current = e.isIntersecting; }, { threshold: .15 });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => { if (import.meta.env.DEV) window.__dt = { run, c, phase, sheet }; });

  const dock = useRef(null);
  // a choice sheet opens under the clues: bring it fully into view
  useEffect(() => {
    if (!sheet || !dock.current) return;
    const t = setTimeout(() => { const r = dock.current.getBoundingClientRect(), over = r.bottom - innerHeight + 16; if (over > 0) scrollTo({ top: scrollY + over, behavior: "smooth" }); }, 60);
    return () => clearTimeout(t);
  }, [sheet]);
  const top = () => { const r = box.current.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * .4) scrollTo({ top: scrollY + r.top - 80, behavior: "smooth" }); };
  const cost = useCallback((n, why) => { setRun(r => ({ ...r, min: r.min + n })); setBump({ n, why, k: Date.now() }); }, []);

  const open = i => {
    const p = D.CASES[i];
    setCi(i); setSheet(null); setTweets([]); setBump(null);
    setRun({ min: p.start, flipped: [], cleared: [], said: {}, hint: false, accused: false, wrongFix: [], wrongProof: [], fixes: shuffle(p.fixes), sus: shuffle(Object.keys(p.suspects)) });
    setPhase("call"); top();
    [0, 1, 2].forEach(k => setTimeout(() => { blip(880, .05, .07); setTimeout(() => blip(660, .05, .07), 110); }, k * 380));
  };
  const take = () => { setPhase("board"); blip(520, .05, .08); };

  // the outage clock and the angry tweets run while you investigate (and only while the game is on screen)
  useEffect(() => {
    if (phase !== "board") return;
    const t = setInterval(() => { if (vis.current && !document.hidden) setRun(r => ({ ...r, min: r.min + D.COST.tick })); }, D.TICK_MS);
    let n = Math.floor(Math.random() * D.TWEETS.length);
    const tw = setInterval(() => {
      if (!vis.current || document.hidden) return;
      const id = Date.now();
      setTweets(ts => [...ts.slice(-1), { id, text: D.TWEETS[n++ % D.TWEETS.length], likes: 20 + Math.floor(Math.random() * 900) }]);
      blip(1700, .02, .04);
    }, 9000);
    return () => { clearInterval(t); clearInterval(tw); };
  }, [phase]);

  const flip = id => {
    if (run.flipped.includes(id)) return;
    setRun(r => ({ ...r, flipped: [...r.flipped, id] })); cost(D.COST.flip, "clue");
    blip(420, .04, .05); setTimeout(() => blip(640, .04, .06), 70);
  };
  const duck = () => { if (run.hint) return; setRun(r => ({ ...r, hint: true })); cost(D.COST.hint, "hint"); chord([700, 560], 120, .08); };

  const accuse = id => {
    if (id !== c.culprit) {
      setRun(r => ({ ...r, cleared: [...r.cleared, id], said: { ...r.said, [id]: c.suspects[id].deny } }));
      cost(D.COST.accuse, "wrong"); setSheet(null); blip(140, .1, .25);
      return;
    }
    setRun(r => ({ ...r, accused: true })); setSheet("proof"); chord([523, 659]);
  };
  const prove = id => {
    if (!c.proof.includes(id)) { setRun(r => ({ ...r, wrongProof: [...r.wrongProof, id] })); cost(D.COST.proof, "wrong"); blip(140, .1, .25); return; }
    setRun(r => ({ ...r, proved: id })); setSheet("fix"); chord([523, 659, 784]);
  };
  const fix = f => {
    if (!f.ok) { setRun(r => ({ ...r, wrongFix: [...r.wrongFix, f.t] })); cost(D.COST.fix, "wrong"); blip(140, .1, .25); return; }
    setSheet(null); setPhase("closed"); top();
    const stars = D.starsFor(run.min);
    setProg(p => { const q = { ...p, [c.id]: Math.max(p[c.id] || 0, stars) }; D.saveProgress(q); return q; });
    setTimeout(() => blip(70, .2, .4), 250);
    setTimeout(() => chord([523, 659, 784, 1047], 90, .16), 600);
  };

  const total = D.totalStars(prog);
  const share = async () => toast((await copyText(`🕵️ I’m a ${D.rankOf(total)} in 3AM DETECTIVE: ${total}/${D.CASES.length * 3} ★ solving outages at PizzaPlz. Your turn: ${location.origin}/#prod`)) ? "Copied, paste it anywhere" : "Couldn’t copy");

  // ---------- screens ----------
  const files = (
    <div className="dt-files">
      <div className="dt-head">
        <span className="dt-tag">Chaos Lab · Mystery</span>
        <h3 className="dt-logo">3AM DETECTIVE</h3>
        <p className="dt-sub">{D.APP} 🍕 keeps crashing at 3am. You’re on call. Find out <b>who</b> broke it, and fix it before the city goes hungry.</p>
        <ol className="dt-how">
          <li><b>🗂️</b>Flip clues<small>each costs time</small></li>
          <li><b>👉</b>Accuse &amp; prove it</li>
          <li><b>🔧</b>Pick the fix</li>
        </ol>
      </div>
      <div className="dt-rank"><span>⭐ {total}/{D.CASES.length * 3}</span><b>{D.rankOf(total)}</b>
        <button type="button" className="dt-sq" onClick={() => { setSoundUi(setSound(!sound)); if (!sound) blip(880, .06, .08); }} aria-pressed={sound} aria-label={sound ? "Turn sound off" : "Turn sound on"}>{sound ? "🔊" : "🔇"}</button>
      </div>
      <div className="dt-folders">
        {D.CASES.map((k, i) => {
          const ok = D.unlocked(prog, i), s = prog[k.id] || 0;
          return (
            <button key={k.id} type="button" className={"dt-folder" + (ok ? "" : " locked") + (s ? " done" : "")} disabled={!ok} onClick={() => open(i)} style={{ "--r": ((i * 37) % 5 - 2) * .5 + "deg" }}>
              <span className="dt-ftab">CASE #{i + 1}</span>
              <b>{ok ? k.title : "Top secret"}</b>
              {ok ? (s ? <Stars n={s} /> : <em>NEW</em>) : <em>🔒 solve #{i} first</em>}
              {s > 0 && <span className="dt-fstamp">SOLVED</span>}
            </button>
          );
        })}
      </div>
    </div>
  );

  const call = (
    <div className="dt-call">
      <div className="dt-pager" aria-hidden="true">
        <span className="dt-pscreen"><small>📟 PAGER · {D.clockAt(0)} AM</small><b>PROD IS DOWN</b><small>{D.APP}.com · {run?.min} min</small></span>
      </div>
      <p className="dt-case">CASE #{ci + 1}</p>
      <h3 className="dt-title">{c.title}</h3>
      <p className="dt-symptom">“{c.symptom}”</p>
      <button type="button" className="dt-go" onClick={take} autoFocus>🕵️ Take the case</button>
    </div>
  );

  const board = run && (
    <div className="dt-board">
      <div className="dt-top">
        <div className="dt-ttl"><small>CASE #{ci + 1}</small><b>{c.title}</b></div>
        <div className="dt-meter" aria-live="off">
          <span className="dt-clock">🕒 {D.clockAt(run.min)}</span>
          <span className={"dt-down" + (run.min > D.PAR.two ? " bad" : run.min > D.PAR.three ? " mid" : "")}><b>{run.min}</b> min down</span>
          <span className="dt-cash">💸 {money(run.min * c.rate)}</span>
          {bump && <span className={"dt-bump " + bump.why} key={bump.k}>+{bump.n} min</span>}
        </div>
      </div>

      <h4 className="dt-h">Suspects</h4>
      <div className="dt-sus-row">
        {run.sus.map(id => {
          const p = D.CAST[id], cleared = run.cleared.includes(id), line = run.said[id] || c.suspects[id].line;
          return (
            <div key={id} className={"dt-sus" + (cleared ? " cleared" : "")} style={{ "--sc": p.color }}>
              <span className="dt-face" aria-hidden="true">{p.face}</span>
              <div className="dt-who"><b>{p.name}</b><small>{p.role}</small></div>
              <p className="dt-say" key={line}>{line}</p>
              {cleared && <span className="dt-alibi" aria-label="cleared">ALIBI ✓</span>}
            </div>
          );
        })}
      </div>

      <h4 className="dt-h">Clues <small>{run.flipped.length}/5 flipped</small></h4>
      <div className="dt-clues">
        {c.clues.map(k => <Clue key={k.id} c={k} open={run.flipped.includes(k.id)} onOpen={() => flip(k.id)} />)}
      </div>

      <div className="dt-dock" ref={dock}>
        {bump && <span className={"dt-bump " + bump.why} key={"d" + bump.k} aria-hidden="true">+{bump.n} min</span>}
        <div className="dt-tweets" aria-hidden="true">
          {tweets.map(t => <div key={t.id} className="dt-tweet" onAnimationEnd={e => { if (e.animationName === "dt-tweet") setTweets(ts => ts.filter(x => x.id !== t.id)); }}><b>😡 @hungry_{t.id % 997}</b>{t.text}<small>♥ {t.likes}</small></div>)}
        </div>
        {run.hint && !sheet && <p className="dt-duck-say"><b>🦆</b>Quack. {c.hint}</p>}
        {sheet === "accuse" && (
          <div className="dt-sheet" role="dialog" aria-label="Who did it?">
            <h4>Who did it? <small>wrong guess +{D.COST.accuse} min</small></h4>
            <div className="dt-pick">
              {run.sus.map(id => { const p = D.CAST[id], cl = run.cleared.includes(id); return (
                <button key={id} type="button" disabled={cl} onClick={() => accuse(id)} style={{ "--sc": p.color }}><span>{p.face}</span><b>{p.name}</b>{cl && <small>has an alibi</small>}</button>
              ); })}
            </div>
            <button type="button" className="dt-link" onClick={() => setSheet(null)}>← keep investigating</button>
          </div>
        )}
        {sheet === "proof" && (
          <div className="dt-sheet" role="dialog" aria-label="Show the proof">
            <h4><span className="dt-gotcha">GOTCHA!</span> Now prove it was {D.CAST[c.culprit].name}. <small>Which clue?</small></h4>
            <div className="dt-pick list">
              {c.clues.filter(k => run.flipped.includes(k.id)).map(k => { const bad = run.wrongProof.includes(k.id); return (
                <button key={k.id} type="button" disabled={bad} className={bad ? "nope" : undefined} onClick={() => prove(k.id)}><span>{k.icon}</span><b>{k.title}</b>{bad && <small>doesn’t prove it</small>}</button>
              ); })}
            </div>
            <button type="button" className="dt-link" onClick={() => setSheet(null)}>🔍 flip more clues first</button>
          </div>
        )}
        {sheet === "fix" && (
          <div className="dt-sheet" role="dialog" aria-label="Pick the fix">
            <h4>🔧 Case cracked! Now fix it, fast.</h4>
            <div className="dt-pick list">
              {run.fixes.map(f => { const bad = run.wrongFix.includes(f.t); return (
                <button key={f.t} type="button" disabled={bad} className={bad ? "nope" : undefined} onClick={() => fix(f)}><b>{f.t}</b>{bad && <small>{f.why}</small>}</button>
              ); })}
            </div>
          </div>
        )}
        {!sheet && (
          <div className="dt-bar">
            <button type="button" className="dt-duck" disabled={run.hint} onClick={duck}>🦆 <span>{run.hint ? "Duck says…" : <>Ask the duck <small>+{D.COST.hint} min</small></>}</span></button>
            {run.accused
              ? <button type="button" className="dt-accuse" onClick={() => setSheet("proof")}>🔎 Show the proof</button>
              : <button type="button" className="dt-accuse" disabled={run.flipped.length < 2} onClick={() => { setSheet("accuse"); blip(300, .05, .08); }}>{run.flipped.length < 2 ? `Flip ${2 - run.flipped.length} more clue${run.flipped.length === 1 ? "" : "s"}` : "👉 ACCUSE!"}</button>}
          </div>
        )}
      </div>

    </div>
  );

  const closed = run && (() => {
    const stars = D.starsFor(run.min), p = D.CAST[c.culprit], next = ci + 1 < D.CASES.length;
    return (
      <div className="dt-closed">
        <div className="dt-stamp" aria-hidden="true">CASE CLOSED</div>
        <div className="dt-culprit" style={{ "--sc": p.color }}>
          <span className="dt-face big" aria-hidden="true">{p.face}</span>
          <div><small>THE CULPRIT</small><b>{p.name} <i>· {p.role}</i></b><p className="dt-say">{c.suspects[c.culprit].confess}</p></div>
        </div>
        <p className="dt-reveal">{c.reveal}</p>
        <p className="dt-lesson"><b>🧠 IRL</b>{c.lesson}</p>
        <div className="dt-result">
          <Stars n={stars} big />
          <span><b>{run.min}</b> min down · {money(run.min * c.rate)} lost</span>
          <small>{stars < 3 ? `3★ = fixed within ${D.PAR.three} min` : "Lightning fast. The city eats tonight 🍕"}</small>
        </div>
        <div className="dt-row">
          {next ? <button type="button" className="dt-go" onClick={() => open(ci + 1)}>Next case ▶</button> : <button type="button" className="dt-go" onClick={() => setPhase("files")}>All cases solved! 🏆</button>}
          <button type="button" className="dt-ghost" onClick={() => setPhase("files")}>Case files</button>
          <button type="button" className="dt-ghost" onClick={share}>Share</button>
        </div>
      </div>
    );
  })();

  return (
    <div className="dt" data-phase={phase} ref={box} data-component="Detective">
      <div className="dt-window" aria-hidden="true"><i className="dt-moon" /></div>
      {phase === "files" && files}
      {phase === "call" && call}
      {phase === "board" && board}
      {phase === "closed" && closed}
    </div>
  );
}
