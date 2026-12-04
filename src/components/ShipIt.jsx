import React, { useCallback, useEffect, useRef, useState } from "react";
import { newRun, step, jump, STAGES, WHALE } from "../lib/shipit.js";
import { blip, splashSound, setSound, soundOn } from "../lib/sound.js";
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

/* One world per version. v1 is the original daytime sky (coloured by stage); the rest get more dramatic as you level up. */
const WORLDS = [
  { name: "day" },
  { name: "sunset", sky: ["#3F2F7A", "#C4527A", "#FF9F68", "#FFD29A"], cloud: "rgba(255,214,226,.5)", sea: ["rgba(255,140,105,.42)", "rgba(96,40,110,.66)"], line: "#FFB08A", foam: "rgba(255,236,214,.75)" },
  { name: "night", sky: ["#050923", "#141A4D", "#2C2566"], cloud: "rgba(170,180,255,.07)", sea: ["rgba(56,100,200,.36)", "rgba(6,10,40,.85)"], line: "#93C5FD", foam: "rgba(191,219,254,.45)", stars: 1, glow: "147,197,253" },
  { name: "aurora", sky: ["#01030C", "#041327", "#0A2A3A"], sea: ["rgba(20,184,166,.30)", "rgba(1,24,32,.9)"], line: "#5EEAD4", foam: "rgba(153,246,228,.5)", stars: 1, glow: "94,234,212" }
];

