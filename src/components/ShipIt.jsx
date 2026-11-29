import React, { useCallback, useEffect, useRef, useState } from "react";
import { newRun, step, jump, STAGES, WHALE } from "../lib/shipit.js";
import { blip } from "../lib/sound.js";
import { copyText, useToast } from "../lib/ui.jsx";

const BEST_KEY = "shipit-best";
const readBest = () => { try { return +localStorage.getItem(BEST_KEY) || 0; } catch { return 0; } };
const saveBest = v => { try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* private mode */ } };

// one colour mood per pipeline stage (sky top, sky bottom, accent)
const MOODS = [
  ["#DCE9FF", "#F4F8FF", "#326CE5"], ["#E4DDFF", "#F6F3FF", "#7C3AED"], ["#DDF3EA", "#F3FBF7", "#0D9488"], ["#FFE9D6", "#FFF7EF", "#EA580C"],
  ["#FFE2EC", "#FFF5F8", "#DB2777"], ["#D9F0FF", "#F2FAFF", "#0284C7"], ["#E8F5D9", "#F7FCF1", "#65A30D"], ["#FFF1CC", "#FFFAEB", "#CA8A04"]
];
const DARK_MOODS = [
  ["#0F1B3D", "#18264F", "#5B8DEF"], ["#1C1440", "#271C55", "#A78BFA"], ["#0C2A27", "#12382F", "#2DD4BF"], ["#2D1A0C", "#3B2413", "#FB923C"],
  ["#2E1020", "#3D1529", "#F472B6"], ["#0A2236", "#0F2F49", "#38BDF8"], ["#16260C", "#1F3412", "#A3E635"], ["#2B2208", "#3A2E0C", "#FACC15"]
];

