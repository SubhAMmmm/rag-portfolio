/* "Ship It!": an endless runner. The Docker whale carries containers through the delivery pipeline.
   Pure game logic (no DOM), so it can be stepped and tested headless; the component only draws it. */

export const STAGES = ["Plan", "Code", "Build", "Test", "Release", "Deploy", "Operate", "Monitor"];
export const STAGE_EVERY = 700;              // points per pipeline stage
export const PHYS = { gravity: 2400, jump: 780, doubleJump: 660, speed0: 430, accel: 13, speedMax: 1000 };
export const WHALE = { x: 70, w: 62, h: 34 }; // hitbox of the whale body (containers are cosmetic)

// obstacle / pickup kinds: w,h in px; y is the height of the object's bottom above the ground
export const KINDS = {
  bug:      { w: 34, h: 28, y: 0,  bad: true,  icon: "🐛", label: "bug" },
  test:     { w: 30, h: 52, y: 0,  bad: true,  icon: "❌", label: "failing test" },
  skull:    { w: 42, h: 42, y: 58, bad: true,  icon: null, label: "danger" },
  check:    { w: 26, h: 26, y: 70, bad: false, icon: "✅", label: "+25" },
  box:      { w: 28, h: 28, y: 95, bad: false, icon: "📦", label: "+1 container" },
  shield:   { w: 28, h: 28, y: 95, bad: false, icon: "🛡️", label: "rollback shield" }
};

export function newRun() {
  return {
    phase: "ready", t: 0, dist: 0, score: 0, checks: 0, speed: PHYS.speed0,
    y: 0, vy: 0, jumps: 0, lives: 3, maxLives: 4, invuln: 0, shield: 0,
    items: [], nextSpawn: 520, stage: 0, banner: { text: "Plan", until: 2 }, fx: [], shake: 0
  };
}

export function jump(g) {
  if (g.phase !== "play") return false;
  if (g.jumps === 0) { g.vy = PHYS.jump; g.jumps = 1; return true; }
  if (g.jumps === 1) { g.vy = PHYS.doubleJump; g.jumps = 2; return true; }
  return false;
}

const rand = (a, b) => a + Math.random() * (b - a);
function spawn(g, x) {
  const r = Math.random(), lvl = Math.min(1, g.t / 75);
  let kind;
  if (r < 0.08) kind = "check";
  else if (r < 0.10 && g.lives < g.maxLives) kind = "box";
  else if (r < 0.12 && g.t > 25) kind = "shield";
  else if (r < 0.12 + 0.24 * (0.45 + lvl)) kind = "skull";
  else if (r < 0.64) kind = "bug";
  else kind = "test";
  g.items.push({ kind, x, ...KINDS[kind], id: Math.random() });
  // later on, ground hazards sometimes come as a back-to-back pair: one long double jump clears both
  if ((kind === "bug" || kind === "test") && g.t > 15 && Math.random() < 0.22 * lvl + 0.08) {
    const k2 = Math.random() < 0.5 ? "bug" : "test";
    g.items.push({ kind: k2, x: x + 120 + Math.random() * 40, ...KINDS[k2], id: Math.random() });
    g.nextSpawn += 160;
  }
  // a trail of checks over ground obstacles rewards clean jumps
  else if ((kind === "bug" || kind === "test") && Math.random() < 0.3) for (let i = 0; i < 3; i++) g.items.push({ kind: "check", x: x - 40 + i * 34, ...KINDS.check, y: 110 + (i === 1 ? 18 : 0), id: Math.random() });
}

/** Advance the run by dt seconds. Returns a list of events ("jump", "hit", "pickup", "stage", "over") for sound/fx. */
export function step(g, dt, viewW) {
  const ev = [];
  if (g.phase !== "play") return ev;
  dt = Math.min(dt, 0.05);
  g.t += dt;
  g.speed = Math.min(PHYS.speedMax, PHYS.speed0 + PHYS.accel * g.t);
  // narrow screens (phones) scroll proportionally slower so you get the same reaction time as on desktop
  const scale = Math.max(0.55, Math.min(1, viewW / 900));
  const dx = g.speed * scale * dt;
  g.dist += dx;
  g.score += dx / 10;

  // whale physics
  g.vy -= PHYS.gravity * dt;
  g.y = Math.max(0, g.y + g.vy * dt);
  if (g.y === 0 && g.vy < 0) { g.vy = 0; g.jumps = 0; }
  g.invuln = Math.max(0, g.invuln - dt);
  g.shield = Math.max(0, g.shield - dt);

  // spawn by distance; gap shrinks as speed grows but always leaves room to land and jump again
  g.nextSpawn -= dx;
  if (g.nextSpawn <= 0) {
    spawn(g, viewW + 40);
    const minGap = g.speed * 0.6 + 40;
    g.nextSpawn += rand(minGap, minGap + 300);
  }

  // move + collide
  const wx = WHALE.x, wy = g.y;
  for (const it of g.items) {
    it.x -= dx;
    if (it.hit) continue;
    const pad = it.bad ? 6 : -4;                       // forgiving on hazards, generous on pickups
    const overlapX = wx + WHALE.w - pad > it.x + pad && wx + pad < it.x + it.w - pad;
    const overlapY = wy + WHALE.h - pad > it.y + pad && wy + pad < it.y + it.h - pad;
    if (!overlapX || !overlapY) continue;
    if (it.bad) {
      if (g.invuln > 0) continue;
      if (g.shield > 0) { it.hit = true; g.fx.push({ text: "blocked!", x: it.x, y: it.y + it.h, t: 0, kind: "good" }); ev.push("block"); continue; }
      it.hit = true; g.lives--; g.invuln = 1.2; g.shake = 0.25;
      g.fx.push({ text: `-1 container · ${it.label}`, x: it.x, y: it.y + it.h, t: 0, kind: "bad" });
      ev.push("hit");
      if (g.lives <= 0) { g.phase = "over"; g.failedAt = STAGES[g.stage % STAGES.length]; g.shake = 0; g.invuln = 0; ev.push("over"); }
    } else {
      it.hit = true;
      if (it.kind === "check") { g.checks++; g.score += 25; }
      if (it.kind === "box") g.lives = Math.min(g.maxLives, g.lives + 1);
      if (it.kind === "shield") g.shield = 4;
      g.fx.push({ text: it.label, x: it.x, y: it.y + it.h, t: 0, kind: "good" });
      ev.push("pickup");
    }
  }
  g.items = g.items.filter(it => it.x + it.w > -20 && !(it.hit && !it.bad));
  g.fx.forEach(f => (f.t += dt)); g.fx = g.fx.filter(f => f.t < 0.9);
  g.shake = Math.max(0, g.shake - dt);

  // pipeline stages
  const stage = Math.floor(g.score / STAGE_EVERY);
  if (stage !== g.stage) { g.stage = stage; const lap = Math.floor(stage / STAGES.length); g.banner = { text: `${STAGES[stage % STAGES.length]}${lap ? ` · v${lap + 1}` : ""}`, until: g.t + 2 }; ev.push("stage"); }
  return ev;
}