function drawWorld(ctx, v, a, { W, H, ground, gm, dark, mood, clouds, stars, wave, waterPath, scene }) {
  const w = WORLDS[v], t = gm.t;
  ctx.save();
  ctx.globalAlpha = a;
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  const cols = w.sky || [mood[0], mood[1]];
  cols.forEach((c, i) => sky.addColorStop(i / (cols.length - 1), c));
  ctx.fillStyle = sky; ctx.fillRect(-10, 0, W + 20, H);
  // stars (slow parallax, twinkling)
  if (w.stars) {
    ctx.fillStyle = "#fff";
    for (const s of stars) {
      const x = ((s.x * W - gm.dist * .015 * s.r) % W + W) % W, tw = .35 + .65 * Math.abs(Math.sin(t * 1.8 + s.ph));
      ctx.globalAlpha = a * tw; ctx.fillRect(x, s.y * ground, s.r * 1.6, s.r * 1.6);
    }
    ctx.globalAlpha = a;
  }
  // sunset: a big sun sinking into the sea
  if (w.name === "sunset") {
    const sx = W * .7, sy = ground - 4;
    const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, 170); g.addColorStop(0, "rgba(255,214,140,.75)"); g.addColorStop(1, "rgba(255,170,120,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 170, 0, Math.PI * 2); ctx.fill();
    const d = ctx.createLinearGradient(0, sy - 44, 0, sy + 10); d.addColorStop(0, "#FFF4C7"); d.addColorStop(1, "#FF8A4C");
    ctx.fillStyle = d; ctx.beginPath(); ctx.arc(sx, sy, 44, 0, Math.PI * 2); ctx.fill();
    // a few birds
    ctx.strokeStyle = "rgba(60,30,70,.55)"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const bx = ((W * (.2 + i * .13) - gm.dist * .05) % (W + 60) + W + 60) % (W + 60) - 30, by = 46 + i * 14 + Math.sin(t * 2 + i) * 4, f = 4 + Math.sin(t * 9 + i * 2) * 2;
      ctx.beginPath(); ctx.moveTo(bx - 7, by - f); ctx.quadraticCurveTo(bx - 3, by - 1, bx, by); ctx.quadraticCurveTo(bx + 3, by - 1, bx + 7, by - f); ctx.stroke();
    }
  }
  // night: a crescent moon
  if (w.name === "night") {
    const mx = W * .8, my = 58;
    const g = ctx.createRadialGradient(mx, my, 8, mx, my, 95); g.addColorStop(0, "rgba(199,210,254,.45)"); g.addColorStop(1, "rgba(199,210,254,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 95, 0, Math.PI * 2); ctx.fill();
    // crescent: clip out the shadow disc so the glow shows through it
    ctx.save(); ctx.beginPath(); ctx.rect(mx - 40, my - 40, 80, 80); ctx.arc(mx + 9, my - 5, 17.5, 0, Math.PI * 2); ctx.clip("evenodd");
    ctx.fillStyle = "#F1F5FF"; ctx.beginPath(); ctx.arc(mx, my, 20, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // aurora: glowing ribbons that drift and ripple, plus the odd shooting star
  if (w.name === "aurora") {
    ctx.globalCompositeOperation = "lighter";
    const bands = [["52,211,153", 30], ["168,85,247", 56], ["45,212,191", 84]];
    bands.forEach(([c, base], b) => {
      const top = x => base + Math.sin(x * .007 + t * .55 + b * 2) * 16 + Math.sin(x * .021 - t * .9 + b) * 6;
      const g = ctx.createLinearGradient(0, base - 24, 0, base + 80);
      g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(.3, `rgba(${c},${.24 + .1 * Math.sin(t * 1.3 + b)})`); g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g; ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 14) x === -10 ? ctx.moveTo(x, top(x)) : ctx.lineTo(x, top(x));
      for (let x = W + 10; x >= -10; x -= 14) ctx.lineTo(x, top(x) + 40 + Math.sin(x * .013 + t * 1.1 + b) * 12);
      ctx.closePath(); ctx.fill();
    });
    const cyc = t % 5, n = Math.floor(t / 5);
    if (cyc < .7) {
      const p = cyc / .7, x0 = W * (.55 + (n * .37 % .4)), y0 = 18 + (n * 23 % 40), x = x0 - p * 260, y = y0 + p * 90;
      const g = ctx.createLinearGradient(x, y, x + 70, y - 24); g.addColorStop(0, `rgba(255,255,255,${.9 * (1 - p)})`); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 70, y - 24); ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  // clouds
  const cloud = w.name === "day" ? (dark ? "rgba(255,255,255,.07)" : "rgba(255,255,255,.85)") : w.cloud;
  if (cloud) {
    ctx.fillStyle = cloud;
    clouds.forEach(c => { ctx.beginPath(); ctx.ellipse(c.x, c.y, 34 * c.s, 13 * c.s, 0, 0, Math.PI * 2); ctx.ellipse(c.x + 22 * c.s, c.y - 7 * c.s, 22 * c.s, 12 * c.s, 0, 0, Math.PI * 2); ctx.fill(); });
  }
  // the current pipeline stage's scenery on the horizon and in the sky
  if (scene) scene(w, a);
  // sea
  const sea = ctx.createLinearGradient(0, ground - 4, 0, H);
  const sc = w.sea || (dark ? ["rgba(56,189,248,.30)", "rgba(14,116,144,.45)"] : ["rgba(56,189,248,.32)", "rgba(2,132,199,.42)"]);
  sea.addColorStop(0, sc[0]); sea.addColorStop(1, sc[1]);
  waterPath(0, 1); ctx.lineTo(W + 10, H + 2); ctx.lineTo(-10, H + 2); ctx.closePath(); ctx.fillStyle = sea; ctx.fill();
  // light on the water: sun / moon reflection, or glowing plankton
  if (w.name === "sunset" || w.name === "night") {
    const rx = w.name === "sunset" ? W * .7 : W * .8;
    ctx.strokeStyle = w.name === "sunset" ? "rgba(255,226,160,.8)" : "rgba(226,232,255,.6)"; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const len = (34 - i * 5) * (.65 + .35 * Math.sin(t * 3 + i * 1.7)), y = ground + 7 + i * 5;
      ctx.beginPath(); ctx.moveTo(rx - len, y); ctx.lineTo(rx + len, y); ctx.stroke();
    }
  }
  if (w.glow) {
    ctx.fillStyle = `rgb(${w.glow})`;
    for (let i = 0; i < 18; i++) {
      const x = ((i * 131 - gm.dist) % (W + 40) + W + 40) % (W + 40) - 20, y = ground + 6 + (i % 3) * 7 + wave(x) * .6;
      ctx.globalAlpha = a * (.25 + .6 * Math.abs(Math.sin(t * 2.4 + i)));
      ctx.beginPath(); ctx.arc(x, y, 1.4 + (i % 2), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = a;
  }
  ctx.lineJoin = "round"; ctx.strokeStyle = w.line || (dark ? "#7DD3FC" : "#0EA5E9"); ctx.lineWidth = 2.2; waterPath(0, 1); ctx.stroke();
  ctx.strokeStyle = w.foam || (dark ? "rgba(186,230,253,.35)" : "rgba(255,255,255,.75)"); ctx.lineWidth = 1.5;
  ctx.setLineDash([18, 22]); ctx.lineDashOffset = gm.dist % 40; waterPath(11, .7); ctx.stroke();
  ctx.setLineDash([8, 26]); ctx.lineDashOffset = (gm.dist * .6) % 34; ctx.globalAlpha = a * .7; waterPath(22, .5); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/* ---- stage scenery: one little world per pipeline stage, drawn as soft silhouettes behind the sea ---- */
const sceneColor = (w, dark, accent) => w.name === "day" ? accent : w.name === "sunset" ? "#4A2350" : "#B8C6FF";
// repeat a drawing across the screen, scrolling at a fraction of the game speed (parallax)
function tile(W, dist, par, period, off, fn) { const s = ((dist * par + off) % period + period) % period; for (let x = -s - period; x < W + period; x += period) fn(x); }
function drawStage(ctx, st, { W, ground, t, dist, col, dark }) {
  const base = ctx.globalAlpha;
  ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = "round"; ctx.lineJoin = "round";
  const soft = a => { ctx.globalAlpha = base * a; };
  if (st === 0) {            // Plan: blueprint grid and pinned sticky notes
    soft(.13); ctx.lineWidth = 1; ctx.beginPath();
    const off = (dist * .05) % 28;
    for (let x = -off; x < W; x += 28) { ctx.moveTo(x, 0); ctx.lineTo(x, ground); }
    for (let y = 14; y < ground; y += 28) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    tile(W, dist, .18, 420, 0, x => {
      [[60, 62, -.08], [250, 104, .06]].forEach(([dx, y, r], i) => {
        ctx.save(); ctx.translate(x + dx, y + Math.sin(t * 1.5 + i) * 3); ctx.rotate(r + Math.sin(t + i) * .03);
        soft(.16); ctx.fillRect(-20, -18, 40, 36); soft(.3); ctx.fillRect(-20, -18, 40, 6);
        soft(.24); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-13, -2); ctx.lineTo(11, -2); ctx.moveTo(-13, 6); ctx.lineTo(5, 6); ctx.stroke();
        ctx.restore();
      });
    });
    soft(.35); ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);           // a dashed route drawn across the plan
    ctx.beginPath(); for (let x = 0; x <= W; x += 10) { const y = 150 + Math.sin((x + dist * .1) * .012) * 24; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
  } else if (st === 1) {     // Code: brackets and symbols drifting in the sky
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    tile(W, dist, .22, 330, 0, x => {
      [["{ }", 40, 54, 34], ["</>", 150, 110, 30], ["=>", 250, 44, 26], ["( )", 90, 170, 24], [";", 300, 150, 34], ["[ ]", 210, 190, 22]].forEach(([g, dx, y, sz], i) => {
        soft(.22 + .08 * Math.sin(t * 2 + i)); ctx.font = `800 ${sz}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillText(g, x + dx, y + Math.sin(t * 1.3 + i * 1.7) * 5);
      });
    });
    soft(.3); tile(W, dist, .4, 90, 0, x => { ctx.fillRect(x, ground - 9, 3, 9); if (Math.sin(t * 6 + x) > 0) ctx.fillRect(x + 6, ground - 9, 16, 3); });   // blinking cursors on the horizon
  } else if (st === 2) {     // Build: tower cranes, scaffolding and turning gears
    tile(W, dist, .3, 380, 0, x => {
      soft(.3); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 60, ground); ctx.lineTo(x + 60, ground - 110); ctx.moveTo(x + 20, ground - 104); ctx.lineTo(x + 150, ground - 104); ctx.stroke();   // mast + jib
      ctx.lineWidth = 1.2; ctx.beginPath(); for (let y = ground; y > ground - 108; y -= 12) { ctx.moveTo(x + 55, y); ctx.lineTo(x + 65, y - 12); } ctx.stroke();
      const sw = Math.sin(t * 1.6) * 6; ctx.beginPath(); ctx.moveTo(x + 130, ground - 104); ctx.lineTo(x + 130 + sw, ground - 64); ctx.stroke();
      ctx.fillRect(x + 122 + sw, ground - 64, 16, 10);                                                                  // swinging load
      soft(.22); ctx.lineWidth = 2; ctx.strokeRect(x + 200, ground - 70, 70, 70);                                         // scaffolding
      ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo(x + 200, ground - i * 17.5); ctx.lineTo(x + 270, ground - i * 17.5); } ctx.moveTo(x + 235, ground - 70); ctx.lineTo(x + 235, ground); ctx.stroke();
      soft(.15); ctx.fillRect(x + 200, ground - 35, 70, 35);
    });
    tile(W, dist, .12, 420, 100, x => { [[x + 40, 60, 22, 1], [x + 72, 82, 14, -1.6]].forEach(([gx, gy, r, sp]) => gear(ctx, gx, gy, r, t * sp, soft)); });
  } else if (st === 3) {     // Test: an island lab of flasks bubbling, with pass / fail flags
    tile(W, dist, .25, 400, 0, x => {
      soft(.22); ctx.beginPath(); ctx.ellipse(x + 130, ground + 6, 120, 26, 0, Math.PI, 0); ctx.fill();
      [[80, 50], [130, 66], [180, 44]].forEach(([dx, h], i) => {
        const fx = x + dx, fy = ground - 18;
        soft(.32); ctx.beginPath(); ctx.moveTo(fx - 5, fy - h); ctx.lineTo(fx + 5, fy - h); ctx.lineTo(fx + 5, fy - h * .55); ctx.lineTo(fx + 18, fy); ctx.lineTo(fx - 18, fy); ctx.lineTo(fx - 5, fy - h * .55); ctx.closePath(); ctx.fill();
        for (let b = 0; b < 3; b++) { const p = (t * .6 + b / 3 + i * .27) % 1; soft(.35 * (1 - p)); ctx.beginPath(); ctx.arc(fx + Math.sin(p * 9 + b) * 5, fy - h - p * 50, 2.5 + b, 0, Math.PI * 2); ctx.fill(); }
      });
      [[300, "✓"], [350, "✗"]].forEach(([dx, mark], i) => {
        soft(.3); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + dx, ground); ctx.lineTo(x + dx, ground - 56); ctx.stroke();
        const wv = Math.sin(t * 4 + i) * 3; ctx.beginPath(); ctx.moveTo(x + dx, ground - 56); ctx.lineTo(x + dx + 26, ground - 50 + wv); ctx.lineTo(x + dx, ground - 40); ctx.fill();
        soft(.6); ctx.fillStyle = dark ? "#0B1220" : "#fff"; ctx.font = "800 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(mark, x + dx + 9, ground - 49 + wv / 2); ctx.fillStyle = col;
      });
    });
  } else if (st === 4) {     // Release: bunting across the sky, a rocket on its launch tower, balloons rising
    soft(.35); ctx.lineWidth = 1.2;
    tile(W, dist, .15, 240, 0, x => {
      ctx.beginPath(); ctx.moveTo(x, 26); ctx.quadraticCurveTo(x + 120, 62, x + 240, 26); ctx.stroke();
      for (let i = 1; i < 8; i++) { const u = i / 8, bx = x + 240 * u, by = 26 + 4 * 36 * u * (1 - u) * (1 - .0); soft(i % 2 ? .38 : .22); ctx.beginPath(); ctx.moveTo(bx - 7, by); ctx.lineTo(bx + 7, by); ctx.lineTo(bx, by + 14 + Math.sin(t * 5 + i) * 1.5); ctx.closePath(); ctx.fill(); }
    });
    tile(W, dist, .28, 460, 0, x => {
      soft(.28); ctx.lineWidth = 2; ctx.strokeRect(x + 70, ground - 120, 18, 120);
      ctx.beginPath(); for (let y = ground; y > ground - 120; y -= 15) { ctx.moveTo(x + 70, y); ctx.lineTo(x + 88, y - 15); } ctx.stroke();
      soft(.34); const rx = x + 108, ry = ground - 18;                                                                 // rocket
      ctx.beginPath(); ctx.moveTo(rx, ry - 100); ctx.quadraticCurveTo(rx + 14, ry - 80, rx + 12, ry - 20); ctx.lineTo(rx - 12, ry - 20); ctx.quadraticCurveTo(rx - 14, ry - 80, rx, ry - 100); ctx.fill();
      ctx.beginPath(); ctx.moveTo(rx - 12, ry - 36); ctx.lineTo(rx - 22, ry - 8); ctx.lineTo(rx - 12, ry - 20); ctx.moveTo(rx + 12, ry - 36); ctx.lineTo(rx + 22, ry - 8); ctx.lineTo(rx + 12, ry - 20); ctx.fill();
      soft(.2 + .1 * Math.sin(t * 12)); ctx.beginPath(); ctx.ellipse(rx, ry - 8, 6, 12 + Math.sin(t * 20) * 3, 0, 0, Math.PI * 2); ctx.fill();
      [[260, 0], [330, .4], [400, .75]].forEach(([dx, ph]) => {
        const p = (t * .08 + ph) % 1, bx = x + dx + Math.sin(t + dx) * 8, by = ground - 30 - p * (ground - 10);
        soft(.3 * Math.min(1, (1 - p) * 4)); ctx.beginPath(); ctx.ellipse(bx, by, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx, by + 13); ctx.quadraticCurveTo(bx + 4, by + 22, bx, by + 30); ctx.stroke();
      });
    });
  } else if (st === 5) {     // Deploy: a harbour of stacked containers, gantry cranes and cargo ships
    tile(W, dist, .3, 420, 0, x => {
      for (let c = 0; c < 4; c++) for (let r = 0; r < 3 - (c % 2); r++) { soft(.18 + ((c + r) % 3) * .07); ctx.fillRect(x + 20 + c * 26, ground - 12 - r * 13, 24, 11); }
      soft(.3); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 150, ground); ctx.lineTo(x + 150, ground - 96); ctx.moveTo(x + 190, ground); ctx.lineTo(x + 190, ground - 96);
      ctx.moveTo(x + 130, ground - 96); ctx.lineTo(x + 250, ground - 96); ctx.stroke();
      const tr = x + 200 + Math.sin(t * .9) * 30; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tr, ground - 96); ctx.lineTo(tr, ground - 56); ctx.stroke(); soft(.4); ctx.fillRect(tr - 11, ground - 56, 22, 10);
    });
    tile(W, dist, .45, 520, 200, x => {                                                                               // a cargo ship heading out
      soft(.28); ctx.beginPath(); ctx.moveTo(x, ground - 14); ctx.lineTo(x + 120, ground - 14); ctx.lineTo(x + 108, ground + 2); ctx.lineTo(x + 10, ground + 2); ctx.closePath(); ctx.fill();
      for (let c = 0; c < 4; c++) { soft(.22 + (c % 2) * .1); ctx.fillRect(x + 14 + c * 20, ground - 26, 18, 11); }
      soft(.35); ctx.fillRect(x + 98, ground - 34, 14, 20);
      soft(.12); ctx.beginPath(); ctx.arc(x + 108 + Math.sin(t) * 2, ground - 44 - (t * 10 % 12), 5, 0, Math.PI * 2); ctx.fill();
    });
  } else if (st === 6) {     // Operate: a data centre with blinking racks, wind turbines powering it
    tile(W, dist, .3, 400, 0, x => {
      soft(.25); ctx.fillRect(x + 20, ground - 64, 150, 64); soft(.35); ctx.fillRect(x + 14, ground - 70, 162, 7);
      for (let r = 0; r < 5; r++) for (let l = 0; l < 4; l++) {
        const on = Math.sin(t * (3 + l) + r * 2.3 + x * .01) > .1; ctx.globalAlpha = base * (on ? .9 : .25);
        ctx.fillStyle = (r + l) % 4 ? "#22C55E" : "#F59E0B"; ctx.fillRect(x + 34 + r * 27, ground - 52 + l * 12, 4, 4);
      }
      ctx.fillStyle = col;
      [[250, 1], [330, 1.3]].forEach(([dx, sp]) => {
        const tx = x + dx, hy = ground - 100;
        soft(.3); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tx - 2, ground); ctx.lineTo(tx, hy); ctx.lineTo(tx + 2, ground); ctx.stroke();
        ctx.lineWidth = 3.5; for (let b = 0; b < 3; b++) { const an = t * sp * 2 + b * 2.094; ctx.beginPath(); ctx.moveTo(tx, hy); ctx.lineTo(tx + Math.cos(an) * 34, hy + Math.sin(an) * 34); ctx.stroke(); }
        ctx.beginPath(); ctx.arc(tx, hy, 3.5, 0, Math.PI * 2); ctx.fill();
      });
    });
  } else {                   // Monitor: a live metrics line across the sky, a radar dish and a lighthouse beam
    soft(.3); ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x <= W; x += 4) { const u = x + dist * .25, beat = ((u % 220) + 220) % 220; let y = 70 + Math.sin(u * .02) * 6; if (beat > 100 && beat < 130) y -= Math.sin((beat - 100) / 30 * Math.PI) * (beat < 115 ? 34 : -18); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    tile(W, dist, .28, 440, 0, x => {
      const lx = x + 90;                                                                                                // lighthouse + sweeping beam
      soft(.13 + .08 * Math.sin(t * 1.4)); ctx.save(); ctx.translate(lx, ground - 96); ctx.rotate(Math.sin(t * 1.4) * .5 - .1);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(170, -26); ctx.lineTo(170, 26); ctx.closePath(); ctx.fill(); ctx.restore();
      soft(.32); ctx.beginPath(); ctx.moveTo(lx - 14, ground); ctx.lineTo(lx - 8, ground - 88); ctx.lineTo(lx + 8, ground - 88); ctx.lineTo(lx + 14, ground); ctx.closePath(); ctx.fill();
      ctx.fillRect(lx - 11, ground - 104, 22, 16);
      const dx = x + 290, dy = ground - 40, an = t * 1.2;                                                              // radar dish
      soft(.3); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(dx, ground); ctx.lineTo(dx, dy); ctx.stroke();
      ctx.save(); ctx.translate(dx, dy - 6); ctx.rotate(-.55); ctx.scale(Math.cos(an), 1);
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI); ctx.closePath(); ctx.fill();                        // the bowl, opening upward, turning
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -18); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -19, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      for (let i = 0; i < 3; i++) { const p = (t * .7 + i / 3) % 1; soft(.3 * (1 - p)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(dx, dy - 14, 10 + p * 40, -2.4, -.7); ctx.stroke(); }
    });
  }
  ctx.restore(); ctx.globalAlpha = base;
}
function gear(ctx, x, y, r, an, soft) {
  soft(.22); ctx.save(); ctx.translate(x, y); ctx.rotate(an);
  ctx.beginPath(); for (let i = 0; i < 16; i++) { const rr = i % 2 ? r : r + 5, a0 = i / 16 * Math.PI * 2, a1 = (i + 1) / 16 * Math.PI * 2; ctx.arc(0, 0, rr, a0, a1); }
  ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, r * .45, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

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
  // drawn facing left, then mirrored so the head leads (it swims to the right) and the tail trails behind
  ctx.save(); ctx.translate(x + 68, y); ctx.scale(-1, 1);
  // v3+: speed trail and aura
  if (v >= 2) {
    ctx.strokeStyle = "rgba(36,150,237,.35)"; ctx.lineWidth = 2; ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) { const yy = -26 + i * 8, len = 18 + 10 * Math.sin(t * 14 + i * 1.7); ctx.beginPath(); ctx.moveTo(74, yy); ctx.lineTo(74 + len, yy); ctx.stroke(); }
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
    ctx.fillStyle = "#fff"; ctx.font = "800 7px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.save(); ctx.translate(53, -47 + wave / 2); ctx.scale(-1, 1); ctx.fillText(`v${v + 1}`, 0, 0); ctx.restore();   // un-mirror the text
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
  const [sound, setSoundUi] = useState(soundOn);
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
    const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * .72, r: .5 + Math.random() * 1.2, ph: Math.random() * 6.28 }));
    let uiTick = 0, lastPhase = "", drawnStill = null, confetti = [];
    // water: droplets (h = height above the waterline) and foam rings, thrown up when the whale leaves or hits the sea
    let drops = [], rings = [], sceneNow = 0, scenePrev = -1, sceneT = 9;
    const splash = (x, n, p) => {
      for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1; drops.push({ x: x + side * (6 + Math.random() * 22), h: 2, vx: side * (30 + Math.random() * 110) * p, vy: (110 + Math.random() * 160) * p, r: 1.3 + Math.random() * 1.6 }); }
      rings.push({ x, t: 0, p });
    };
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
      const py = gm.y, pvy = gm.vy;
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
      if (!still) {
        if (py === 0 && gm.y > 0) { splash(WHALE.x + 30, 6, .7); splashSound(.5); }                                     // pushes off the water
        else if (py > 0 && gm.y === 0) { splash(WHALE.x + 30, 12, Math.min(1.15, .7 + -pvy / 2200)); splashSound(Math.min(1.2, .6 + -pvy / 1600)); }   // belly-flop back in
      }
      // ---- draw ----
      const mood = (dark ? DARK_MOODS : MOODS)[gm.stage % STAGES.length];
      const ground = H - 34;
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      const sh = !still && gm.shake > 0 ? (Math.random() - .5) * 8 * gm.shake * 4 : 0;
      ctx.translate(sh, 0);
      // ---- the world: each version is a new, more dramatic place; it crossfades in on level-up ----
      const wave = (x, o = 0) => Math.sin((x + gm.dist + o) * .035 + gm.t * 2.2) * 2.6 + Math.sin((x + gm.dist * .7 + o) * .012 - gm.t * 1.3) * 1.8;
      const waterPath = (off, amp) => { ctx.beginPath(); for (let x = -10; x <= W + 10; x += 6) { const yy = ground + off + wave(x, off * 40) * amp; x === -10 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } };
      clouds.forEach(c => {
        c.x -= (gm.phase === "play" ? gm.speed : 60) * dt * 0.15 * c.s;
        if (c.x < -120) { c.x = W + Math.random() * 100; c.y = 20 + Math.random() * 70; }
      });
      // stage scenery crossfades when the pipeline moves to the next stage
      const stNow = gm.stage % STAGES.length;
      if (stNow !== sceneNow) { scenePrev = sceneNow; sceneNow = stNow; sceneT = 0; }
      sceneT += dt;
      const scene = (w, a) => {
        const f = Math.min(1, sceneT / 1.2), col = sceneColor(w, dark, (dark ? DARK_MOODS : MOODS)[sceneNow][2]);
        if (f < 1 && scenePrev >= 0) { ctx.globalAlpha = a * (1 - f); drawStage(ctx, scenePrev, { W, ground, t: gm.t || 0, dist: gm.dist, col: sceneColor(w, dark, (dark ? DARK_MOODS : MOODS)[scenePrev][2]), dark }); }
        ctx.globalAlpha = a * f; drawStage(ctx, sceneNow, { W, ground, t: gm.t || 0, dist: gm.dist, col, dark });
        ctx.globalAlpha = a;
      };
      const vNow = Math.min(gm.version || 0, WORLDS.length - 1), vPrev = Math.min(Math.max(0, (gm.version || 0) - 1), WORLDS.length - 1);
      const fade = gm.levelUp > 0 && vNow !== vPrev ? Math.min(1, (3 - gm.levelUp) / 1.6) : 1;
      if (fade < 1) drawWorld(ctx, vPrev, 1, { W, H, ground, gm, dark, mood, clouds, stars, wave, waterPath, scene });
      drawWorld(ctx, vNow, fade, { W, H, ground, gm, dark, mood, clouds, stars, wave, waterPath, scene });
      // items
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      // swimming: sits low in the water and bobs; eases out of the water as it rises
      const swim = Math.max(0, 1 - gm.y / 30);
      const wy = ground - gm.y + swim * (9 + wave(WHALE.x + 34) * .8);
      const drift = gm.phase === "play" ? gm.speed * Math.max(.55, Math.min(1, W / 900)) * dt : 0;
      if (gm.phase === "play" && swim === 1 && Math.random() < dt * 7) drops.push({ x: WHALE.x + 58 + Math.random() * 8, h: 1, vx: 30 + Math.random() * 70, vy: 60 + Math.random() * 90, r: 1 + Math.random() * 1.3 });  // bow spray
      drops.forEach(d => { d.x += d.vx * dt - drift * .45; d.h += d.vy * dt; d.vy -= 1500 * dt; });
      drops = drops.filter(d => d.h > -2);
      rings.forEach(r => { r.t += dt; r.x -= drift * .45; });
      rings = rings.filter(r => r.t < .75);
      const wv = WORLDS[vNow], seaTint = wv.sea ? wv.sea[0] : (dark ? "rgba(14,116,144,.5)" : "rgba(56,189,248,.42)");
      const lineCol = wv.line || (dark ? "#7DD3FC" : "#0EA5E9"), dropCol = wv.foam ? wv.line : (dark ? "#BAE6FD" : "#38BDF8");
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
        const tilt = gm.phase === "play" ? Math.max(-.35, Math.min(.25, -gm.vy / 2400)) + Math.sin(gm.t * 5.5) * .05 * swim : 0;  // gentle rocking stroke while swimming
        ctx.save(); ctx.translate(WHALE.x + 34, wy - 10); ctx.rotate(tilt); ctx.translate(-(WHALE.x + 34), -(wy - 10));
        drawWhale(ctx, WHALE.x, wy - 6, gm.lives, gm.t, "#2496ED", gm.version || 0);
        ctx.restore();
        // the part of the whale under the surface is seen through the water, and the waterline runs across it
        if (swim > 0) {
          ctx.save(); ctx.beginPath(); ctx.rect(WHALE.x - 30, 0, 130, H); ctx.clip();
          waterPath(0, 1); ctx.lineTo(W + 10, H + 2); ctx.lineTo(-10, H + 2); ctx.closePath(); ctx.clip();
          ctx.globalAlpha = swim; ctx.translate(WHALE.x + 33, ground + 3); ctx.scale(1, .36);
          const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, 46); gl.addColorStop(0, seaTint); gl.addColorStop(.72, seaTint); gl.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill(); ctx.fill();
          ctx.restore();
          ctx.save(); ctx.beginPath(); ctx.rect(WHALE.x - 30, 0, 130, H); ctx.clip();
          ctx.globalAlpha = swim; ctx.strokeStyle = lineCol; ctx.lineWidth = 2.2; waterPath(0, 1); ctx.stroke();
          ctx.restore();
        }
      }
      // wake behind the swimming whale
      if (swim > .5 && gm.phase === "play") {
        ctx.save(); ctx.strokeStyle = dark ? "rgba(224,242,254,.55)" : "rgba(255,255,255,.95)"; ctx.lineWidth = 2; ctx.lineCap = "round";
        for (let i = 0; i < 3; i++) { const x0 = WHALE.x - 6 - i * 16, len = 10 + 4 * Math.sin(gm.t * 9 + i * 2); ctx.globalAlpha = (1 - i * .3) * swim; ctx.beginPath(); ctx.moveTo(x0, ground + 3 + i * 1.5); ctx.lineTo(x0 - len, ground + 4 + i * 1.5); ctx.stroke(); }
        ctx.restore();
      }
      // splash: foam rings spreading on the surface, then the droplets
      rings.forEach(r => {
        const k2 = r.t / .75, rx = (12 + 44 * k2) * r.p, ry = (2.5 + 3.5 * k2) * r.p;
        ctx.save(); ctx.globalAlpha = (1 - k2) * .9; ctx.strokeStyle = dark ? "#E0F2FE" : "#fff"; ctx.lineWidth = 2.4 * (1 - k2) + .6;
        ctx.beginPath(); ctx.ellipse(r.x, ground + 3, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        // crown: a rising sheet of water on both sides right after impact
        if (k2 < .5) { const ch = 14 * r.p * Math.sin(k2 * Math.PI * 2); ctx.fillStyle = dropCol; ctx.globalAlpha = .5 * (1 - k2 * 2);
          for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r.x + sd * rx * .55, ground + 2); ctx.quadraticCurveTo(r.x + sd * rx * .9, ground - ch, r.x + sd * (rx + 6), ground - ch * .7); ctx.quadraticCurveTo(r.x + sd * rx * .95, ground - ch * .3, r.x + sd * rx, ground + 2); ctx.closePath(); ctx.fill(); } }
        ctx.restore();
      });
      if (drops.length) {
        ctx.save(); ctx.fillStyle = dropCol;
        drops.forEach(d => { ctx.globalAlpha = Math.min(1, .4 + d.h / 30); ctx.beginPath(); ctx.ellipse(d.x, ground - d.h, d.r, d.r * 1.25, 0, 0, Math.PI * 2); ctx.fill(); });
        ctx.fillStyle = "rgba(255,255,255,.85)"; drops.forEach(d => { if (d.r > 2) { ctx.beginPath(); ctx.arc(d.x - d.r * .3, ground - d.h - d.r * .35, d.r * .35, 0, Math.PI * 2); ctx.fill(); } });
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
          // sized to its text and to the screen: the title shrinks to fit, the subtitle wraps onto extra lines
          const maxW = Math.min(520, W - 24), inner = maxW - 28, title = `🚀 ${gm.banner.text.toUpperCase()}`;
          let fs = 20; ctx.font = `900 ${fs}px system-ui, sans-serif`;
          while (fs > 12 && ctx.measureText(title).width > inner) { fs--; ctx.font = `900 ${fs}px system-ui, sans-serif`; }
          const tw = ctx.measureText(title).width;
          ctx.font = "600 11px system-ui, sans-serif";
          const lines = [];
          if (gm.banner.sub) for (const word of gm.banner.sub.split(" ")) { const tryL = lines.length ? lines[lines.length - 1] + " " + word : word; if (lines.length && ctx.measureText(tryL).width <= inner) lines[lines.length - 1] = tryL; else lines.push(word); }
          const bw = Math.min(maxW, Math.max(tw, ...lines.map(l => ctx.measureText(l).width)) + 32), bh = fs + 20 + lines.length * 14;
          ctx.save(); ctx.translate(W / 2, 18 + bh / 2); ctx.scale(pop, pop);
          ctx.fillStyle = "rgba(15,23,42,.82)"; roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 14); ctx.fill();
          const tg = ctx.createLinearGradient(-tw / 2, 0, tw / 2, 0); tg.addColorStop(0, "#FACC15"); tg.addColorStop(.5, "#F472B6"); tg.addColorStop(1, "#60A5FA");
          const ty = -bh / 2 + 10 + fs / 2;
          ctx.fillStyle = tg; ctx.font = `900 ${fs}px system-ui, sans-serif`; ctx.fillText(title, 0, ty);
          ctx.fillStyle = "#E2E8F0"; ctx.font = "600 11px system-ui, sans-serif";
          lines.forEach((l, i) => ctx.fillText(l, 0, ty + fs / 2 + 11 + i * 14));
          ctx.restore();
        } else {
          ctx.fillStyle = (gm.version || 0) >= 1 ? "#FFF7E6" : mood[2]; ctx.font = "800 22px system-ui, sans-serif";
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
        {/* phones: the game's name fills the left of the top row */}
        <div className="si-brand" aria-hidden="true">
          <svg viewBox="0 0 40 40" width="34" height="34">
            <rect width="40" height="40" rx="11" fill="#2496ED" />
            <rect x="13" y="9" width="7" height="6" rx="1" fill="#F0BC52" /><rect x="21" y="9" width="7" height="6" rx="1" fill="#E5473A" />
            <path d="M6,19 H31 C32,17 34,15.5 36,16.5 C35.5,18.5 34,19.5 32.5,19.6 C30,27 23,31 14,31 C9,31 6,26 6,19 Z" fill="#fff" />
            <circle cx="11.5" cy="23" r="1.3" fill="#1A2042" />
            <path d="M5,34 q3,-2.4 6,0 t6,0 t6,0 t6,0 t6,0" fill="none" stroke="#BFE3FF" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <span className="si-brand-t"><b>Ship It!</b><small>{best > 0 ? <>Best {best.toLocaleString("en-IN")}</> : "DevOps runner"}</small></span>
        </div>
        <div className="si-stages" aria-label={`Stage: ${stageName}, version ${(ui.version || 0) + 1}`}>
          <span className={"si-ver v" + Math.min(4, (ui.version || 0) + 1)}>v{(ui.version || 0) + 1}</span>
          {STAGES.map((s, i) => <span key={s} className={i < ui.stage % 8 ? "done" : i === ui.stage % 8 ? "now" : ""}>{s}</span>)}
        </div>
        <div className="si-stats">
          <span className="si-lives" title="Containers left">{Array.from({ length: 4 }, (_, i) => <i key={i} className={i < ui.lives ? "on" : ""} />)}</span>
          {ui.shield > 0 && <span className="si-shield">🛡️ {ui.shield.toFixed(1)}s</span>}
          <button type="button" className={"si-sound" + (sound ? " on" : "")} aria-pressed={sound} aria-label={sound ? "Turn sound off" : "Turn sound on"} title={sound ? "Sound on" : "Sound off"}
            onClick={() => { setSoundUi(setSound(!sound)); if (!sound) blip(880, .06, .08); boxRef.current && boxRef.current.focus({ preventScroll: true }); }}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />{sound ? <><path className="sw1" d="M16.5 9.5a3.5 3.5 0 0 1 0 5" /><path className="sw2" d="M19 7a7 7 0 0 1 0 10" /></> : <path d="M17 9l5 6M22 9l-5 6" />}</svg>
          </button>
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
