import React, { useCallback, useEffect, useRef, useState } from "react";
import { blip, setSound, soundOn } from "../lib/sound.js";
import { copyText, useToast } from "../lib/ui.jsx";
import * as Z from "../lib/zeroday.js";

/* ZERO DAY: neon arena shooter. The engine is lib/zeroday.js; this file draws it on a canvas (glow sprites, particles,
   screen shake) and lays a small HTML HUD and the menus over it. */

const BEST = "zd-best";
const readBest = () => { try { return JSON.parse(localStorage.getItem(BEST)) || { score: 0, wave: 0 }; } catch { return { score: 0, wave: 0 }; } };
const fmt = n => Math.round(n).toLocaleString("en-IN");
const TAU = Math.PI * 2;
const isTouch = () => matchMedia("(hover: none), (pointer: coarse)").matches;

// ---------- glow sprites: a radial gradient drawn once per colour, then stamped with "lighter" ----------
const glows = {};
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
function glow(color) {
  if (glows[color]) return glows[color];
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, rgba(color, .9)); g.addColorStop(.22, rgba(color, .45)); g.addColorStop(.55, rgba(color, .12)); g.addColorStop(1, rgba(color, 0));
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (glows[color] = c);
}
const stamp = (ctx, color, x, y, r, a = 1) => { ctx.globalAlpha = a; ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2); };

function sfxFor(e, now, last) {
  const t = type => { if (now - (last[type] || 0) < 55) return false; last[type] = now; return true; };
  switch (e.type) {
    case "kill": if (t("kill")) blip(e.kind === "boss" ? 90 : 420 + Math.random() * 500, e.kind === "boss" ? .14 : .035, e.kind === "boss" ? .6 : .07); break;
    case "coreHit": if (t("core")) blip(110, .09, .22); break;
    case "shipHit": blip(80, .14, .35); break;
    case "bomb": [880, 660, 440, 220].forEach((f, i) => setTimeout(() => blip(f, .08, .2), i * 60)); break;
    case "level": [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, .06, .14), i * 80)); break;
    case "wave": [392, 587].forEach((f, i) => setTimeout(() => blip(f, .06, .16), i * 120)); break;
    case "boss": [110, 98, 82].forEach((f, i) => setTimeout(() => blip(f, .12, .4), i * 260)); break;
    case "zap": if (t("zap")) blip(1400, .03, .05); break;
    case "orb": if (t("orb")) blip(1200 + Math.random() * 300, .015, .04); break;
    case "over": [330, 247, 196, 147].forEach((f, i) => setTimeout(() => blip(f, .1, .3), i * 170)); break;
    default:
  }
}

