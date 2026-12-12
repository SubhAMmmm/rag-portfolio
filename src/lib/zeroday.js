/* ZERO DAY: a neon arena shooter. Waves of attacks swarm your cluster's core; your ops drone auto-fires, and every
   level-up you pick a real DevOps tool as a power-up. Pure engine (no DOM) so it can be stepped headless;
   ZeroDay.jsx draws it. All sizes are in arena units (LAYOUT), scaled to the canvas by the renderer. */

const TAU = Math.PI * 2;
export const LAYOUT = { wide: { w: 960, h: 540 }, tall: { w: 540, h: 820 } };

export const KINDS = {
  bug:     { hp: 1, spd: 55, r: 13, dmg: 5, xp: 1, score: 10, color: "#7CFF6B", intro: "🐛 BUGS crawl toward prod. Squash them before they land!" },
  ddos:    { hp: 1, spd: 120, r: 7, dmg: 2, xp: .5, score: 4, color: "#FF4D6D", intro: "🌊 DDoS: a flood of fake traffic. Some chase YOU. Keep moving!" },
  leak:    { hp: 5, spd: 32, r: 17, dmg: 10, xp: 3, score: 30, color: "#B97BFF", intro: "🫧 MEMORY LEAK: it keeps growing and splits when popped. Pop it early!" },
  leaklet: { hp: 2, spd: 62, r: 9, dmg: 4, xp: .5, score: 6, color: "#B97BFF" },
  miner:   { hp: 5, spd: 75, r: 12, dmg: 0, xp: 2, score: 25, color: "#29E7FF", intro: "⛏️ CRYPTOMINERS latch onto the core and steal CPU. Shoot them off!" },
  ransom:  { hp: 18, spd: 30, r: 22, dmg: 28, xp: 6, score: 60, color: "#FFB020", intro: "🔒 RANSOMWARE: armoured and slow. Focus fire before it locks the core!" },
  boss:    { hp: 110, spd: 26, r: 46, dmg: 40, xp: 30, score: 500, color: "#FF2E88", intro: "💀 ZERO-DAY: an exploit nobody has a patch for. Everything you’ve got!" }
};

export const CARDS = {
  lb:       { icon: "⚖️", name: "Load Balancer", fx: "+1 shot, wider spread", irl: "Spreads traffic over many servers", max: 4, apply: s => { s.shots++; } },
  cache:    { icon: "⚡", name: "Cache", fx: "+25% fire rate", irl: "Answers from memory, super fast", max: 5, apply: s => { s.fire *= .8; } },
  hotfix:   { icon: "🩹", name: "Hotfix", fx: "+35% damage", irl: "A quick patch shipped straight to prod", max: 5, apply: s => { s.dmg *= 1.35; } },
  cdn:      { icon: "🌍", name: "CDN", fx: "Shots pierce one more enemy", irl: "Serves content from the edge of the network", max: 3, apply: s => { s.pierce++; } },
  scale:    { icon: "📈", name: "Autoscaler", fx: "+1 helper drone", irl: "Adds servers when traffic spikes", max: 3, apply: s => { s.drones++; } },
  fw:       { icon: "🛡️", name: "Firewall", fx: "A ring round the core zaps attackers", irl: "Blocks bad traffic before it gets in", max: 3, apply: s => { s.fw++; } },
  health:   { icon: "🩺", name: "Health Checks", fx: "The core heals itself", irl: "Auto-restarts services that crash", max: 3, apply: s => { s.regen += 1.3; } },
  rate:     { icon: "🚦", name: "Rate Limiter", fx: "Enemies 12% slower", irl: "Caps how fast anyone can hit your API", max: 3, apply: s => { s.slow += .12; } },
  monkey:   { icon: "🐒", name: "Chaos Monkey", fx: "Lightning strikes random enemies", irl: "Netflix’s tool that breaks things on purpose", max: 3, apply: s => { s.monkey++; } },
  rollback: { icon: "⏪", name: "Rollback", fx: "+1 screen-clearing bomb", irl: "Undo a bad release in seconds", max: 9, apply: (s, g) => { g.bombs++; } },
  backup:   { icon: "💾", name: "Backup Restore", fx: "Core +35%, +1 heart", irl: "Restore everything after a disaster", max: 9, apply: (s, g) => { g.core.hp = Math.min(g.core.max, g.core.hp + 35); g.ship.hp = Math.min(5, g.ship.hp + 1); } }
};