/** The Docker-style whale (my own drawing) with `n` containers stacked on its back. Origin: bottom-left of the body. */
function drawWhale(ctx, x, y, n, t, tint) {
  ctx.save(); ctx.translate(x, y);
  // body
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(50, -20);
  ctx.bezierCurveTo(54, -27, 60, -31, 66, -29); ctx.bezierCurveTo(70, -28, 71, -24, 68, -21);
  ctx.bezierCurveTo(64, -18, 60, -19, 57, -19);
  ctx.bezierCurveTo(52, 2, 36, 6, 22, 6); ctx.bezierCurveTo(6, 6, -2, -4, 0, -20); ctx.closePath(); ctx.fill();
  // eye + smile
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(12, -11, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(16, -6, 4, 0.2, Math.PI - 1.2); ctx.stroke();
  // containers: 5 per row, stacked like the logo
  const pos = [[6, -30], [16, -30], [26, -30], [36, -30], [16, -40], [26, -40]];
  for (let i = 0; i < Math.min(n, pos.length); i++) {
    const [cx, cy] = pos[i], bob = Math.sin(t * 6 + i) * 0.6;
    ctx.fillStyle = tint; ctx.fillRect(cx, cy + bob, 9, 9);
    ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(cx + 1.5, cy + 1.5 + bob, 6, 1.6);
  }
  ctx.restore();
}

export default function ShipIt() {
  const toast = useToast();
  const cvRef = useRef(null), boxRef = useRef(null);
  const g = useRef(newRun());
  const [ui, setUi] = useState({ phase: "ready", score: 0, stage: 0, lives: 3, shield: 0, checks: 0 });
  const [best, setBest] = useState(readBest);
  const [showRules, setShowRules] = useState(false);
  const visible = useRef(true), last = useRef(0), raf = useRef(0);

  const start = useCallback(() => {
    g.current = { ...newRun(), phase: "play" };
    setUi(u => ({ ...u, phase: "play" }));
    boxRef.current && boxRef.current.focus({ preventScroll: true });
  }, []);
  const doJump = useCallback(() => {
    const gm = g.current;
    if (gm.phase !== "play") return;
    if (jump(gm)) blip(gm.jumps === 2 ? 880 : 660, .05, .08);
  }, []);

  // input: space / arrow-up / W while the game is the focus; tap or click on the canvas
  useEffect(() => {
    const box = boxRef.current;
    const onKey = e => {
      if (!["Space", "ArrowUp", "KeyW"].includes(e.code)) return;
      e.preventDefault();
      if (g.current.phase === "play") doJump(); else if (!e.repeat) start();
    };
    box.addEventListener("keydown", onKey);
    return () => box.removeEventListener("keydown", onKey);
  }, [doJump, start]);

  // game loop: requestAnimationFrame, paused when off-screen or the tab is hidden
  useEffect(() => {
    const cv = cvRef.current, ctx = cv.getContext("2d");
    const io = new IntersectionObserver(es => { visible.current = es[0].isIntersecting; }, { threshold: .2 });
    io.observe(cv);
    const clouds = Array.from({ length: 6 }, (_, i) => ({ x: i * 180 + Math.random() * 80, y: 20 + Math.random() * 70, s: .5 + Math.random() * .7 }));
    let uiTick = 0, lastPhase = "", drawnStill = null;

    const frame = now => {
      raf.current = requestAnimationFrame(frame);
      const dt = last.current ? (now - last.current) / 1000 : 0; last.current = now;
      if (!visible.current || document.hidden) return;
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      if (!r.width) return;
      // small screens draw the world zoomed out (same game, more of it visible); W/H are world units from here on
      const k = Math.max(.72, Math.min(1, r.width / 700)), W = r.width / k, H = r.height / k;
      if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
      const gm = g.current;
      // not playing (menu / game over): draw one still frame, then stop redrawing until something changes
      const still = gm.phase !== "play";
      if (still && drawnStill === gm && cv.dataset.w === String(W)) return;
      drawnStill = still ? gm : null; cv.dataset.w = String(W);
      for (const e of step(gm, dt, W)) {
        if (e === "hit") blip(140, .12, .25);
        else if (e === "pickup") blip(1320, .05, .07);
        else if (e === "block") blip(520, .07, .1);
        else if (e === "stage") blip(990, .06, .18);
        else if (e === "over") {
          const sc = Math.round(gm.score);
          if (sc > readBest()) { saveBest(sc); setBest(sc); gm.newBest = true; }
        }
      }
      // ---- draw ----
      const dark = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
      const mood = (dark ? DARK_MOODS : MOODS)[gm.stage % STAGES.length];
      const ground = H - 34;
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      const sh = !still && gm.shake > 0 ? (Math.random() - .5) * 8 * gm.shake * 4 : 0;
      ctx.translate(sh, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, mood[0]); sky.addColorStop(1, mood[1]);
      ctx.fillStyle = sky; ctx.fillRect(-10, 0, W + 20, H);
      // parallax clouds (little server racks / cloud puffs)
      ctx.fillStyle = dark ? "rgba(255,255,255,.07)" : "rgba(255,255,255,.85)";
      clouds.forEach(c => {
        c.x -= (gm.phase === "play" ? gm.speed : 60) * dt * 0.15 * c.s;
        if (c.x < -120) { c.x = W + Math.random() * 100; c.y = 20 + Math.random() * 70; }
        ctx.beginPath(); ctx.ellipse(c.x, c.y, 34 * c.s, 13 * c.s, 0, 0, Math.PI * 2); ctx.ellipse(c.x + 22 * c.s, c.y - 7 * c.s, 22 * c.s, 12 * c.s, 0, 0, Math.PI * 2); ctx.fill();
      });
      // ground: a pipeline track with moving dashes
      ctx.fillStyle = mood[2]; ctx.globalAlpha = .14; ctx.fillRect(-10, ground, W + 20, H - ground); ctx.globalAlpha = 1;
      ctx.strokeStyle = mood[2]; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, ground); ctx.lineTo(W + 10, ground); ctx.stroke();
      ctx.setLineDash([14, 16]); ctx.lineDashOffset = (gm.dist % 30); ctx.globalAlpha = .5;
      ctx.beginPath(); ctx.moveTo(-10, ground + 14); ctx.lineTo(W + 10, ground + 14); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      // items
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      gm.items.forEach(it => {
        const cx = it.x + it.w / 2, cy = ground - it.y - it.h / 2;
        if (it.hit) ctx.globalAlpha = .35;
        if (it.kind === "test") { ctx.fillStyle = dark ? "#3a1620" : "#FEE2E2"; ctx.strokeStyle = "#DC2626"; ctx.lineWidth = 2; roundRect(ctx, it.x, ground - it.h, it.w, it.h, 6); ctx.fill(); ctx.stroke(); }
        if (it.kind === "skull") { if (!it.hit) drawSkull(ctx, cx, cy, it.w / 2, gm.t); ctx.globalAlpha = 1; return; }
        ctx.font = `${Math.round(it.h * (it.kind === "test" ? .5 : .95))}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        ctx.fillText(it.icon, cx, it.kind === "test" ? ground - it.h * .55 : cy + (it.bad ? 0 : Math.sin(gm.t * 5 + it.x * .02) * 3));
        ctx.globalAlpha = 1;
      });
      // whale (+ shield bubble, blink while invulnerable)
      const wy = ground - gm.y;
      if (!(gm.invuln > 0 && Math.floor(gm.t * 12) % 2)) {
        if (gm.shield > 0) { ctx.strokeStyle = "#22C55E"; ctx.lineWidth = 3; ctx.globalAlpha = .55 + .3 * Math.sin(gm.t * 10); ctx.beginPath(); ctx.arc(WHALE.x + 34, wy - 18, 46, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
        const tilt = gm.phase === "play" ? Math.max(-.35, Math.min(.25, -gm.vy / 2400)) : 0;
        ctx.save(); ctx.translate(WHALE.x + 34, wy - 10); ctx.rotate(tilt); ctx.translate(-(WHALE.x + 34), -(wy - 10));
        drawWhale(ctx, WHALE.x, wy - 6, gm.lives, gm.t, "#2496ED");
        ctx.restore();
      }
      // floating text
      ctx.font = "700 13px system-ui, sans-serif";
      gm.fx.forEach(f => { ctx.globalAlpha = 1 - f.t / .9; ctx.fillStyle = f.kind === "bad" ? "#DC2626" : "#16A34A"; ctx.fillText(f.text, f.x + 10, ground - f.y - 16 - f.t * 40); });
      ctx.globalAlpha = 1;
      // stage banner
      if (gm.banner && gm.t < gm.banner.until && gm.phase === "play") {
        const a = Math.min(1, (gm.banner.until - gm.t) * 2);
        ctx.globalAlpha = a; ctx.fillStyle = mood[2]; ctx.font = "800 22px system-ui, sans-serif";
        ctx.fillText(`${gm.banner.text.toUpperCase()} stage`, W / 2, 34); ctx.globalAlpha = 1;
      }
      // throttle React HUD updates to ~10/s
      if ((uiTick += dt) > .1 || gm.phase !== lastPhase) {
        uiTick = 0; lastPhase = gm.phase;
        setUi({ phase: gm.phase, score: Math.round(gm.score), stage: gm.stage, lives: gm.lives, shield: gm.shield, checks: gm.checks, failedAt: gm.failedAt, newBest: gm.newBest });
      }
    };
    raf.current = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf.current); io.disconnect(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const stageName = STAGES[ui.stage % STAGES.length];
  const share = async () => {
    const txt = `🐳 I shipped ${ui.score.toLocaleString("en-IN")} points through Subham's pipeline before it failed at ${ui.failedAt}. Beat that:`;
    toast((await copyText(`${txt} ${location.origin}/#prod`)) ? "Score copied, paste it anywhere" : "Couldn’t copy");
  };

  return (
    <div className="shipit" ref={boxRef} tabIndex={0} aria-label="Ship It game. Press space or tap to jump.">
      <div className="si-hud">
        <div className="si-stages" aria-label={`Stage: ${stageName}`}>
          {STAGES.map((s, i) => <span key={s} className={i < ui.stage % 8 ? "done" : i === ui.stage % 8 ? "now" : ""}>{s}</span>)}
        </div>
        <div className="si-stats">
          <span className="si-lives" title="Containers left">{Array.from({ length: 4 }, (_, i) => <i key={i} className={i < ui.lives ? "on" : ""} />)}</span>
          {ui.shield > 0 && <span className="si-shield">🛡️ {ui.shield.toFixed(1)}s</span>}
          <span className="si-score"><small>score</small>{ui.score.toLocaleString("en-IN")}</span>
        </div>
      </div>
      <canvas ref={cvRef} className="si-canvas" onPointerDown={e => { e.preventDefault(); ui.phase === "play" ? doJump() : start(); }} role="img" aria-label="The whale running through the delivery pipeline" />

      {ui.phase !== "play" && (
        <div className="si-overlay">
          {ui.phase === "ready" ? (
            showRules ? (
              <div className="si-card si-rules-card">
                <h3>📖 How to play</h3>
                <div className="si-rules">
                  <section>
                    <h4>Controls</h4>
                    <p><kbd>Space</kbd> <kbd>↑</kbd> or <b>tap</b> to jump. Press again in the air to <b>double-jump</b>.</p>
                  </section>
                  <section>
                    <h4>Avoid</h4>
                    <ul>
                      <li><span className="ri">🐛</span><span><b>Bugs</b>: jump over them</span></li>
                      <li><span className="ri">❌</span><span><b>Failing tests</b>: taller, jump a little earlier</span></li>
                      <li><span className="ri"><SkullIcon /></span><span><b>Skulls</b> fly at head height: <b>don’t jump</b>, stay on the ground</span></li>
                    </ul>
                  </section>
                  <section>
                    <h4>Collect</h4>
                    <ul>
                      <li><span className="ri">✅</span><span><b>Checks</b>: +25 points</span></li>
                      <li><span className="ri">📦</span><span><b>Containers</b>: +1 life (max 4)</span></li>
                      <li><span className="ri">🛡️</span><span><b>Rollback shield</b>: 4 s of invincibility</span></li>
                    </ul>
                  </section>
                  <section>
                    <h4>Goal</h4>
                    <p>Your lives are the containers on the whale’s back. Each hit knocks one off; lose them all and the pipeline fails. Score high to travel <b>Plan → Code → Build → Test → Release → Deploy → Operate → Monitor</b>, and it gets faster every second.</p>
                  </section>
                </div>
                <div className="si-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setShowRules(false)}>← Back</button>
                  <button type="button" className="btn btn-solid" onClick={() => { setShowRules(false); start(); }}>▶ Start game</button>
                </div>
              </div>
            ) : (
              <div className="si-card si-start">
                <span className="si-kicker">Mini game</span>
                <h3>🐳 Ship It!</h3>
                <p>Carry the containers through the delivery pipeline without letting a bug through.</p>
                <div className="si-menu">
                  <button type="button" className="btn btn-solid si-go" onClick={start}>▶ Start game</button>
                  <button type="button" className="btn btn-ghost si-go" onClick={() => setShowRules(true)}>📖 Rules</button>
                </div>
                {best > 0 && <p className="si-best">Your best: <b>{best.toLocaleString("en-IN")}</b></p>}
              </div>
            )
          ) : (
            <div className="si-card over">
              <span className="si-big" aria-hidden="true">💥</span>
              <h3>Pipeline failed at <span>{ui.failedAt}</span></h3>
              <dl className="si-result">
                <div><dt>Score</dt><dd>{ui.score.toLocaleString("en-IN")}</dd></div>
                <div><dt>Stage reached</dt><dd>{ui.stage + 1}/8{ui.stage >= 8 ? "+" : ""}</dd></div>
                <div><dt>Checks</dt><dd>{ui.checks}</dd></div>
              </dl>
              {ui.newBest ? <p className="si-best new">New personal best!</p> : best > 0 && <p className="si-best">Best: <b>{best.toLocaleString("en-IN")}</b></p>}
              <div className="si-actions">
                <button type="button" className="btn btn-solid" onClick={start}>Ship again</button>
                <button type="button" className="btn btn-ghost" onClick={share}>Share score</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Danger badge: white skull and crossbones on a glowing red disc, wobbling as it flies. */
function drawSkull(ctx, cx, cy, r, t) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 4 + cx * .01) * 3); ctx.rotate(Math.sin(t * 5 + cx * .03) * .12);
  const pulse = .5 + .5 * Math.sin(t * 8);
  // glow + badge
  ctx.shadowColor = `rgba(239,68,68,${.6 + .3 * pulse})`; ctx.shadowBlur = 12 + 10 * pulse;
  const disc = ctx.createRadialGradient(-r * .3, -r * .35, r * .1, 0, 0, r);
  disc.addColorStop(0, "#F87171"); disc.addColorStop(.55, "#DC2626"); disc.addColorStop(1, "#7F1D1D");
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = r * .1; ctx.strokeStyle = "#1F0A0A"; ctx.stroke();
  const s = r / 21;                                   // drawn on a 42 px grid, scaled to the badge
  ctx.scale(s, s);
  // crossbones (behind the skull)
  ctx.fillStyle = "#F8FAFC";
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    ctx.save(); ctx.rotate(a);
    ctx.fillRect(-13, -1.8, 26, 3.6);
    for (const x of [-13, 13]) { ctx.beginPath(); ctx.arc(x, -2, 2.6, 0, Math.PI * 2); ctx.arc(x, 2, 2.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  // skull: cranium + jaw
  ctx.beginPath(); ctx.arc(0, -3, 9.5, Math.PI * .85, Math.PI * .15); ctx.lineTo(5.5, 6); ctx.lineTo(-5.5, 6); ctx.closePath(); ctx.fill();
  ctx.fillRect(-5, 5, 10, 4.5);
  // eye sockets, nose, teeth
  ctx.fillStyle = "#1F0A0A";
  ctx.beginPath(); ctx.ellipse(-3.8, -3, 2.8, 3.2, 0, 0, Math.PI * 2); ctx.ellipse(3.8, -3, 2.8, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(-1.6, 3.4); ctx.lineTo(1.6, 3.4); ctx.closePath(); ctx.fill();
  ctx.fillRect(-2.6, 6, 1, 3.5); ctx.fillRect(-.5, 6, 1, 3.5); ctx.fillRect(1.6, 6, 1, 3.5);
  // red glint in the eyes
  ctx.fillStyle = `rgba(248,113,113,${.4 + .6 * pulse})`;
  ctx.beginPath(); ctx.arc(-3.8, -3, 1, 0, Math.PI * 2); ctx.arc(3.8, -3, 1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function SkullIcon() {
  return (
    <svg viewBox="-21 -21 42 42" width="26" height="26" aria-label="skull">
      <circle r="20" fill="#DC2626" stroke="#1F0A0A" strokeWidth="2" />
      <g fill="#F8FAFC">
        <g transform="rotate(45)"><rect x="-13" y="-1.8" width="26" height="3.6" /><circle cx="-13" cy="-2" r="2.6" /><circle cx="-13" cy="2" r="2.6" /><circle cx="13" cy="-2" r="2.6" /><circle cx="13" cy="2" r="2.6" /></g>
        <g transform="rotate(-45)"><rect x="-13" y="-1.8" width="26" height="3.6" /><circle cx="-13" cy="-2" r="2.6" /><circle cx="-13" cy="2" r="2.6" /><circle cx="13" cy="-2" r="2.6" /><circle cx="13" cy="2" r="2.6" /></g>
        <path d="M-9 0.5A9.5 9.5 0 1 1 9 0.5L5.5 6H-5.5Z" /><rect x="-5" y="5" width="10" height="4.5" />
      </g>
      <g fill="#1F0A0A"><ellipse cx="-3.8" cy="-3" rx="2.8" ry="3.2" /><ellipse cx="3.8" cy="-3" rx="2.8" ry="3.2" /><path d="M0 .5-1.6 3.4H1.6Z" /><rect x="-2.6" y="6" width="1" height="3.5" /><rect x="-.5" y="6" width="1" height="3.5" /><rect x="1.6" y="6" width="1" height="3.5" /></g>
    </svg>
  );
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