export default function ZeroDay() {
  const toast = useToast();
  const box = useRef(null), cv = useRef(null), G = useRef(null), vis = useRef(true), input = useRef({ tx: null, ty: null, keys: new Set() });
  const [ui, setUi] = useState({ phase: "menu" });
  const [best, setBest] = useState(readBest);
  const [sound, setSoundUi] = useState(soundOn);
  const [paused, setPaused] = useState(false);
  const [intro, setIntro] = useState(null);
  const [banner, setBanner] = useState(null);
  const pausedRef = useRef(false); pausedRef.current = paused;
  if (import.meta.env.DEV) window.__zd = G;   // for poking at the game from the console while developing

  const start = useCallback(() => {
    const w = box.current.offsetWidth;
    G.current = Z.newGame(w < 620 ? "tall" : "wide");
    input.current.tx = null; setPaused(false); setIntro(null); setBanner(null);
    setUi({ phase: "play", layout: G.current.layout });
    blip(660, .06, .08); setTimeout(() => blip(990, .06, .12), 90);
  }, []);
  const pick = useCallback(id => { const g = G.current; if (g && Z.choose(g, id)) { blip(990, .06, .1); setUi(u => ({ ...u, phase: "play", cards: null })); } }, []);
  const fireBomb = useCallback(() => { const g = G.current; if (g && !pausedRef.current && Z.bomb(g)) setUi(u => ({ ...u, bombs: g.bombs })); }, []);

  // ---------- the loop ----------
  useEffect(() => {
    const c = cv.current, ctx = c.getContext("2d");
    let raf, last = 0, W = 0, H = 0, dpr = 1, scale = 1, bg = null, bgKey = "", shake = 0, flash = 0, coreFlash = 0, hudT = 0, idleT = 9, layout = "wide";
    let parts = [], zaps = [], sfxLast = {};
    const io = new IntersectionObserver(es => { vis.current = es[0].isIntersecting; }, { threshold: .1 }); io.observe(box.current);

    const fit = () => {
      const g = G.current, L = g ? g.layout : (box.current.offsetWidth < 620 ? "tall" : "wide"), A = Z.LAYOUT[L];
      layout = L;
      W = c.parentElement.offsetWidth; H = Math.round(W * A.h / A.w);
      const maxH = L === "wide" ? 640 : 900; if (H > maxH) { H = maxH; }
      c.style.height = H + "px";
      dpr = Math.min(2, devicePixelRatio || 1);
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      scale = Math.min(W / A.w, H / A.h);
      bgKey = "";
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(c.parentElement);

    const background = (A) => {
      const key = `${W}x${H}:${dpr}`; if (bg && bgKey === key) return bg;
      bg = document.createElement("canvas"); bg.width = c.width; bg.height = c.height; bgKey = key;
      const x = bg.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = "#070B18"; x.fillRect(0, 0, W, H);
      const ox = (W - A.w * scale) / 2, oy = (H - A.h * scale) / 2, cell = 40 * scale;
      for (let i = 0, X = ox; X <= ox + A.w * scale + 1; X += cell, i++) { x.strokeStyle = i % 4 ? "rgba(70,120,255,.07)" : "rgba(70,140,255,.16)"; x.lineWidth = 1; x.beginPath(); x.moveTo(X, oy); x.lineTo(X, oy + A.h * scale); x.stroke(); }
      for (let i = 0, Y = oy; Y <= oy + A.h * scale + 1; Y += cell, i++) { x.strokeStyle = i % 4 ? "rgba(70,120,255,.07)" : "rgba(70,140,255,.16)"; x.beginPath(); x.moveTo(ox, Y); x.lineTo(ox + A.w * scale, Y); x.stroke(); }
      const v = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .25, W / 2, H / 2, Math.max(W, H) * .75);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.65)"); x.fillStyle = v; x.fillRect(0, 0, W, H);
      return bg;
    };
    const burst = (x, y, color, n, spd = 220, life = .55, size = 2.4) => {
      for (let i = 0; i < n && parts.length < 420; i++) { const a = Math.random() * TAU, s = spd * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (.5 + Math.random() * .7), max: life, color, size: size * (.6 + Math.random() * .8), k: "spark" }); }
    };
    const ring = (x, y, color, r = 40, life = .45, w = 3) => parts.push({ x, y, r0: 4, r, life, max: life, color, w, k: "ring" });
    const text = (x, y, s, color) => parts.push({ x, y, vy: -40, life: .9, max: .9, s, color, k: "text" });

    const handle = (g, e, now) => {
      sfxFor(e, now, sfxLast);
      const K = e.kind && Z.KINDS[e.kind];
      switch (e.type) {
        case "kill": burst(e.x, e.y, K.color, e.kind === "boss" ? 90 : e.kind === "ddos" ? 6 : 14, e.kind === "boss" ? 420 : 230); ring(e.x, e.y, K.color, e.r * 2.4, .4); if (e.kind === "boss") { shake = 22; flash = .6; } else if (e.r > 16) shake = Math.max(shake, 4); if (g.combo >= 10 && g.combo % 10 === 0) text(e.x, e.y - 14, `${g.combo}× COMBO`, "#FFD54A"); break;
        case "hit": if (Math.random() < .5) burst(e.x, e.y, e.color, 2, 140, .25, 1.8); break;
        case "coreHit": shake = Math.max(shake, 9); coreFlash = .35; ring(g.core.x, g.core.y, "#FF3B5C", g.core.r * 2.2, .4, 4); burst(e.x, e.y, "#FF3B5C", 12, 200); text(e.x, e.y, `−${e.dmg}`, "#FF6B81"); break;
        case "shipHit": shake = Math.max(shake, 14); flash = Math.max(flash, .25); ring(g.ship.x, g.ship.y, "#FF3B5C", 60, .5, 4); burst(g.ship.x, g.ship.y, "#FFFFFF", 18, 260); break;
        case "bomb": shake = 18; flash = .8; ring(e.x, e.y, "#FFFFFF", Math.max(g.w, g.h), .7, 10); ring(e.x, e.y, "#9FF7FF", Math.max(g.w, g.h) * .7, .9, 6); break;
        case "zap": zaps.push({ x: e.x, y: e.y, life: .22 }); burst(e.x, e.y, "#FFE45C", 8, 200, .3); break;
        case "fw": burst(e.x, e.y, "#29E7FF", 2, 120, .25, 1.6); break;
        case "latch": ring(e.x, e.y, "#29E7FF", 30, .4); break;
        case "drain": text(e.x, e.y, "CPU", "#29E7FF"); break;
        case "level": ring(g.ship.x, g.ship.y, "#FFD54A", 90, .6, 5); burst(g.ship.x, g.ship.y, "#FFD54A", 30, 260); setUi(u => ({ ...u, phase: "level", cards: g.cards })); break;
        case "wave": setBanner({ id: now, n: e.n, boss: e.boss }); break;
        case "clear": text(g.core.x, g.core.y - g.core.r - 20, `WAVE CLEAR +${100 * e.n}`, "#7CFF6B"); break;
        case "bossDown": text(e.x, e.y, "ZERO-DAY PATCHED!", "#FF2E88"); break;
        case "intro": setIntro({ id: now, text: e.text, kind: e.kind }); break;
        case "over": {
          shake = 26; flash = .7; burst(g.core.x, g.core.y, "#FF3B5C", 120, 420, 1.1);
          const b = readBest(), nb = { score: Math.max(b.score, g.score), wave: Math.max(b.wave, g.wave) };
          try { localStorage.setItem(BEST, JSON.stringify(nb)); } catch { /* private mode */ }
          setBest(nb);
          setTimeout(() => setUi({ phase: "over", score: g.score, wave: g.wave, kills: g.kills, combo: g.bestCombo, why: g.why, newBest: g.score > b.score }), 900);
          break;
        }
        default:
      }
    };

    // ---------- drawing ----------
    const drawCore = (g, t) => {
      const C = g.core, k = C.hp / C.max, col = k > .6 ? "#5CFFB0" : k > .3 ? "#FFD54A" : "#FF3B5C";
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, col, C.x, C.y, C.r * 3.2, .35 + .15 * Math.sin(t * 3) + coreFlash);
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      // the firewall ring
      if (g.st.fw) {
        const R = C.r + 48 + g.st.fw * 14;
        ctx.strokeStyle = "rgba(41,231,255,.55)"; ctx.lineWidth = 3; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -t * 60;
        ctx.beginPath(); ctx.arc(C.x, C.y, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(41,231,255,.12)"; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(C.x, C.y, R - 6, 0, TAU); ctx.stroke();
      }
      // hexagon
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * .2; ctx.lineTo(C.x + Math.cos(a) * C.r, C.y + Math.sin(a) * C.r); } ctx.closePath();
      ctx.fillStyle = coreFlash > 0 ? "#3A1020" : "#0E1A33"; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.stroke();
      // pods orbiting inside
      for (let i = 0; i < 3; i++) { const a = t * 1.6 + i * TAU / 3; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(C.x + Math.cos(a) * C.r * .48, C.y + Math.sin(a) * C.r * .48, 4.5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = "#E8F4FF"; ctx.font = "800 11px ui-monospace, Menlo, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("PROD", C.x, C.y);
      // health arc
      ctx.strokeStyle = "rgba(255,255,255,.1)"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(C.x, C.y, C.r + 10, 0, TAU); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(C.x, C.y, C.r + 10, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke(); ctx.lineCap = "butt";
    };
    const drawEnemy = (g, e, t) => {
      const K = Z.KINDS[e.kind], col = e.flash > 0 ? "#FFFFFF" : K.color;
      ctx.globalCompositeOperation = "lighter"; stamp(ctx, K.color, e.x, e.y, e.r * 2.6, e.kind === "boss" ? .55 : .4); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      const a = Math.atan2(g.core.y - e.y, g.core.x - e.x);
      ctx.save(); ctx.translate(e.x, e.y);
      ctx.fillStyle = rgba(K.color, .22); ctx.strokeStyle = col; ctx.lineWidth = 2.2;
      if (e.kind === "bug") {
        ctx.rotate(a);
        ctx.lineWidth = 1.8; for (let i = -1; i <= 1; i++) { const w = Math.sin(e.t * 18 + i) * 3; ctx.beginPath(); ctx.moveTo(i * 5, -4); ctx.lineTo(i * 5 + w, -e.r - 1); ctx.moveTo(i * 5, 4); ctx.lineTo(i * 5 - w, e.r + 1); ctx.stroke(); }
        ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * .7, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-e.r, 0); ctx.lineTo(e.r, 0); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(e.r * .75, -3, 1.8, 0, TAU); ctx.arc(e.r * .75, 3, 1.8, 0, TAU); ctx.fill();
      } else if (e.kind === "ddos") {
        ctx.rotate(e.t * 5); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -e.r); ctx.lineTo(e.r, 0); ctx.lineTo(0, e.r); ctx.lineTo(-e.r, 0); ctx.closePath(); ctx.fill();
      } else if (e.kind === "leak" || e.kind === "leaklet") {
        ctx.beginPath(); for (let i = 0; i <= 14; i++) { const q = i * TAU / 14, rr = e.r * (1 + .13 * Math.sin(q * 3 + e.t * 4 + e.wob)); ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(-e.r * .3, -e.r * .35, e.r * .22, 0, TAU); ctx.fill();
      } else if (e.kind === "miner") {
        ctx.rotate(e.t * (e.latched != null ? 9 : 3)); ctx.beginPath(); for (let i = 0; i < 16; i++) { const q = i * TAU / 16, rr = i % 2 ? e.r * .62 : e.r; ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
      } else if (e.kind === "ransom") {
        ctx.rotate(Math.sin(e.t * 2) * .15);
        const s = e.r * .8; ctx.beginPath(); ctx.roundRect(-s, -s * .45, s * 2, s * 1.45, 5); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -s * .45, s * .55, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, s * .2, 3.2, 0, TAU); ctx.fill(); ctx.fillRect(-1.3, s * .2, 2.6, s * .4);
      } else if (e.kind === "boss") {
        const j = () => (Math.random() - .5) * 5;
        ctx.globalCompositeOperation = "lighter";
        for (const [c2, dx] of [["#00E5FF", -3 + j()], ["#FF2E88", 3 + j()]]) { ctx.strokeStyle = c2; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(dx, 0, e.r, 0, TAU); ctx.stroke(); }
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "rgba(40,0,25,.85)"; ctx.beginPath(); ctx.arc(0, 0, e.r - 2, 0, TAU); ctx.fill();
        ctx.fillStyle = e.flash > 0 ? "#fff" : "#FF2E88";
        ctx.beginPath(); ctx.moveTo(-e.r * .6, -e.r * .25); ctx.lineTo(-e.r * .12, -e.r * .05); ctx.lineTo(-e.r * .55, e.r * .08); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(e.r * .6, -e.r * .25); ctx.lineTo(e.r * .12, -e.r * .05); ctx.lineTo(e.r * .55, e.r * .08); ctx.closePath(); ctx.fill();
        for (let i = 0; i < 5; i++) ctx.fillRect(-e.r * .4 + i * e.r * .18, e.r * .35, e.r * .1, e.r * .22);
        if (Math.random() < .25) { ctx.fillStyle = "rgba(0,229,255,.5)"; ctx.fillRect(-e.r + Math.random() * e.r, -e.r + Math.random() * e.r * 2, e.r * .8, 3); }
        ctx.font = "900 11px ui-monospace, Menlo, monospace"; ctx.textAlign = "center"; ctx.fillStyle = "#FFD1E8"; ctx.fillText("0-DAY", 0, -e.r * .6);
      }
      ctx.restore();
      if ((e.kind === "ransom" || e.kind === "leak") && e.hp < e.max) { const w = e.r * 2; ctx.fillStyle = "rgba(255,255,255,.15)"; ctx.fillRect(e.x - w / 2, e.y - e.r - 9, w, 3.5); ctx.fillStyle = K.color; ctx.fillRect(e.x - w / 2, e.y - e.r - 9, w * Math.max(0, e.hp / e.max), 3.5); }
    };
    const drawShip = (g, t) => {
      const s = g.ship;
      if (s.inv > 0 && Math.floor(t * 20) % 2) return;
      ctx.globalCompositeOperation = "lighter"; stamp(ctx, "#29E7FF", s.x, s.y, 42, .5);
      // thruster
      const sp = Math.hypot(s.vx, s.vy);
      if (sp > 30) { const ba = Math.atan2(s.vy, s.vx) + Math.PI; stamp(ctx, "#FF9F43", s.x + Math.cos(ba) * 14, s.y + Math.sin(ba) * 14, 10 + Math.random() * 6, .8); }
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang);
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-11, -12); ctx.lineTo(-6, 0); ctx.lineTo(-11, 12); ctx.closePath();
      ctx.fillStyle = "#0B2236"; ctx.fill(); ctx.strokeStyle = "#9FF7FF"; ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.stroke();
      ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.arc(3, 0, 3, 0, TAU); ctx.fill();
      ctx.restore();
      for (let i = 0; i < g.st.drones; i++) {
        const a = g.t * 2.4 + i * TAU / g.st.drones, x = s.x + Math.cos(a) * 34, y = s.y + Math.sin(a) * 34;
        ctx.globalCompositeOperation = "lighter"; stamp(ctx, "#7CFF6B", x, y, 14, .6); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
        ctx.fillStyle = "#7CFF6B"; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y); ctx.closePath(); ctx.fill();
      }
    };

    const frame = now => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
      if (!vis.current) return;
      const g = G.current, running = g && g.phase === "play" && !pausedRef.current;
      // stay cheap while nothing moves (menus, cards, pause): a few redraws a second
      idleT += dt; if (!running && idleT < .2 && !parts.length) return; idleT = 0;
      if (g && layout !== g.layout) fit();
      if (running) {
        const I = input.current, k = I.keys;
        const dx = (k.has("ArrowRight") || k.has("KeyD") ? 1 : 0) - (k.has("ArrowLeft") || k.has("KeyA") ? 1 : 0);
        const dy = (k.has("ArrowDown") || k.has("KeyS") ? 1 : 0) - (k.has("ArrowUp") || k.has("KeyW") ? 1 : 0);
        if (dx || dy) I.tx = null;
        Z.step(g, dt, { dx, dy, tx: I.tx, ty: I.ty });
      }
      if (g) { for (const e of g.events) handle(g, e, now); g.events.length = 0; }
      // ---- draw ----
      const A = Z.LAYOUT[g ? g.layout : layout], ox = (W - A.w * scale) / 2, oy = (H - A.h * scale) / 2;
      shake = Math.max(0, shake - dt * 40); flash = Math.max(0, flash - dt * 2.2); coreFlash = Math.max(0, coreFlash - dt);
      const sx = shake ? (Math.random() - .5) * shake : 0, sy = shake ? (Math.random() - .5) * shake : 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(background(A), 0, 0);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (ox + sx), dpr * (oy + sy));
      const t = g ? g.t : now / 1000;
      if (!g) {   // the menu: an idle core with a few drifting bugs
        drawCore({ core: { x: A.w / 2, y: A.h / 2, r: 40, hp: 100, max: 100 }, st: { fw: 1 } }, t);
        return;
      }
      // orbs (commits)
      ctx.globalCompositeOperation = "lighter";
      for (const o of g.orbs) stamp(ctx, "#FFD54A", o.x, o.y, 12, .8);
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.fillStyle = "#FFE98A";
      for (const o of g.orbs) { ctx.beginPath(); ctx.moveTo(o.x, o.y - 4); ctx.lineTo(o.x + 4, o.y); ctx.lineTo(o.x, o.y + 4); ctx.lineTo(o.x - 4, o.y); ctx.closePath(); ctx.fill(); }
      drawCore(g, t);
      for (const e of g.enemies) drawEnemy(g, e, t);
      // bullets
      ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
      ctx.strokeStyle = "#9FF7FF"; ctx.lineWidth = 3.2; ctx.globalAlpha = 1; ctx.beginPath();
      for (const b of g.bullets) { ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * .022, b.y - b.vy * .022); } ctx.stroke();
      for (const s of g.shots) stamp(ctx, "#FF2E88", s.x, s.y, 13, .9);
      ctx.globalAlpha = 1; ctx.fillStyle = "#FFD1E8"; for (const s of g.shots) { ctx.beginPath(); ctx.arc(s.x, s.y, 3.5, 0, TAU); ctx.fill(); }
      ctx.globalCompositeOperation = "source-over"; ctx.lineCap = "butt";
      drawShip(g, t);
      // lightning
      for (let i = zaps.length - 1; i >= 0; i--) {
        const z = zaps[i]; z.life -= dt; if (z.life <= 0) { zaps.splice(i, 1); continue; }
        ctx.globalAlpha = z.life / .22; ctx.strokeStyle = "#FFE45C"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(z.x + (Math.random() - .5) * 40, -10);
        for (let k = 1; k <= 7; k++) ctx.lineTo(z.x + (Math.random() - .5) * 26 * (1 - k / 8), -10 + (z.y + 10) * k / 7); ctx.stroke(); ctx.globalAlpha = 1;
      }
      // particles
      const pdt = running ? dt : dt * .3;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life -= pdt; if (p.life <= 0) { parts.splice(i, 1); continue; }
        const k = p.life / p.max;
        if (p.k === "spark") { p.x += p.vx * pdt; p.y += p.vy * pdt; p.vx *= .92; p.vy *= .92; ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = k; ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
        else if (p.k === "ring") { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = k; ctx.strokeStyle = p.color; ctx.lineWidth = p.w * k + .5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + (p.r - p.r0) * (1 - k * k), 0, TAU); ctx.stroke(); }
        else { p.y += p.vy * pdt; ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = Math.min(1, k * 2); ctx.font = "900 13px ui-monospace, Menlo, monospace"; ctx.textAlign = "center"; ctx.fillStyle = p.color; ctx.fillText(p.s, p.x, p.y); }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (flash > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,255,255,${Math.min(.6, flash * .5)})`; ctx.fillRect(0, 0, c.width, c.height); }
      if (g.core.hp / g.core.max < .25 && g.phase === "play") { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,30,60,${.08 + .06 * Math.sin(now / 120)})`; ctx.fillRect(0, 0, c.width, c.height); }
      // HUD numbers, ten times a second
      hudT += dt; if (hudT > .1 && g.phase === "play") {
        hudT = 0; const boss = g.enemies.find(e => e.kind === "boss");
        setUi(u => ({ ...u, wave: g.wave, score: g.score, combo: g.combo, core: g.core.hp / g.core.max, hp: g.ship.hp, bombs: g.bombs, xp: g.xp / g.need, level: g.level, boss: boss ? boss.hp / boss.max : null }));
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);

  useEffect(() => { if (!intro) return; const t = setTimeout(() => setIntro(null), 3600); return () => clearTimeout(t); }, [intro]);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 2200); return () => clearTimeout(t); }, [banner]);

  // ---------- input ----------
  useEffect(() => {
    const keys = input.current.keys;
    const playing = () => vis.current && G.current && G.current.phase !== "over" && ui.phase !== "menu" && ui.phase !== "over";
    const down = e => {
      if (!playing() || e.target.closest("input, textarea, [contenteditable]")) return;
      const g = G.current;
      if (g.phase === "level" && ["Digit1", "Digit2", "Digit3"].includes(e.code)) { const id = g.cards[+e.code.slice(-1) - 1]; if (id) pick(id); e.preventDefault(); return; }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)) { keys.add(e.code); e.preventDefault(); }
      if (e.code === "Space" || e.code === "KeyB") { e.preventDefault(); fireBomb(); }
      if (e.code === "KeyP" || e.code === "Escape") { e.preventDefault(); setPaused(p => !p); }
    };
    const up = e => keys.delete(e.code);
    const blur = () => keys.clear();
    addEventListener("keydown", down); addEventListener("keyup", up); addEventListener("blur", blur);
    return () => { removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("blur", blur); };
  }, [ui.phase, pick, fireBomb]);

  const drag = useRef(null);
  const toArena = (e) => {
    const g = G.current, r = cv.current.getBoundingClientRect(), A = Z.LAYOUT[g.layout];
    const s = Math.min(r.width / A.w, r.height / A.h), ox = (r.width - A.w * s) / 2, oy = (r.height - A.h * s) / 2;
    return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s, s };
  };
  const onDown = e => {
    const g = G.current; if (!g || g.phase !== "play") return;
    if (e.pointerType !== "mouse") { e.preventDefault(); const p = toArena(e); drag.current = { id: e.pointerId, px: p.x, py: p.y, sx: g.ship.x, sy: g.ship.y }; cv.current.setPointerCapture(e.pointerId); input.current.tx = g.ship.x; input.current.ty = g.ship.y; }
  };
  const onMove = e => {
    const g = G.current; if (!g || g.phase !== "play") return;
    const p = toArena(e);
    if (e.pointerType === "mouse") { input.current.tx = p.x; input.current.ty = p.y; return; }
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    input.current.tx = d.sx + (p.x - d.px) * 1.35; input.current.ty = d.sy + (p.y - d.py) * 1.35;   // relative drag: the finger never hides the drone
  };
  const onUp = e => { if (drag.current && drag.current.id === e.pointerId) drag.current = null; };

  const g = G.current, touch = typeof window !== "undefined" && isTouch();
  const share = async () => toast((await copyText(`👾 I defended prod to wave ${ui.wave} with ${fmt(ui.score)} points in ZERO DAY, Subham’s chaos lab game. Beat that: ${location.origin}/#prod`)) ? "Score copied, paste it anywhere" : "Couldn’t copy");

  return (
    <div className={"zd" + (ui.phase === "play" && !paused ? " live" : "") + (ui.layout === "tall" ? " tall" : "")} ref={box}>
      <div className="zd-stage">
        <canvas ref={cv} className="zd-cv" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} aria-label="ZERO DAY arena" />

        {ui.phase !== "menu" && g && (
          <div className="zd-hud" aria-hidden={ui.phase !== "play"}>
            <div className="zd-hl">
              <span className="zd-wave">WAVE <b>{ui.wave || 1}</b></span>
              <span className="zd-hearts">{Array.from({ length: Math.max(3, ui.hp || 0) }, (_, i) => <i key={i} className={i < (ui.hp ?? 3) ? "on" : ""}>♥</i>)}</span>
            </div>
            <div className="zd-core" title="Prod uptime: if it hits zero, prod is down">
              <span>PROD</span><i><i style={{ transform: `scaleX(${Math.max(0, ui.core ?? 1)})` }} className={(ui.core ?? 1) < .3 ? "low" : (ui.core ?? 1) < .6 ? "mid" : ""} /></i>
            </div>
            <div className="zd-hr">
              <span className="zd-score">{fmt(ui.score || 0)}</span>
              {ui.combo >= 3 && <span className="zd-combo" key={Math.floor(ui.combo / 5)}>{ui.combo}× combo</span>}
            </div>
            {ui.boss != null && <div className="zd-boss"><span>💀 ZERO-DAY</span><i><i style={{ transform: `scaleX(${Math.max(0, ui.boss)})` }} /></i></div>}
            <div className="zd-xp"><span>LV {ui.level || 1}</span><i><i style={{ transform: `scaleX(${Math.min(1, ui.xp || 0)})` }} /></i></div>
          </div>
        )}
        {ui.phase !== "menu" && ui.phase !== "over" && g && (
          <div className="zd-btns">
            <button type="button" className="zd-bomb" disabled={!ui.bombs} onClick={fireBomb} aria-label={`Rollback bomb, ${ui.bombs || 0} left`}>⏪<b>{ui.bombs ?? g.bombs}</b><small>{touch ? "rollback" : "space"}</small></button>
            <button type="button" className="zd-sq" onClick={() => setPaused(p => !p)} aria-label={paused ? "Resume" : "Pause"}>{paused ? "▶" : "❚❚"}</button>
            <button type="button" className="zd-sq" onClick={() => { setSoundUi(setSound(!sound)); if (!sound) blip(880, .06, .08); }} aria-pressed={sound} aria-label={sound ? "Turn sound off" : "Turn sound on"}>{sound ? "🔊" : "🔇"}</button>
          </div>
        )}

        {intro && ui.phase === "play" && <div className="zd-intro" key={"i" + intro.id} role="status"><span className={"zd-dot " + intro.kind} />{intro.text}</div>}
        {banner && ui.phase === "play" && <div className={"zd-banner" + (banner.boss ? " boss" : "")} key={"b" + banner.id}><b>{banner.boss ? "⚠ BOSS WAVE" : `WAVE ${banner.n}`}</b>{banner.boss && <small>A ZERO-DAY EXPLOIT IS INCOMING</small>}</div>}

        {ui.phase === "menu" && (
          <div className="zd-over zd-menu">
            <span className="zd-tag">Chaos Lab · arcade</span>
            <h3 className="zd-logo" data-text="ZERO DAY">ZERO DAY</h3>
            <p className="zd-sub">Prod is under attack. Fly the ops drone, blast every threat, and keep the cluster alive.</p>
            <ul className="zd-how">
              <li><b>{touch ? "👆" : "🖱️"}</b>{touch ? "Drag anywhere to fly" : "Move the mouse (or WASD) to fly"}</li>
              <li><b>🔫</b>Your drone fires by itself</li>
              <li><b>⭐</b>Grab commits to level up</li>
            </ul>
            <button type="button" className="zd-play" onClick={start}>▶ PLAY</button>
            {best.score > 0 && <p className="zd-best">BEST {fmt(best.score)} · WAVE {best.wave} · {Z.rankOf(best.wave)}</p>}
          </div>
        )}
        {ui.phase === "level" && ui.cards && (
          <div className="zd-over zd-level">
            <h3>LEVEL UP!</h3>
            <p className="zd-sub">Deploy a tool</p>
            <div className="zd-cards">
              {ui.cards.map((id, i) => { const c = Z.CARDS[id], n = (g.picks[id] || 0); return (
                <button key={id} type="button" className="zd-card" style={{ animationDelay: i * 70 + "ms" }} onClick={() => pick(id)}>
                  {!touch && <kbd>{i + 1}</kbd>}
                  <span className="zd-ci" aria-hidden="true">{c.icon}</span>
                  <b>{c.name}</b>{n > 0 && <em>LV {n + 1}</em>}
                  <span className="zd-cf">{c.fx}</span>
                  <small>IRL: {c.irl}</small>
                </button>
              ); })}
            </div>
          </div>
        )}
        {paused && ui.phase === "play" && (
          <div className="zd-over"><h3>PAUSED</h3><button type="button" className="zd-play" onClick={() => setPaused(false)}>▶ RESUME</button></div>
        )}
        {ui.phase === "over" && (
          <div className="zd-over zd-end">
            <h3 className="zd-logo small" data-text={ui.why === "ship" ? "DRONE DOWN" : "PROD IS DOWN"}>{ui.why === "ship" ? "DRONE DOWN" : "PROD IS DOWN"}</h3>
            <div className="zd-stats">
              <div><small>Score</small><b>{fmt(ui.score)}</b></div>
              <div><small>Wave</small><b>{ui.wave}</b></div>
              <div><small>Kills</small><b>{fmt(ui.kills)}</b></div>
              <div><small>Best combo</small><b>{ui.combo}×</b></div>
            </div>
            <p className="zd-best">{ui.newBest ? "🏆 NEW BEST!" : `BEST ${fmt(best.score)}`} · RANK: {Z.rankOf(ui.wave)}</p>
            <div className="zd-row">
              <button type="button" className="zd-play" onClick={start}>↻ AGAIN</button>
              <button type="button" className="zd-ghost" onClick={share}>Share</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
