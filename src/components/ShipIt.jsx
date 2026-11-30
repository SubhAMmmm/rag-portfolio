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

/** v3+ glow around the whale. Drawn BEFORE the items so it never tints bugs/ticks that pass close by. */
function drawAura(ctx, x, y, t, v) {
  if (v < 2) return;
  const aura = ctx.createRadialGradient(x + 34, y - 14, 8, x + 34, y - 14, 52);
  aura.addColorStop(0, `rgba(${v >= 3 ? "250,204,21" : "56,189,248"},${.28 + .12 * Math.sin(t * 6)})`); aura.addColorStop(1, "rgba(56,189,248,0)");
  ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(x + 34, y - 14, 52, 0, Math.PI * 2); ctx.fill();
}

/** Emoji are slow to rasterise with fillText every frame; render each one once to an offscreen canvas and blit it. */
const spriteCache = new Map();
function emojiSprite(icon, px, scale) {
  const key = icon + "|" + px + "|" + scale;
  let c = spriteCache.get(key);
  if (!c) {
    const pad = Math.ceil(px * .25), size = Math.ceil((px + pad * 2) * scale);
    c = document.createElement("canvas"); c.width = c.height = size;
    const x = c.getContext("2d"); x.scale(scale, scale);
    x.font = `${px}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillText(icon, px / 2 + pad, px / 2 + pad);
    c.css = px + pad * 2;
    spriteCache.set(key, c);
  }
  return c;
}
function drawEmoji(ctx, icon, px, cx, cy, scale) {
  const c = emojiSprite(icon, px, scale);
  ctx.drawImage(c, cx - c.css / 2, cy - c.css / 2, c.css, c.css);
}

/** The Docker-style whale (my own drawing) with `n` containers on its back. Origin: bottom-left of the body.
    It upgrades with each version: v2 gold containers + version flag, v3 glowing aura + speed trail, v4+ crown + rainbow cargo. */
const RAINBOW = ["#EF4444", "#F59E0B", "#22C55E", "#3B82F6", "#A855F7", "#EC4899"];
function drawWhale(ctx, x, y, n, t, tint, v = 0) {
  ctx.save(); ctx.translate(x, y);
  // v3+: speed trail and aura
  if (v >= 2) {
    ctx.strokeStyle = "rgba(36,150,237,.35)"; ctx.lineWidth = 2; ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) { const yy = -26 + i * 8, len = 18 + 10 * Math.sin(t * 14 + i * 1.7); ctx.beginPath(); ctx.moveTo(-6, yy); ctx.lineTo(-6 - len, yy); ctx.stroke(); }
  }
  // body (gets a subtle metallic sheen from v2)
  if (v >= 1) { const gr = ctx.createLinearGradient(0, -31, 0, 6); gr.addColorStop(0, "#5FB8FF"); gr.addColorStop(1, tint); ctx.fillStyle = gr; } else ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(50, -20);
  ctx.bezierCurveTo(54, -27, 60, -31, 66, -29); ctx.bezierCurveTo(70, -28, 71, -24, 68, -21);
  ctx.bezierCurveTo(64, -18, 60, -19, 57, -19);
  ctx.bezierCurveTo(52, 2, 36, 6, 22, 6); ctx.bezierCurveTo(6, 6, -2, -4, 0, -20); ctx.closePath(); ctx.fill();
  if (v >= 1) { ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.2; ctx.stroke(); }
  // eye + smile (v3+: cool shades)
  if (v >= 2) { ctx.fillStyle = "#0F172A"; ctx.beginPath(); ctx.ellipse(12, -11, 5, 3.2, -.1, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(9, -13, 3, 1.2); }
  else { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(12, -11, 2.6, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(16, -6, 4, 0.2, Math.PI - 1.2); ctx.stroke();
  // containers stacked like the logo
  const pos = [[6, -30], [16, -30], [26, -30], [36, -30], [16, -40], [26, -40]];
  for (let i = 0; i < Math.min(n, pos.length); i++) {
    const [cx, cy] = pos[i], bob = Math.sin(t * 6 + i) * 0.6;
    if (v >= 3) ctx.fillStyle = RAINBOW[(i + Math.floor(t * 4)) % RAINBOW.length];
    else if (v >= 1) { const gg = ctx.createLinearGradient(cx, cy, cx, cy + 9); gg.addColorStop(0, "#FDE68A"); gg.addColorStop(1, "#D97706"); ctx.fillStyle = gg; }
    else ctx.fillStyle = tint;
    ctx.fillRect(cx, cy + bob, 9, 9);
    ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.fillRect(cx + 1.5, cy + 1.5 + bob, 6, 1.6);
  }
  // v2+: version flag on a little mast
  if (v >= 1) {
    ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(46, -30); ctx.lineTo(46, -52); ctx.stroke();
    const wave = Math.sin(t * 9) * 1.5;
    ctx.fillStyle = v >= 3 ? "#A855F7" : v >= 2 ? "#0EA5E9" : "#F59E0B";
    ctx.beginPath(); ctx.moveTo(46, -52); ctx.lineTo(64, -48 + wave); ctx.lineTo(46, -42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "800 7px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(`v${v + 1}`, 53, -47 + wave / 2);
  }
  // v4+: crown
  if (v >= 3) {
    ctx.fillStyle = "#FACC15"; ctx.strokeStyle = "#A16207"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(8, -22); ctx.lineTo(9, -30); ctx.lineTo(13, -25); ctx.lineTo(16, -32); ctx.lineTo(19, -25); ctx.lineTo(23, -30); ctx.lineTo(24, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

/** Firewall: a tall brick wall with a padlock. */
function drawWall(ctx, x, top, w, h, dark) {
  ctx.save();
  ctx.fillStyle = dark ? "#7C2D12" : "#C2410C"; ctx.fillRect(x, top, w, h);
  ctx.strokeStyle = dark ? "#431407" : "#7C2D12"; ctx.lineWidth = 1.5;
  for (let yy = top, row = 0; yy < top + h; yy += 10, row++) {
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
    const off = row % 2 ? w / 2 : 0;
    for (let xx = x + off; xx < x + w; xx += w) { ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, Math.min(yy + 10, top + h)); ctx.stroke(); }
  }
  ctx.strokeRect(x, top, w, h);
  ctx.font = "16px system-ui, \"Apple Color Emoji\", sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("🔒", x + w / 2, top - 10);
  ctx.restore();
}

/** Confetti for version-ups. */
function burst(n, W) { return Array.from({ length: n }, () => ({ x: Math.random() * W, y: -10 - Math.random() * 60, vx: (Math.random() - .5) * 120, vy: 60 + Math.random() * 140, c: RAINBOW[Math.floor(Math.random() * RAINBOW.length)], r: Math.random() * 6.28, life: 2.2 })); }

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
    let uiTick = 0, lastPhase = "", drawnStill = null, confetti = [];
    // cache size and theme instead of querying layout / media every frame (keeps 120 Hz screens at 120 fps)
    let r = cv.getBoundingClientRect();
    const ro = new ResizeObserver(() => { r = cv.getBoundingClientRect(); drawnStill = null; });
    ro.observe(cv);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const readDark = () => document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && mq.matches);
    let dark = readDark();
    const onTheme = () => { dark = readDark(); drawnStill = null; };
    mq.addEventListener("change", onTheme);
    const mo = new MutationObserver(onTheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const frame = now => {
      raf.current = requestAnimationFrame(frame);
      const dt = last.current ? (now - last.current) / 1000 : 0; last.current = now;
      if (!visible.current || document.hidden) return;
      const dpr = Math.min(2, devicePixelRatio || 1);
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
        else if (e === "version") { confetti = burst(90, W); [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => blip(f, .07, .16), i * 110)); }
        else if (e === "blackout") blip(110, .08, .4);
        else if (e === "over") {
          const sc = Math.round(gm.score);
          if (sc > readBest()) { saveBest(sc); setBest(sc); gm.newBest = true; }
        }
      }
      // ---- draw ----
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
      // ground: gently rolling water that scrolls with the run (visual only; the hitbox ground stays flat)
      const wave = (x, o = 0) => Math.sin((x + gm.dist + o) * .035 + gm.t * 2.2) * 2.6 + Math.sin((x + gm.dist * .7 + o) * .012 - gm.t * 1.3) * 1.8;
      const waterPath = (off, amp) => { ctx.beginPath(); for (let x = -10; x <= W + 10; x += 6) { const yy = ground + off + wave(x, off * 40) * amp; x === -10 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } };
      const sea = ctx.createLinearGradient(0, ground - 4, 0, H);
      sea.addColorStop(0, dark ? "rgba(56,189,248,.30)" : "rgba(56,189,248,.32)"); sea.addColorStop(1, dark ? "rgba(14,116,144,.45)" : "rgba(2,132,199,.42)");
      waterPath(0, 1); ctx.lineTo(W + 10, H + 2); ctx.lineTo(-10, H + 2); ctx.closePath(); ctx.fillStyle = sea; ctx.fill();
      ctx.lineJoin = "round"; ctx.strokeStyle = dark ? "#7DD3FC" : "#0EA5E9"; ctx.lineWidth = 2.2; waterPath(0, 1); ctx.stroke();
      ctx.strokeStyle = dark ? "rgba(186,230,253,.35)" : "rgba(255,255,255,.75)"; ctx.lineWidth = 1.5;
      ctx.setLineDash([18, 22]); ctx.lineDashOffset = gm.dist % 40; waterPath(11, .7); ctx.stroke();
      ctx.setLineDash([8, 26]); ctx.lineDashOffset = (gm.dist * .6) % 34; ctx.globalAlpha = .7; waterPath(22, .5); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      // items
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const wy = ground - gm.y + (gm.y < 1 ? wave(WHALE.x + 34) * .8 : 0);   // bob on the waves while swimming
      drawAura(ctx, WHALE.x, wy - 6, gm.t, gm.version || 0);
      const sc = dpr * k;
      gm.items.forEach(it => {
        const cx = it.x + it.w / 2, cy = ground - it.y - it.h / 2;
        let knocked = false;
        if (it.hit) {
          // knocked off the pipeline: flies up and spins out, keeping its colours
          const age = gm.t - (it.hitAt ?? gm.t);
          if (age > .45) return;
          knocked = true; ctx.save();
          ctx.translate(cx, cy); ctx.rotate(age * 9); ctx.translate(-cx, -cy - age * 260);
          ctx.globalAlpha = 1 - age / .45;
        }
        if (it.kind === "test") { ctx.fillStyle = dark ? "#3a1620" : "#FEE2E2"; ctx.strokeStyle = "#DC2626"; ctx.lineWidth = 2; roundRect(ctx, it.x, ground - it.h, it.w, it.h, 6); ctx.fill(); ctx.stroke(); }
        if (it.kind === "skull") drawSkull(ctx, cx, cy, it.w / 2, gm.t);
        else if (it.kind === "wall") drawWall(ctx, it.x, ground - it.h, it.w, it.h, dark);
        else drawEmoji(ctx, it.icon, Math.round(it.h * (it.kind === "test" ? .5 : .95)), cx, it.kind === "test" ? ground - it.h * .55 : cy + (it.bad ? 0 : Math.sin(gm.t * 5 + it.x * .02) * 3), sc);
        if (knocked) ctx.restore();
      });
      // whale (+ shield bubble, blink while invulnerable)
      if (!(gm.invuln > 0 && Math.floor(gm.t * 12) % 2)) {
        if (gm.shield > 0) { ctx.strokeStyle = "#22C55E"; ctx.lineWidth = 3; ctx.globalAlpha = .55 + .3 * Math.sin(gm.t * 10); ctx.beginPath(); ctx.arc(WHALE.x + 34, wy - 18, 46, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
        const tilt = gm.phase === "play" ? Math.max(-.35, Math.min(.25, -gm.vy / 2400)) : 0;
        ctx.save(); ctx.translate(WHALE.x + 34, wy - 10); ctx.rotate(tilt); ctx.translate(-(WHALE.x + 34), -(wy - 10));
        drawWhale(ctx, WHALE.x, wy - 6, gm.lives, gm.t, "#2496ED", gm.version || 0);
        ctx.restore();
      }
      // floating text
      ctx.font = "700 13px system-ui, sans-serif";
      gm.fx.forEach(f => { ctx.globalAlpha = 1 - f.t / .9; ctx.fillStyle = f.kind === "bad" ? "#DC2626" : "#16A34A"; ctx.fillText(f.text, f.x + 10, ground - f.y - 16 - f.t * 40); });
      ctx.globalAlpha = 1;
      // confetti (version-ups)
      if (confetti.length) {
        confetti.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.r += dt * 8; p.life -= dt; });
        confetti = confetti.filter(p => p.life > 0 && p.y < H + 20);
        confetti.forEach(p => { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.globalAlpha = Math.min(1, p.life); ctx.fillRect(-4, -2, 8, 4); ctx.restore(); });
      }
      // v4+ blackout: darkness with a spotlight around the whale
      if (gm.blackout > 0 && gm.phase === "play") {
        const a = Math.min(1, gm.blackout * 3, (1.8 - gm.blackout) * 6 + .2);
        const sp = ctx.createRadialGradient(WHALE.x + 34, wy - 20, 60, WHALE.x + 34, wy - 20, 210);
        sp.addColorStop(0, "rgba(2,6,23,0)"); sp.addColorStop(1, `rgba(2,6,23,${.93 * a})`);
        ctx.fillStyle = sp; ctx.fillRect(-10, 0, W + 20, H);
        ctx.fillStyle = `rgba(250,204,21,${.9 * a})`; ctx.font = "800 13px system-ui, sans-serif"; ctx.fillText("⚡ BLACKOUT", W - 70, 22);
      }
      // stage / version banner
      if (gm.banner && gm.t < gm.banner.until && gm.phase === "play") {
        const a = Math.min(1, (gm.banner.until - gm.t) * 2);
        ctx.globalAlpha = a;
        if (gm.banner.big) {
          const pop = 1 + Math.max(0, .25 - (3 - (gm.banner.until - gm.t))) * 1.6;
          ctx.save(); ctx.translate(W / 2, 40); ctx.scale(pop, pop);
          ctx.fillStyle = "rgba(15,23,42,.78)"; roundRect(ctx, -170, -22, 340, gm.banner.sub ? 56 : 40, 14); ctx.fill();
          const tg = ctx.createLinearGradient(-120, 0, 120, 0); tg.addColorStop(0, "#FACC15"); tg.addColorStop(.5, "#F472B6"); tg.addColorStop(1, "#60A5FA");
          ctx.fillStyle = tg; ctx.font = "900 20px system-ui, sans-serif"; ctx.fillText(`🚀 ${gm.banner.text.toUpperCase()}`, 0, -3);
          if (gm.banner.sub) { ctx.fillStyle = "#E2E8F0"; ctx.font = "600 11px system-ui, sans-serif"; ctx.fillText(gm.banner.sub, 0, 20); }
          ctx.restore();
        } else {
          ctx.fillStyle = mood[2]; ctx.font = "800 22px system-ui, sans-serif";
          ctx.fillText(`${gm.banner.text.toUpperCase()} stage`, W / 2, 34);
        }
        ctx.globalAlpha = 1;
      }
      // throttle React HUD updates to ~10/s
      if ((uiTick += dt) > .1 || gm.phase !== lastPhase) {
        uiTick = 0; lastPhase = gm.phase;
        setUi({ phase: gm.phase, score: Math.round(gm.score), stage: gm.stage, version: gm.version || 0, lives: gm.lives, shield: gm.shield, checks: gm.checks, failedAt: gm.failedAt, newBest: gm.newBest });
      }
    };
    raf.current = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf.current); io.disconnect(); ro.disconnect(); mo.disconnect(); mq.removeEventListener("change", onTheme); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const stageName = STAGES[ui.stage % STAGES.length];
  const share = async () => {
    const txt = `🐳 I shipped ${ui.score.toLocaleString("en-IN")} points through Subham's pipeline before it failed at ${ui.failedAt}. Beat that:`;
    toast((await copyText(`${txt} ${location.origin}/#prod`)) ? "Score copied, paste it anywhere" : "Couldn’t copy");
  };

  return (
    <div className="shipit" ref={boxRef} tabIndex={0} aria-label="Ship It game. Press space or tap to jump.">
      <div className="si-hud">
        <div className="si-stages" aria-label={`Stage: ${stageName}, version ${(ui.version || 0) + 1}`}>
          <span className={"si-ver v" + Math.min(4, (ui.version || 0) + 1)}>v{(ui.version || 0) + 1}</span>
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
                <button type="button" className="si-close" onClick={() => setShowRules(false)} aria-label="Close rules">✕</button>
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
                    <h4>Versions</h4>
                    <p>Finish all 8 stages to ship a new <b>version</b>. Every stage is faster, every version faster still, and each version upgrades your whale and adds a new hazard:</p>
                    <ul className="si-vers">
                      <li><span className="si-ver v2">v2</span><span>Gold cargo · <b>🦠 viruses</b> bounce: jump when low, run under when high</span></li>
                      <li><span className="si-ver v3">v3</span><span>Aura &amp; shades · <b>🧱 firewalls</b>: jump high or double-jump</span></li>
                      <li><span className="si-ver v4">v4+</span><span>Crown &amp; rainbow cargo · <b>⚡ blackouts</b>: only a spotlight stays on</span></li>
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
                <div><dt>Reached</dt><dd>v{(ui.version || 0) + 1} · {STAGES[ui.stage % 8]}</dd></div>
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
  const gr = r + 8 + 8 * pulse, glow = ctx.createRadialGradient(0, 0, r * .8, 0, 0, gr);
  glow.addColorStop(0, `rgba(239,68,68,${.55 + .3 * pulse})`); glow.addColorStop(1, "rgba(239,68,68,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, gr, 0, Math.PI * 2); ctx.fill();
  const disc = ctx.createRadialGradient(-r * .3, -r * .35, r * .1, 0, 0, r);
  disc.addColorStop(0, "#F87171"); disc.addColorStop(.55, "#DC2626"); disc.addColorStop(1, "#7F1D1D");
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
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