export const RANKS = [[0, "Intern"], [3, "Junior DevOps"], [6, "SRE"], [9, "Platform Lead"], [13, "Security Chief"], [18, "Zero-Day Hunter"]];
export const rankOf = wave => RANKS.filter(([w]) => wave >= w).pop()[1];

export function newGame(layout = "wide", rnd = Math.random) {
  const { w, h } = LAYOUT[layout];
  return {
    layout, w, h, rnd, t: 0, phase: "play", wave: 0, waveT: 0, waveLen: 0, gap: 2.2, spawnAcc: 0, bossAlive: false,
    core: { x: w / 2, y: h / 2, r: 40, hp: 100, max: 100 },
    ship: { x: w / 2, y: h / 2 + (layout === "tall" ? 150 : 120), vx: 0, vy: 0, r: 13, hp: 3, inv: 0, fireT: 0, ang: -Math.PI / 2 },
    st: { fire: .3, dmg: 1, shots: 1, pierce: 0, drones: 0, fw: 0, regen: 0, slow: 0, monkey: 0 },
    picks: {}, bombs: 1, enemies: [], bullets: [], shots: [], orbs: [], xp: 0, level: 1, need: 6, cards: null,
    score: 0, kills: 0, combo: 0, comboT: 0, bestCombo: 0, seen: {}, events: [], droneT: 0, monkeyT: 0, id: 0
  };
}

const ev = (g, type, o = {}) => g.events.push({ type, ...o });
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

function edgePoint(g) {
  const side = Math.floor(g.rnd() * 4), m = 30;
  if (side === 0) return { x: g.rnd() * g.w, y: -m };
  if (side === 1) return { x: g.w + m, y: g.rnd() * g.h };
  if (side === 2) return { x: g.rnd() * g.w, y: g.h + m };
  return { x: -m, y: g.rnd() * g.h };
}
const hpMul = g => 1 + (g.wave - 1) * .16 + (g.wave - 1) ** 2 * .018;
function spawn(g, kind, at) {
  const k = KINDS[kind], p = at || edgePoint(g);
  const e = { id: ++g.id, kind, x: p.x, y: p.y, hp: k.hp * (kind === "boss" ? 1 + (g.wave / 5 - 1) * .7 : hpMul(g)), r: k.r, spd: k.spd * (1 + Math.min(.5, g.wave * .025)), flash: 0, t: 0, wob: g.rnd() * TAU, chase: kind === "ddos" && g.rnd() < .45, latched: null, fireT: 2, spawnT: 4 };
  e.max = e.hp;
  g.enemies.push(e);
  if (!g.seen[kind] && k.intro) { g.seen[kind] = true; ev(g, "intro", { kind, text: k.intro }); }
  return e;
}

function waveKinds(n) {
  const k = [["bug", 1]];
  if (n >= 2) k.push(["ddos", .45]);
  if (n >= 3) k.push(["leak", .22]);
  if (n >= 4) k.push(["miner", .3]);
  if (n >= 6) k.push(["ransom", .2]);
  return k;
}
function pickKind(g) {
  const ks = waveKinds(g.wave), tot = ks.reduce((a, [, w]) => a + w, 0);
  let x = g.rnd() * tot; for (const [k, w] of ks) { if ((x -= w) < 0) return k; } return "bug";
}
function nextWave(g) {
  g.wave++; g.waveT = 0; g.waveLen = 20 + Math.min(12, g.wave * 1.2);
  const boss = g.wave % 5 === 0;
  ev(g, "wave", { n: g.wave, boss });
  if (boss) { g.bossAlive = true; spawn(g, "boss"); ev(g, "boss"); }
}

function hurtEnemy(g, e, dmg, from) {
  if (e.hp <= 0) return;
  e.hp -= dmg; e.flash = .07;
  if (from) { const d = Math.hypot(e.x - from.x, e.y - from.y) || 1, kb = e.kind === "boss" || e.kind === "ransom" ? 2 : 7; e.x += (e.x - from.x) / d * kb; e.y += (e.y - from.y) / d * kb; }
  if (e.hp <= 0) kill(g, e);
}
function kill(g, e) {
  const k = KINDS[e.kind];
  g.kills++; g.combo++; g.comboT = 1.6; g.bestCombo = Math.max(g.bestCombo, g.combo);
  const mult = 1 + Math.min(g.combo, 60) / 20;
  g.score += Math.round(k.score * mult * (1 + g.wave * .05));
  ev(g, "kill", { x: e.x, y: e.y, color: k.color, r: e.r, kind: e.kind });
  const n = e.kind === "boss" ? 12 : 1, xp = k.xp * (e.kind === "leak" ? 1 + (e.r - 18) / 16 : 1);
  for (let i = 0; i < n; i++) g.orbs.push({ x: e.x + (g.rnd() - .5) * e.r, y: e.y + (g.rnd() - .5) * e.r, v: xp / n, t: 0 });
  if (e.kind === "leak") for (let i = 0; i < 2 + (e.r > 26 ? 1 : 0); i++) spawn(g, "leaklet", { x: e.x + (g.rnd() - .5) * 20, y: e.y + (g.rnd() - .5) * 20 });
  if (e.kind === "boss") { g.bossAlive = false; g.score += 300 * g.wave; ev(g, "bossDown", { x: e.x, y: e.y }); }
}

