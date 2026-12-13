import React, { useEffect, useRef, useState } from "react";
import { blip, setSound, soundOn } from "../lib/sound.js";
import { confetti, copyText, reduceMotion, useToast } from "../lib/ui.jsx";
import { glideTo } from "../lib/scroll.js";
import * as R from "../lib/ragtime.js";

/* RAGTIME: PizzaPlz's AI helper, Slice, keeps getting answers wrong. Each level shows what it said, you solve a puzzle
   or two to fix one stage of its pipeline, and the fixed answer comes back with its source. Twelve levels build the
   whole RAG and agentic AI pipeline; the map at the end shows it all, stage by stage. The levels live in lib/ragtime.js. */

const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const chord = (fs, gap = 80, len = .12) => fs.forEach((f, i) => setTimeout(() => blip(f, .06, len), i * gap));
const tick = () => blip(620, .035, .04);
const Stars = ({ n, big }) => <span className={"rq-stars" + (big ? " big" : "")} aria-label={`${n} of 3 stars`}>{[0, 1, 2].map(i => <i key={i} className={i < n ? "on" : ""} style={big ? { animationDelay: 400 + i * 200 + "ms" } : undefined}>★</i>)}</span>;

const PRAISE = ["Nailed it!", "Big brain 🧠", "Clean!", "Chef’s kiss 🤌", "Slice approves", "Spot on!", "Ship it!", "Textbook!"];

// Slice himself: a little robot head that reacts. moods: idle, think, sad, oops, happy, wave
function Bot({ mood = "idle", size = "sm" }) {
  return (
    <span className={`rq-bot ${size} ${mood}`} aria-hidden="true">
      <span className="rq-bob">
        <i className="rq-ant" />
        <span className="rq-face"><i className="rq-eye l" /><i className="rq-eye r" /><i className="rq-mouth" /><i className="rq-sweat" /></span>
        {size === "big" && <i className="rq-arm" />}
      </span>
    </span>
  );
}