export function bomb(g) {
  if (g.phase !== "play" || g.bombs <= 0) return false;
  g.bombs--; ev(g, "bomb", { x: g.ship.x, y: g.ship.y });
  for (const e of g.enemies) if (e.kind === "boss") hurtEnemy(g, e, e.max * .25); else hurtEnemy(g, e, 999);
  g.shots.length = 0;
  return true;
}

export function choose(g, id) {
  const c = CARDS[id]; if (g.phase !== "level" || !c || !g.cards.includes(id)) return false;
  c.apply(g.st, g); g.picks[id] = (g.picks[id] || 0) + 1; g.cards = null; g.phase = "play"; ev(g, "pick", { id });
  return true;
}
function offerCards(g) {
  const ok = Object.keys(CARDS).filter(id => (g.picks[id] || 0) < CARDS[id].max && !(id === "backup" && g.core.hp > 80 && g.ship.hp >= 3));
  const out = [];
  while (out.length < 3 && ok.length) out.push(ok.splice(Math.floor(g.rnd() * ok.length), 1)[0]);
  g.cards = out; g.phase = "level"; ev(g, "level", { level: g.level });
}

function nearest(g, x, y, range) {
  let best = null, bd = range * range;
  for (const e of g.enemies) { const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } }
  return best;
}
// the drone aims at whatever in range is closest to the core (the biggest threat), not just the closest to itself
function threat(g, from, range) {
  let best = null, bs = Infinity;
  for (const e of g.enemies) {
    const d = (e.x - from.x) ** 2 + (e.y - from.y) ** 2; if (d > range * range || e.hp <= 0) continue;
    const s = Math.hypot(e.x - g.core.x, e.y - g.core.y) * (e.latched != null ? .3 : 1) + Math.sqrt(d) * .6 - (e.chase ? 120 : 0);
    if (s < bs) { bs = s; best = e; }
  }
  return best;
}
function fire(g, from, target, n, spread, speed = 640) {
  const a0 = Math.atan2(target.y - from.y, target.x - from.x);
  for (let i = 0; i < n; i++) {
    const a = a0 + (i - (n - 1) / 2) * spread;
    g.bullets.push({ x: from.x, y: from.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dmg: g.st.dmg, pierce: g.st.pierce, life: .9, hit: null });
  }
  return a0;
}

/** input: { tx, ty } a point to fly to (or null), { dx, dy } a keyboard direction (or 0) */
export function step(g, dt, input = {}) {
  if (g.phase !== "play") return;
  g.t += dt;
  const S = g.st, sh = g.ship, core = g.core;
  // ---- waves ----
  if (g.wave === 0 || (g.waveT >= g.waveLen && !g.bossAlive)) {
    g.gap -= dt;
    if (g.gap <= 0) { if (g.wave) { g.score += 100 * g.wave; ev(g, "clear", { n: g.wave }); } nextWave(g); g.gap = 2.4; }
  } else {
    g.waveT += dt;
    const rate = (.85 + g.wave * .36 + g.wave ** 2 * .03) * (g.bossAlive ? .35 : 1) * (g.waveT < g.waveLen ? 1 : 0);
    g.spawnAcc += rate * dt;
    while (g.spawnAcc >= 1) {
      g.spawnAcc--;
      const k = pickKind(g);
      if (k === "ddos") { const p = edgePoint(g), n = 3 + Math.floor(g.rnd() * (2 + g.wave * .5)); g.spawnAcc -= n * .4; for (let i = 0; i < n; i++) spawn(g, "ddos", { x: p.x + (g.rnd() - .5) * 60, y: p.y + (g.rnd() - .5) * 60 }); }
      else spawn(g, k);
    }
  }
  // ---- ship ----
  const SPD = 330;
  let vx = 0, vy = 0;
  if (input.dx || input.dy) { const l = Math.hypot(input.dx, input.dy) || 1; vx = input.dx / l * SPD; vy = input.dy / l * SPD; }
  else if (input.tx != null) { const ddx = input.tx - sh.x, ddy = input.ty - sh.y, d = Math.hypot(ddx, ddy); if (d > 2) { const s = Math.min(SPD * 1.25, d * 9); vx = ddx / d * s; vy = ddy / d * s; } }
  sh.vx += (vx - sh.vx) * Math.min(1, dt * 14); sh.vy += (vy - sh.vy) * Math.min(1, dt * 14);
  sh.x = Math.max(sh.r, Math.min(g.w - sh.r, sh.x + sh.vx * dt)); sh.y = Math.max(sh.r, Math.min(g.h - sh.r, sh.y + sh.vy * dt));
  // the ship can't sit inside the core
  { const d = Math.hypot(sh.x - core.x, sh.y - core.y), min = core.r + sh.r + 4; if (d < min) { const k = (d || 1); sh.x = core.x + (sh.x - core.x) / k * min; sh.y = core.y + (sh.y - core.y) / k * min; } }
  sh.inv = Math.max(0, sh.inv - dt);
  // ---- shooting ----
  sh.fireT -= dt;
  const tgt = threat(g, sh, 470);
  if (tgt) { sh.ang = Math.atan2(tgt.y - sh.y, tgt.x - sh.x); if (sh.fireT <= 0) { fire(g, sh, tgt, S.shots, .13); sh.fireT = S.fire; ev(g, "shoot"); } }
  if (S.drones) {
    g.droneT -= dt;
    if (g.droneT <= 0) {
      g.droneT = S.fire * 1.7;
      for (let i = 0; i < S.drones; i++) { const a = g.t * 2.4 + i * TAU / S.drones, d = { x: sh.x + Math.cos(a) * 34, y: sh.y + Math.sin(a) * 34 }, t = nearest(g, d.x, d.y, 420); if (t) fire(g, d, t, 1, 0, 600); }
    }
  }
  if (S.monkey) {
    g.monkeyT -= dt;
    if (g.monkeyT <= 0 && g.enemies.length) {
      g.monkeyT = 1.9 / S.monkey;
      const e = g.enemies[Math.floor(g.rnd() * g.enemies.length)];
      ev(g, "zap", { x: e.x, y: e.y }); hurtEnemy(g, e, 6 * S.dmg + 2);
    }
  }
  // ---- bullets ----
  for (let i = g.bullets.length - 1; i >= 0; i--) {
    const b = g.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    let dead = b.life <= 0 || b.x < -20 || b.y < -20 || b.x > g.w + 20 || b.y > g.h + 20;
    if (!dead) for (const e of g.enemies) {
      if (e.hp <= 0 || (b.hit && b.hit.has(e.id))) continue;
      if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < (e.r + 4) ** 2) {
        hurtEnemy(g, e, b.dmg, { x: b.x - b.vx * .02, y: b.y - b.vy * .02 }); ev(g, "hit", { x: b.x, y: b.y, color: KINDS[e.kind].color });
        if (b.pierce-- > 0) { (b.hit = b.hit || new Set()).add(e.id); } else { dead = true; break; }
      }
    }
    if (dead) g.bullets.splice(i, 1);
  }
  // ---- enemy shots ----
  for (let i = g.shots.length - 1; i >= 0; i--) {
    const s = g.shots[i]; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.life <= 0) { g.shots.splice(i, 1); continue; }
    if (sh.inv <= 0 && (s.x - sh.x) ** 2 + (s.y - sh.y) ** 2 < (sh.r + 4) ** 2) { g.shots.splice(i, 1); hurtShip(g); }
  }
  // ---- enemies ----
  const slow = 1 - Math.min(.45, S.slow), fwR = S.fw ? core.r + 48 + S.fw * 14 : 0;
  for (let i = g.enemies.length - 1; i >= 0; i--) {
    const e = g.enemies[i];
    if (e.hp <= 0) { g.enemies.splice(i, 1); continue; }
    e.t += dt; e.flash = Math.max(0, e.flash - dt);
    if (e.kind === "leak") { e.r = Math.min(34, e.r + dt * 1.6); e.hp += dt * .3 * hpMul(g); e.max = Math.max(e.max, e.hp); }
    if (e.latched != null) {   // a miner stuck to the core
      e.latched += dt * .6; e.x = core.x + Math.cos(e.latched) * (core.r + e.r - 2); e.y = core.y + Math.sin(e.latched) * (core.r + e.r - 2);
      core.hp -= 2.6 * dt; if (g.rnd() < dt * 2) ev(g, "drain", { x: e.x, y: e.y });
    } else if (e.kind === "boss") {
      const d = Math.hypot(e.x - core.x, e.y - core.y), want = Math.min(g.w, g.h) * .36;
      const a = Math.atan2(e.y - core.y, e.x - core.x) + dt * .35;
      const rr = d + (want - d) * Math.min(1, dt * .6);
      e.x = core.x + Math.cos(a) * rr; e.y = core.y + Math.sin(a) * rr;
      e.fireT -= dt; e.spawnT -= dt;
      if (e.fireT <= 0) { e.fireT = Math.max(1.1, 2.3 - g.wave * .05); const n = 14, off = g.rnd() * TAU; for (let k = 0; k < n; k++) { const aa = off + k * TAU / n; g.shots.push({ x: e.x, y: e.y, vx: Math.cos(aa) * 150, vy: Math.sin(aa) * 150, life: 6 }); } ev(g, "bossShot", { x: e.x, y: e.y }); }
      if (e.spawnT <= 0) { e.spawnT = 5; for (let k = 0; k < 4; k++) spawn(g, "bug", { x: e.x + (g.rnd() - .5) * 50, y: e.y + (g.rnd() - .5) * 50 }); }
    } else {
      const T = e.chase ? sh : core, dx = T.x - e.x, dy = T.y - e.y, d = Math.hypot(dx, dy) || 1;
      const wob = e.kind === "bug" ? Math.sin(e.t * 6 + e.wob) * .35 : e.kind === "ddos" ? Math.sin(e.t * 9 + e.wob) * .25 : 0;
      const ca = Math.cos(wob), sa = Math.sin(wob), ux = (dx / d) * ca - (dy / d) * sa, uy = (dx / d) * sa + (dy / d) * ca;
      e.x += ux * e.spd * slow * dt; e.y += uy * e.spd * slow * dt;
      if (!e.chase && d < core.r + e.r) {
        if (e.kind === "miner") { e.latched = Math.atan2(e.y - core.y, e.x - core.x); ev(g, "latch", { x: e.x, y: e.y }); }
        else { core.hp -= KINDS[e.kind].dmg; ev(g, "coreHit", { x: e.x, y: e.y, dmg: KINDS[e.kind].dmg }); e.hp = 0; g.combo = 0; g.enemies.splice(i, 1); continue; }
      }
    }
    // firewall ring
    if (fwR) { const d = Math.hypot(e.x - core.x, e.y - core.y); if (d < fwR + e.r && d > fwR - 14 - e.r) { hurtEnemy(g, e, (3.5 + S.fw * 2.5) * dt * S.dmg); if (g.rnd() < dt * 8) ev(g, "fw", { x: e.x, y: e.y }); } }
    // touching the ship
    if (sh.inv <= 0 && e.hp > 0 && (e.x - sh.x) ** 2 + (e.y - sh.y) ** 2 < (e.r + sh.r - 3) ** 2) {
      hurtShip(g);
      if (e.kind !== "boss" && e.kind !== "ransom") { hurtEnemy(g, e, 999); }
    }
  }
  // ---- orbs (commits = XP) ----
  for (let i = g.orbs.length - 1; i >= 0; i--) {
    const o = g.orbs[i]; o.t += dt;
    const d = Math.hypot(sh.x - o.x, sh.y - o.y);
    if (d < 120 || o.t > 9) { const s = Math.max(260, 900 - d * 3); o.x += (sh.x - o.x) / (d || 1) * s * dt; o.y += (sh.y - o.y) / (d || 1) * s * dt; }
    if (d < sh.r + 8) { g.orbs.splice(i, 1); g.xp += o.v; ev(g, "orb"); }
  }
  if (g.xp >= g.need) { g.xp -= g.need; g.level++; g.need = Math.round(6 + g.level * 4.5 + g.level ** 2 * .45); offerCards(g); }
  // ---- the rest ----
  core.hp = Math.min(core.max, core.hp + S.regen * dt);
  g.comboT -= dt; if (g.comboT <= 0) g.combo = 0;
  if (core.hp <= 0) { core.hp = 0; g.phase = "over"; g.why = "core"; ev(g, "over"); }
  if (sh.hp <= 0) { g.phase = "over"; g.why = "ship"; ev(g, "over"); }
}
function hurtShip(g) {
  const sh = g.ship; sh.hp--; sh.inv = 1.4; g.combo = 0; ev(g, "shipHit", { x: sh.x, y: sh.y });
}