// a reply that types itself: three dots first, then the words, a couple of letters at a time
function Typed({ text, delay = 0, onDone }) {
  const chars = Array.from(text), done = useRef(onDone); done.current = onDone;
  const [n, setN] = useState(reduceMotion ? chars.length : -1);
  useEffect(() => {
    if (reduceMotion) { done.current?.(); return; }
    let i = 0, iv;
    setN(-1);
    const t = setTimeout(() => {
      setN(0);
      iv = setInterval(() => { i += 2; setN(Math.min(i, chars.length)); if (i >= chars.length) { clearInterval(iv); done.current?.(); } }, 24);
    }, delay + 700);
    return () => { clearTimeout(t); clearInterval(iv); };
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  if (n < 0) return <span className="rq-dots" role="img" aria-label="typing"><i /><i /><i /></span>;
  return <><span>{chars.slice(0, n).join("")}</span>{n < chars.length && <i className="rq-caret" aria-hidden="true" />}</>;
}

// a little burst of confetti from wherever it's put
const Burst = () => <span className="rq-burst" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--r": i * 30 + "deg", "--c": ["#5EEAD4", "#FFB547", "#B7A8FF", "#FF7A9C"][i % 4] }} />)}</span>;

// the pipeline as it's being built: done stages lit, this level's stage pulsing (or snapping in, once it's built)
function Pipe({ prog, cur, fresh }) {
  return (
    <span className="rq-pipe rq-mini" aria-hidden="true">
      {R.LEVELS.map(x => <span key={x.id} className={(prog[x.id] && x.id !== fresh ? "on" : "") + (x.id === cur ? " now" : "") + (x.id === fresh ? " fresh" : "")}><i>{x.stage.icon}</i></span>)}
    </span>
  );
}

function Msg({ bot, bad, good, old, who, mood, children }) {
  return (
    <div className={"rq-msg" + (bot ? " bot" : " you") + (bad ? " bad" : "") + (good ? " good" : "") + (old ? " old" : "")}>
      {bot ? <Bot mood={mood || (bad ? "oops" : good ? "happy" : "idle")} /> : <span className="rq-av" aria-hidden="true">🙂</span>}
      <div className="rq-bub"><small>{bot ? R.BOT : who || "Customer"}</small>{children}</div>
      {bad && <span className="rq-x" aria-label="wrong">✕</span>}
    </div>
  );
}

// ---------- the puzzles ----------
function Pick({ t, slip, solve, solved }) {
  const [opts] = useState(() => shuffle(t.options));
  const [bad, setBad] = useState([]), [hit, setHit] = useState(null);
  return (
    <div className="rq-opts">
      {opts.map(o => {
        const no = bad.includes(o.t), yes = hit === o.t;
        return (
          <button key={o.t} type="button" className={"rq-opt" + (no ? " no" : "") + (yes ? " yes" : "")} disabled={solved || no}
            onClick={() => { if (o.ok) { setHit(o.t); solve(); } else { setBad(b => [...b, o.t]); slip(); } }}>
            <i aria-hidden="true">{yes ? "✓" : no ? "✕" : ""}</i><b>{o.t}</b>{no && <small>{o.why}</small>}
          </button>
        );
      })}
    </div>
  );
}

function Tap({ t, slip, solve, solved }) {
  const map = t.layout === "map";
  const [items] = useState(() => (map ? t.items : shuffle(t.items)));
  const [sel, setSel] = useState([]), [bad, setBad] = useState([]), [msg, setMsg] = useState(null);
  const need = t.items.filter(x => x.ok).length;
  const used = t.budget ? sel.reduce((s, i) => s + items[i].tok, 0) : 0;
  const toggle = i => { if (solved || bad.includes(i)) return; setMsg(null); tick(); setSel(s => (s.includes(i) ? s.filter(x => x !== i) : [...s, i])); };
  const check = () => {
    const wrong = sel.filter(i => !items[i].ok), right = sel.filter(i => items[i].ok);
    if (!wrong.length && right.length === need) { solve(); return; }
    slip();
    if (wrong.length) { setBad(b => [...b, ...wrong]); setSel(right); setMsg(wrong.length === 1 ? "One of those doesn’t belong: it’s crossed out, with why." : `${wrong.length} of those don’t belong: they’re crossed out, with why.`); }
    else setMsg(`Right so far, ${need - right.length} more to find.`);
  };
  const cls = i => "rq-item" + (sel.includes(i) ? " on" : "") + (bad.includes(i) ? " no" : "") + (solved && items[i].ok ? " yes" : "");
  return (
    <div className={"rq-tap" + (map ? " map" : "")}>
      {map ? (
        <div className="rq-space" role="group" aria-label="Meaning map">
          <svg className="rq-links" viewBox="0 0 100 75" preserveAspectRatio="none" aria-hidden="true">
            {solved && <circle cx={t.star.x} cy={t.star.y} r="20" className="rq-ring" />}
            {items.map((x, i) => (sel.includes(i) || (solved && x.ok)) && <line key={x.t} className={solved ? "done" : ""} x1={t.star.x} y1={t.star.y} x2={x.x} y2={x.y} />)}
          </svg>
          <span className="rq-star" style={{ left: t.star.x + "%", top: (t.star.y / 75) * 100 + "%" }}><i aria-hidden="true">⭐</i><b>{t.star.t}</b></span>
          {items.map((x, i) => (
            <button key={x.t} type="button" className={cls(i) + " dot"} style={{ left: x.x + "%", top: (x.y / 75) * 100 + "%" }} aria-pressed={sel.includes(i)} disabled={bad.includes(i)} onClick={() => toggle(i)}>
              <i aria-hidden="true" /><b>{x.t}</b>
              {solved && x.ok && <em className="rq-sim">{(1 - Math.hypot(x.x - t.star.x, x.y - t.star.y) / 220).toFixed(2)}</em>}
            </button>
          ))}
        </div>
      ) : (
        <div className="rq-items">
          {items.map((x, i) => (
            <button key={x.t} type="button" className={cls(i)} aria-pressed={sel.includes(i)} disabled={bad.includes(i) || solved} onClick={() => toggle(i)}>
              <i aria-hidden="true">{bad.includes(i) ? "✕" : sel.includes(i) || (solved && x.ok) ? "✓" : ""}</i>
              <b>{x.t}</b>{t.budget && <em>{x.tok.toLocaleString("en-US")} tok</em>}
              {bad.includes(i) && <small>{x.why}</small>}
            </button>
          ))}
        </div>
      )}
      {map && bad.length > 0 && <ul className="rq-whys">{bad.map(i => <li key={i}><b>{items[i].t}:</b> {items[i].why}</li>)}</ul>}
      {!solved && (
        <div className="rq-check">
          {t.budget ? <span className={"rq-budget" + (used > t.budget ? " over" : "")}><i style={{ width: Math.min(100, (used / t.budget) * 100) + "%" }} /><b>{used.toLocaleString("en-US")} / {t.budget} tokens</b></span>
            : <span className="rq-count">{sel.length} picked</span>}
          {msg && <p className="rq-msgline" key={msg + bad.length}>{msg}</p>}
          <button type="button" className="rq-go sm" disabled={!sel.length} onClick={check}>Check ✓</button>
        </div>
      )}
    </div>
  );
}

function Order({ t, slip, solve, solved }) {
  const [pool] = useState(() => shuffle(t.items));
  const [done, setDone] = useState([]), [bad, setBad] = useState([]), [early, setEarly] = useState(null);
  const need = t.items.filter(x => !x.no).length, byId = Object.fromEntries(t.items.map(x => [x.id, x]));
  const tap = x => {
    if (x.no) { setBad(b => [...b, x.id]); setEarly(null); slip(); return; }
    if ((x.deps || []).some(d => !done.includes(d))) { setEarly({ id: x.id, k: Date.now() }); slip(); return; }
    const nd = [...done, x.id]; setDone(nd); setEarly(null); tick();
    if (nd.length === need) solve();
  };
  return (
    <div className="rq-order">
      <ol className="rq-trace" aria-label="Placed so far">
        {done.map((id, i) => <li key={id}><i>{i + 1}</i><span>{byId[id].t}</span></li>)}
        {!solved && <li className="rq-next"><i>{done.length + 1}</i><span>tap the next one…</span></li>}
      </ol>
      {!solved && (
        <div className="rq-pool">
          {pool.filter(x => !done.includes(x.id)).map(x => {
            const no = bad.includes(x.id), wait = early?.id === x.id;
            return (
              <button key={x.id + (wait ? early.k : "")} type="button" className={"rq-item" + (no ? " no" : "") + (wait ? " wait" : "")} disabled={no} onClick={() => tap(x)}>
                {no && <i aria-hidden="true">✕</i>}<b>{x.t}</b>
                {no && <small>{x.why}</small>}
                {wait && <small>Not yet: something else has to come before this one.</small>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Sort({ t, slip, solve, solved }) {
  const [cards] = useState(() => shuffle(t.cards));
  const [i, setI] = useState(0), [placed, setPlaced] = useState({}), [wrong, setWrong] = useState(null);
  const c = cards[i];
  const drop = b => {
    if (solved) return;
    if (b !== c.bin) { slip(); setWrong({ b, why: c.why || "Not that one. Think about it once more.", k: Date.now() }); return; }
    setWrong(null); tick();
    setPlaced(p => ({ ...p, [b]: [...(p[b] || []), c.t] }));
    if (i + 1 === cards.length) solve(); else setI(i + 1);
  };
  return (
    <div className="rq-sort">
      {!solved && c && (
        <div className="rq-card" key={c.t}>
          <small>{i + 1} of {cards.length}</small>
          <p>{c.t}</p>
          {wrong && <em key={wrong.k}>{wrong.why}</em>}
        </div>
      )}
      <div className={"rq-bins n" + t.bins.length}>
        {t.bins.map(b => (
          <div key={b.id} className={"rq-bin" + (wrong?.b === b.id ? " no" : "")}>
            <button type="button" disabled={solved} onClick={() => drop(b.id)}><span aria-hidden="true">{b.icon}</span><b>{b.t}</b></button>
            {placed[b.id] && <ul>{placed[b.id].map(x => <li key={x}>{x}</li>)}</ul>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Dial({ t, slip, solve, solved }) {
  const [k, setK] = useState(0), [msg, setMsg] = useState(null);
  const s = t.stops[k];
  const set = v => { setK(v); setMsg(null); tick(); };
  return (
    <div className="rq-dial" data-lenis-prevent="">
      <div className="rq-knob">
        <span>{t.label}</span>
        <b>{s.v}{t.unit ? " " + t.unit : ""}</b>
      </div>
      <input type="range" min="0" max={t.stops.length - 1} step="1" value={k} disabled={solved} aria-label={t.label} aria-valuetext={s.v} onChange={e => set(+e.target.value)} />
      <div className="rq-stops">{t.stops.map((x, i) => <button key={x.v} type="button" className={i === k ? "on" : ""} disabled={solved} onClick={() => set(i)}>{x.v}</button>)}</div>
      <ul className="rq-tests" key={"t" + k}>{t.tests.map((q, i) => <li key={q} className={s.pass[i] ? "ok" : "bad"}><i aria-hidden="true">{s.pass[i] ? "✓" : "✕"}</i>{q}</li>)}</ul>
      <p className="rq-note" key={k}>{s.note}</p>
      {!solved && (
        <div className="rq-check">
          {msg && <p className="rq-msgline" key={msg}>{msg}</p>}
          <button type="button" className="rq-go sm" onClick={() => { if (s.ok) solve(); else { slip(); setMsg("Not every test passes at this setting."); } }}>Lock it in 🔒</button>
        </div>
      )}
    </div>
  );
}

const KIND = { pick: Pick, tap: Tap, order: Order, sort: Sort, dial: Dial };

export default function RagTime() {
  const toast = useToast();
  const box = useRef(null);
  const [prog, setProg] = useState(R.loadProgress);
  const [phase, setPhase] = useState("menu");   // menu | ticket | task | fixed | map
  const [li, setLi] = useState(0), [ti, setTi] = useState(0);
  const [slips, setSlips] = useState(0), [solved, setSolved] = useState(false), [hint, setHint] = useState(false);
  const [peek, setPeek] = useState(null);
  const [pick, setPick] = useState(null);        // the level picked on the menu (default: the next one to play)
  const [sound, setSoundUi] = useState(soundOn);
  const [bump, setBump] = useState(null);
  // Slice's face, the run of clean solves, and the cheer when a puzzle is solved
  const [mood, setMood] = useState("think"), moodT = useRef(0);
  const [streak, setStreak] = useState(0), taskSlips = useRef(0);
  const [praise, setPraise] = useState(null);
  const [typed, setTyped] = useState(false);       // the ticket's wrong answer has finished typing
  const feel = (m, ms) => { clearTimeout(moodT.current); setMood(m); if (ms) moodT.current = setTimeout(() => setMood("think"), ms); };
  useEffect(() => () => clearTimeout(moodT.current), []);
  const l = R.LEVELS[li], t = l.tasks[ti];
  useEffect(() => { if (import.meta.env.DEV) window.__rq = { phase, li, ti, slips, solved, prog }; });

  // a new screen starts at the top of the game, if the page is somewhere else
  const top = () => requestAnimationFrame(() => { const r = box.current?.getBoundingClientRect(); if (r && (r.top < 0 || r.top > innerHeight * .45)) glideTo(box.current); });
  const go = p => { setPhase(p); top(); };

  const open = i => { setLi(i); setTi(0); setSlips(0); setSolved(false); setHint(false); setTyped(false); taskSlips.current = 0; feel("think"); go("ticket"); chord([660, 520], 110, .08); };
  const slip = () => { setSlips(n => n + 1); taskSlips.current++; setStreak(0); setBump({ k: Date.now() }); feel("sad", 1300); blip(150, .09, .22); };
  const solve = () => {
    setSolved(true); feel("happy");
    const clean = taskSlips.current === 0;
    setStreak(n => (clean ? n + 1 : 0));
    setPraise({ t: clean ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : "Got there!", k: Date.now() });
    chord(clean ? [523, 659, 784, 1047] : [523, 659, 784]);
  };
  const askHint = () => { if (hint) return; setHint(true); slip(); };
  const next = () => {
    taskSlips.current = 0; setPraise(null); feel("think");
    if (ti + 1 < l.tasks.length) { setTi(ti + 1); setSolved(false); setHint(false); top(); return; }
    const stars = R.starsFor(slips);
    setProg(p => { const q = { ...p, [l.id]: Math.max(p[l.id] || 0, stars) }; R.saveProgress(q); return q; });
    go("fixed");
    setTimeout(() => chord([523, 659, 784, 1047], 90, .16), 250);
    if (li === R.LEVELS.length - 1) setTimeout(confetti, 500);
  };

  const total = R.totalStars(prog), built = R.LEVELS.filter(x => prog[x.id]).length;
  const share = async () => toast((await copyText(`🤖 I’m a ${R.rankOf(total)} in RAGTIME: ${total}/${R.LEVELS.length * 3} ★, ${built}/${R.LEVELS.length} stages of a RAG & agentic AI pipeline built. Your turn: ${location.origin}/#prod`)) ? "Copied, paste it anywhere" : "Couldn’t copy");
  const soundBtn = <button type="button" className="rq-sq" onClick={() => { setSoundUi(setSound(!sound)); if (!sound) blip(880, .06, .08); }} aria-pressed={sound} aria-label={sound ? "Turn sound off" : "Turn sound on"}>{sound ? "🔊" : "🔇"}</button>;

  // ---------- screens ----------
  // the menu: one row of twelve stops (the pipeline you build), and a card for the stop that's picked
  const firstOpen = R.LEVELS.findIndex((x, i) => R.unlocked(prog, i) && !prog[x.id]);
  const nextI = firstOpen < 0 ? R.LEVELS.length - 1 : firstOpen;
  const pi = pick != null && R.unlocked(prog, pick) ? pick : nextI, pk = R.LEVELS[pi], ps = prog[pk.id] || 0;
  const menu = (
    <div className="rq-menu">
      <div className="rq-mtop">
        <div className="rq-hero"><Bot size="big" mood="wave" /><div><span className="rq-tag">Chaos Lab · Build an AI</span><h3 className="rq-logo">RAG<span>time</span></h3></div></div>
        <div className="rq-mside">
          <p className="rq-sub"><b>{R.BOT}</b>, {R.APP}’s new AI helper, keeps making things up. Fix it level by level and you’ll have built a whole <b>RAG &amp; agentic AI</b> pipeline.</p>
          <div className="rq-rank"><span>⭐ {total}/{R.LEVELS.length * 3}</span><b>{R.rankOf(total)}</b>{soundBtn}</div>
        </div>
      </div>
      <ol className="rq-trail" aria-label={`${built} of ${R.LEVELS.length} stages built`}>
        {R.LEVELS.map((x, i) => {
          const ok = R.unlocked(prog, i), s = prog[x.id] || 0;
          return (
            <li key={x.id} className={"rq-node" + (ok ? "" : " locked") + (s ? " done" : "") + (i === nextI && !s ? " next" : "") + (i === pi ? " sel" : "")}>
              <button type="button" disabled={!ok} aria-pressed={i === pi} title={ok ? `${i + 1}. ${x.title}` : `Finish level ${i} first`}
                aria-label={ok ? `Level ${i + 1}, ${x.title}, adds ${x.stage.name}${s ? `, ${s} stars` : ""}` : `Level ${i + 1}, locked`}
                onClick={() => (i === pi ? open(i) : setPick(i))}>
                <span aria-hidden="true">{ok ? x.stage.icon : "🔒"}</span>
              </button>
              <small aria-hidden="true">{x.stage.name}</small>
            </li>
          );
        })}
      </ol>
      <div className="rq-pick">
        <span className="rq-pi" aria-hidden="true">{pk.stage.icon}</span>
        <div className="rq-pt"><small>Level {pi + 1} · adds {pk.stage.name}</small><b>{pk.title}</b></div>
        {ps ? <Stars n={ps} /> : <em className="rq-new">NEW</em>}
        <button type="button" className="rq-go sm" onClick={() => open(pi)}>{ps ? "Replay" : "Play"} ▸</button>
        <span className="rq-pbtns">
          <button type="button" className="rq-ghost" onClick={() => { setPeek(null); go("map"); }}>🗺️ Pipeline</button>
          {total > 0 && <button type="button" className="rq-ghost" onClick={share}>Share</button>}
        </span>
      </div>
      <p className="rq-howto">💬 See what went wrong <i>→</i> 🧩 Solve the puzzle <i>→</i> 🏗️ Add the stage</p>
    </div>
  );

  const ticket = (
    <div className="rq-ticket">
      <div className="rq-lvl"><Bot size="big" mood={typed ? "oops" : "think"} /><div><small>LEVEL {li + 1} · adds {l.stage.icon} {l.stage.name}</small><h3>{l.title}</h3></div></div>
      <div className="rq-chat">
        {(l.chat || []).map(([w, m], i) => <Msg key={i} bot={w === "bot"} mood="idle">{m}</Msg>)}
        <Msg who={l.who}>{l.ask}</Msg>
        <Msg bot bad={typed} mood={typed ? "oops" : "think"}><Typed text={l.broken} delay={(l.chat ? 500 : 250)} onDone={() => setTyped(true)} /></Msg>
      </div>
      {typed && <p className="rq-problem"><b>What went wrong</b>{l.problem}</p>}
      <div className="rq-row">
        <button type="button" className="rq-go" autoFocus onClick={() => { go("task"); blip(520, .05, .08); }}>🔧 Fix {R.BOT}</button>
        <button type="button" className="rq-ghost" onClick={() => go("menu")}>Levels</button>
      </div>
    </div>
  );

  const Task = KIND[t.kind];
  const task = (
    <div className="rq-task">
      <div className="rq-top">
        <div className="rq-ttl"><Bot mood={mood} /><div><small>LEVEL {li + 1} · {l.stage.icon} {l.stage.name}</small><b>{l.title}</b></div></div>
        <Pipe prog={prog} cur={l.id} />
        <div className="rq-meter">
          {streak > 1 && <span className="rq-streak" key={streak}>🔥 ×{streak}</span>}
          <span className="rq-steps">{l.tasks.map((_, i) => <i key={i} className={i < ti || (i === ti && solved) ? "on" : i === ti ? "now" : ""} />)}</span>
          <Stars n={R.starsFor(slips)} />
          {bump && <span className="rq-bump" key={bump.k} aria-hidden="true">slip!</span>}
        </div>
      </div>
      <p className="rq-askline"><span aria-hidden="true">💬</span>“{l.ask}”</p>
      <h4 className="rq-q">{t.q}</h4>
      <Task key={li + "-" + ti} t={t} slip={slip} solve={solve} solved={solved} />
      {solved ? (
        <div className="rq-aha">{praise && <span className="rq-praise" key={praise.k}>{praise.t}<Burst /></span>}<p><b>💡</b>{t.aha}</p><button type="button" className="rq-go" autoFocus onClick={next}>{ti + 1 < l.tasks.length ? "Next step ▶" : `See ${R.BOT}’s new answer ▶`}</button></div>
      ) : (
        <div className="rq-bar">
          {hint ? <p className="rq-hint"><b>🤖</b>{t.hint}</p> : <button type="button" className="rq-hintbtn" onClick={askHint}>💡 Hint <small>counts as a slip</small></button>}
        </div>
      )}
    </div>
  );

  const fixed = (() => {
    const stars = R.starsFor(slips), last = li === R.LEVELS.length - 1;
    return (
      <div className="rq-fixed">
        <div className="rq-won"><Bot size="big" mood="happy" /><div className="rq-stamp" aria-hidden="true">FIXED<Burst /></div></div>
        <div className="rq-chat">
          <Msg who={l.who}>{l.ask}</Msg>
          <Msg bot old mood="oops"><s>{l.broken}</s></Msg>
          <Msg bot good><Typed text={l.fixed} delay={300} /><cite>📎 {l.source}</cite></Msg>
        </div>
        <div className="rq-built"><span aria-hidden="true">{l.stage.icon}</span><div><small>STAGE ADDED · {built}/{R.LEVELS.length}</small><b>{l.stage.name}</b></div><Pipe prog={prog} fresh={l.id} /></div>
        <p className="rq-lesson"><b>🧠 How it really works</b>{l.lesson}</p>
        <dl className="rq-terms">{l.terms.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div className="rq-result"><Stars n={stars} big /><small>{slips ? `${slips} slip${slips > 1 ? "s" : ""} · 3★ = no slips` : "Flawless 🍕"}</small></div>
        <div className="rq-row">
          {last ? <button type="button" className="rq-go" onClick={() => { setPeek(null); go("map"); }}>🗺️ See your whole pipeline</button>
            : <button type="button" className="rq-go" onClick={() => open(li + 1)}>Next level ▶</button>}
          <button type="button" className="rq-ghost" onClick={() => go("menu")}>Levels</button>
          <button type="button" className="rq-ghost" onClick={share}>Share</button>
        </div>
      </div>
    );
  })();

  const idx = id => R.LEVELS.findIndex(x => x.id === id);
  const pl = peek != null ? R.LEVELS[peek] : null;
  const map = (
    <div className="rq-all">
      <div className="rq-head">
        <span className="rq-tag">{built === R.LEVELS.length ? "🎓 Graduated" : `${built}/${R.LEVELS.length} stages built`}</span>
        <h3 className="rq-h3">The whole pipeline</h3>
        <p className="rq-sub">{built === R.LEVELS.length ? <>You built all of it. This is how a real RAG &amp; agentic AI system fits together. Your rank: <b>{R.rankOf(total)}</b>.</> : "This is how a real RAG & agentic AI system fits together. Lit stops are the ones you’ve built; tap any stop to read about it."}</p>
      </div>
      {R.MAP.map(lane => (
        <section key={lane.lane} className="rq-lane">
          <h4>{lane.lane}</h4>
          <ol>
            {lane.stops.map(([ic, name, id, line]) => {
              const n = idx(id), on = !!prog[id];
              return (
                <li key={name} className={on ? "on" : ""}>
                  <button type="button" aria-pressed={peek === n} onClick={() => { setPeek(peek === n ? null : n); tick(); }}>
                    <span aria-hidden="true">{ic}</span><b>{name}</b><small>{line}</small><em>Level {n + 1}</em>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {pl && (
        <div className="rq-peek" key={peek}>
          <h4>{pl.stage.icon} {pl.stage.name} <small>· Level {peek + 1}: {pl.title}</small></h4>
          <p>{pl.lesson}</p>
          {R.unlocked(prog, peek) && <button type="button" className="rq-go sm" onClick={() => open(peek)}>{prog[pl.id] ? "Play it again" : "Play it"} ▶</button>}
        </div>
      )}
      <div className="rq-row"><button type="button" className="rq-ghost" onClick={() => go("menu")}>← Levels</button>{total > 0 && <button type="button" className="rq-ghost" onClick={share}>Share</button>}</div>
    </div>
  );

  return (
    <div className="rq" data-phase={phase} ref={box} data-component="RagTime">
      <div className="rq-grid" aria-hidden="true" />
      {phase === "menu" && menu}
      {phase === "ticket" && ticket}
      {phase === "task" && task}
      {phase === "fixed" && fixed}
      {phase === "map" && map}
    </div>
  );
}
