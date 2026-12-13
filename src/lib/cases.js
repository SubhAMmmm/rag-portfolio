/* 3AM DETECTIVE: the case files. Pure data plus a few helpers, so cases can be checked in Node.
   Every case: 3 suspects (one culprit), 5 clues (some are red herrings), proof = the clue ids that nail the culprit,
   3 fixes (one right; the wrong ones say why). Clue kinds: graph, log, diff, table, chat, status, browser. */

export const APP = "PizzaPlz";

export const CAST = {
  maya:   { face: "👩‍💻", name: "Maya", role: "Developer", color: "#7DB7FF" },
  kabir:  { face: "🧑‍🎓", name: "Kabir", role: "Intern", color: "#FFD54A" },
  cron:   { face: "🤖", name: "CronBot", role: "Night jobs", color: "#A6E36A" },
  cloudy: { face: "☁️", name: "Cloudy", role: "Cloud provider", color: "#B9DAFF" },
  db:     { face: "🗄️", name: "Dee Bee", role: "Database", color: "#FF9CC8" },
  cert:   { face: "🔒", name: "Mr. Cert", role: "TLS certificate", color: "#6EE7B7" },
  hacker: { face: "🥷", name: "Shadow", role: "Hacker", color: "#B79BFF" },
  scaler: { face: "📈", name: "Auto", role: "Autoscaler", color: "#FFAA5C" },
  pipe:   { face: "🚀", name: "Pipe", role: "CI/CD pipeline", color: "#7EE0F0" }
};

export const CASES = [
  {
    id: "memory", title: "The Midnight Memory Thief", start: 3, rate: 600,
    symptom: "PizzaPlz gets slower and slower… then 502 errors.",
    suspects: {
      maya: { line: "I shipped a teeny feature at 2:50. Teeny!", confess: "Okay okay… my sessions never got cleared 😅" },
      cron: { line: "BEEP. Nightly backup at 03:00. Same as always.", deny: "BEEP BOOP. Memory was climbing BEFORE I woke up." },
      cloudy: { line: "My servers are perfectly healthy ☁️", deny: "Check my status page, darling. All green." }
    },
    culprit: "maya", proof: ["mem", "deploys"],
    clues: [
      { id: "mem", icon: "📈", title: "Server memory", kind: "graph", unit: "%", max: 100, danger: 90, x: ["02:30", "03:05"],
        series: [38, 38, 39, 38, 41, 47, 55, 63, 72, 81, 90, 99, 99], mark: { i: 4, text: "v2.4 live" } },
      { id: "oom", icon: "📜", title: "Error log", kind: "log",
        lines: [["03:01", "WARN", "web-3 memory at 97%"], ["03:02", "ERR", "web-3 OOMKilled (out of memory)", 1], ["03:02", "ERR", "web-5 OOMKilled", 1], ["03:03", "ERR", "502 Bad Gateway ×1,204"]] },
      { id: "deploys", icon: "🚢", title: "Deploy history", kind: "table",
        rows: [["02:50", "v2.4 · Maya · “keep sessions in memory”", 1], ["Mon", "v2.3 · Maya · “fix typo”"], ["Fri", "v2.2 · Kabir · “new toppings”"]] },
      { id: "cronlog", icon: "🤖", title: "CronBot’s log", kind: "log",
        lines: [["03:00", "INFO", "backup started"], ["03:04", "INFO", "backup done ✓ (4 min)"]] },
      { id: "status", icon: "☁️", title: "Cloud status", kind: "status", rows: [["Servers", 1], ["Network", 1], ["Storage", 1]] }
    ],
    fixes: [
      { t: "Roll back to v2.3", ok: true },
      { t: "Cancel the nightly backup", why: "Memory was already climbing before the backup started." },
      { t: "Restart everything and hope", why: "It’ll fill up again in 10 minutes. The leak is still there." }
    ],
    hint: "What changed just before the graph started climbing?",
    reveal: "Maya’s v2.4 kept every visitor’s session in memory and never let any go. Memory climbed until Kubernetes killed the pods: OOMKilled.",
    lesson: "A memory leak is a graph that only goes up. Roll back first, debug in daylight."
  },
  {
    id: "cert", title: "The Padlock That Expired", start: 2, rate: 700,
    symptom: "Every browser screams: “Your connection is not private!”",
    suspects: {
      cert: { line: "I’m valid! I’m always valid! …right?", confess: "I… expired at midnight. Nobody renewed me 😢" },
      hacker: { line: "Hacking? Me? Tonight I’m just watching.", deny: "If I’d broken in, you wouldn’t get a warning. You’d get nothing 😏" },
      kabir: { line: "I only changed the logo colour yesterday!", deny: "It’s a nicer orange. That’s ALL I did, promise!" }
    },
    culprit: "cert", proof: ["certinfo", "browser", "mail"],
    clues: [
      { id: "browser", icon: "🌐", title: "What customers see", kind: "browser", url: "https://pizzaplz.com", err: "NET::ERR_CERT_DATE_INVALID" },
      { id: "certinfo", icon: "🔒", title: "Certificate details", kind: "table",
        rows: [["Issued to", "pizzaplz.com"], ["Issued", "1 year ago"], ["Expires", "Today, 00:00", 1], ["Auto-renew", "OFF", 1]] },
      { id: "scan", icon: "🛡️", title: "Security scan", kind: "status", rows: [["No strange logins", 1], ["No changed files", 1], ["No malware", 1]] },
      { id: "logo", icon: "🎨", title: "Kabir’s change", kind: "diff", file: "logo.css · yesterday",
        lines: [["-", "color: #FF7A00;"], ["+", "color: #FF8C1A;"]] },
      { id: "mail", icon: "📭", title: "Old admin inbox", kind: "chat",
        msgs: [["🔒 CertBot", "Your certificate expires in 7 days!"], ["🔒 CertBot", "…expires in 1 DAY!!", 1], ["📭", "(nobody reads this inbox any more)"]] }
    ],
    fixes: [
      { t: "Renew it & switch on auto-renew", ok: true },
      { t: "Undo Kabir’s logo change", why: "A colour can’t break the padlock. The warning stays." },
      { t: "Block every IP address", why: "Now nobody can visit at all. And there was no break-in." }
    ],
    hint: "What does the padlock have printed on it?",
    reveal: "The site’s TLS certificate (the padlock) expired at midnight. The reminders went to an inbox nobody reads, so browsers stopped trusting PizzaPlz.",
    lesson: "Certificates expire. Let a robot like Let’s Encrypt renew them, not someone’s memory."
  },
  {
    id: "dns", title: "The Typo in the Phonebook", start: 4, rate: 800,
    symptom: "“This site can’t be reached.” Not slow. Just… gone.",
    suspects: {
      kabir: { line: "I tidied up some DNS records. You’re welcome! 🧹", confess: "Oh no. I typed .cmo instead of .com 🫠" },
      db: { line: "I’m fine! Bored, actually. Nobody’s asking me anything.", deny: "No queries since 02:58. I’m the victim here!" },
      cloudy: { line: "Servers up, network up. All green ☁️", deny: "Your servers are running fine. Nobody can FIND them." }
    },
    culprit: "kabir", proof: ["zone", "lookup"],
    clues: [
      { id: "lookup", icon: "🔎", title: "DNS lookup", kind: "log",
        lines: [["03:00", "ERR", "pizzaplz.com → no such name", 1], ["03:00", "INFO", "pizzaplz.cmo → 34.12.8.9", 1]] },
      { id: "zone", icon: "📒", title: "DNS records · 02:58", kind: "diff", file: "edited by Kabir",
        lines: [["-", "pizzaplz.com  →  34.12.8.9", 1], ["+", "pizzaplz.cmo  →  34.12.8.9", 1], [" ", "www  →  pizzaplz.com"]] },
      { id: "dbq", icon: "🗄️", title: "Database queries", kind: "graph", unit: "/s", max: 140, x: ["02:40", "03:05"],
        series: [120, 118, 122, 119, 121, 40, 0, 0, 0, 0, 0], mark: { i: 5, text: "02:58" } },
      { id: "status", icon: "☁️", title: "Cloud status", kind: "status", rows: [["Servers", 1], ["Network", 1], ["Storage", 1]] },
      { id: "chat", icon: "💬", title: "#team chat", kind: "chat",
        msgs: [["🧑‍🎓 Kabir", "cleaned up the DNS records, way tidier now ✨", 1], ["👩‍💻 Maya", "👍 (02:59)"]] }
    ],
    fixes: [
      { t: "Change the record back to .com", ok: true },
      { t: "Restart the database", why: "Dee Bee is fine. Nobody can even reach her." },
      { t: "Move to a new cloud", why: "The new cloud would still be listed under the wrong name." }
    ],
    hint: "The servers are up. So why can’t anyone find them?",
    reveal: "DNS is the internet’s phonebook. Kabir’s tidy-up renamed pizzaplz.com to pizzaplz.cmo, so every browser asked for a name that no longer existed.",
    lesson: "One typo in DNS and nobody can find you. Review DNS changes like code."
  },
  {
    id: "disk", title: "The Disk That Ate Itself", start: 5, rate: 650,
    symptom: "Orders fail with a weird error: “No space left on device.”",
    suspects: {
      cron: { line: "BEEP. My jobs run perfectly. All of them. Probably.", confess: "BEEP… log cleanup paused since Monday. Error 404: excuse not found." },
      hacker: { line: "A giant file? Not my style. I travel light.", deny: "I steal data. I don’t leave 48 GB of it lying around 😏" },
      maya: { line: "I didn’t deploy anything this week!", deny: "Check the deploys. Nothing since Friday!" }
    },
    culprit: "cron", proof: ["jobs"],
    clues: [
      { id: "disk", icon: "💾", title: "Disk used", kind: "graph", unit: "%", max: 100, danger: 90, x: ["Mon", "now"],
        series: [52, 58, 63, 69, 74, 80, 86, 92, 97, 100] },
      { id: "err", icon: "📜", title: "Error log", kind: "log",
        lines: [["03:10", "ERR", "save order #8812: No space left on device", 1], ["03:10", "ERR", "save order #8813: No space left on device"]] },
      { id: "files", icon: "📂", title: "Biggest files", kind: "table",
        rows: [["/var/log/app.log", "48 GB", 1], ["/data/orders.db", "6 GB"], ["/home/photos", "1 GB"]] },
      { id: "jobs", icon: "🤖", title: "CronBot’s jobs", kind: "table",
        rows: [["backup-db", "every night ✓"], ["cleanup-logs", "PAUSED since Mon ⏸", 1], ["send-coupons", "Fridays ✓"]] },
      { id: "deploys", icon: "🚢", title: "Deploy history", kind: "table", rows: [["Fri", "v3.1 · Maya"], ["Wed", "v3.0 · Maya"]] }
    ],
    fixes: [
      { t: "Clear old logs & un-pause cleanup", ok: true },
      { t: "Delete the orders database", why: "That’s everyone’s orders! The log file is the space hog." },
      { t: "Reinstall the server", why: "Logs will pile up again by next week." }
    ],
    hint: "The disk started filling on Monday. Whose job is tidying it?",
    reveal: "CronBot’s log cleanup was paused on Monday and nobody switched it back on. The log grew to 48 GB until the disk was 100% full and new orders couldn’t be saved.",
    lesson: "Disks fill up silently. Rotate logs, and alert at 80% full, not 100%."
  },
  {
    id: "spike", title: "The Influencer Stampede", start: 2, rate: 1200,
    symptom: "Traffic ×50 at 03:00! The app is drowning.",
    suspects: {
      hacker: { line: "Huge traffic, 3am… looks like an attack, doesn’t it? 😏", deny: "Wasn’t me! Those are REAL people. I’m almost jealous." },
      scaler: { line: "I add servers when it’s busy. That’s literally my job!", confess: "I wanted 20 servers… but someone capped me at 3 😩" },
      cloudy: { line: "I have thousands of spare servers. Just saying.", deny: "My servers were ready. Nobody asked for them!" }
    },
    culprit: "scaler", proof: ["hpa"],
    clues: [
      { id: "traffic", icon: "📈", title: "Visitors / min", kind: "graph", unit: "k", max: 100, x: ["02:40", "03:10"],
        series: [2, 2, 3, 2, 3, 60, 95, 100, 98, 99], mark: { i: 5, text: "03:00" } },
      { id: "refs", icon: "🧭", title: "Where visitors come from", kind: "table",
        rows: [["instagram.com", "92%", 1], ["google.com", "5%"], ["other", "3%"]] },
      { id: "fw", icon: "🧱", title: "Firewall", kind: "status", rows: [["No attack patterns", 1], ["No bad bots", 1], ["Real browsers", 1]] },
      { id: "hpa", icon: "⚙️", title: "Autoscaler settings", kind: "table",
        rows: [["Servers wanted", "20", 1], ["max_servers", "3", 1], ["Running", "3, all at 100% CPU"]] },
      { id: "post", icon: "📸", title: "Instagram · 03:00", kind: "chat",
        msgs: [["⭐ @MegaStar · 12M", "PizzaPlz at 3am is ELITE 🍕🔥 order NOW", 1], ["💬 4,812 replies", "ordering!!!"]] }
    ],
    fixes: [
      { t: "Raise max servers so it can scale", ok: true },
      { t: "Block all Instagram visitors", why: "Those are hungry customers! You’d block your best night ever." },
      { t: "Report the hacker", why: "There was no attack. Just fans." }
    ],
    hint: "Do these visitors look like bots… or like hungry fans?",
    reveal: "It wasn’t an attack. It was fans! A star with 12M followers posted at 3am. Auto wanted 20 servers but was capped at 3, so those 3 drowned.",
    lesson: "Not every spike is an attack. Set autoscaling limits for your best day, not your average day."
  },
  {
    id: "index", title: "The Missing Index", start: 3, rate: 900,
    symptom: "Every page takes 8 seconds. Then: 504 timeouts.",
    suspects: {
      db: { line: "I’m working SO hard. 100% CPU! Appreciate me!", deny: "I’m reading every row because someone took my index! 😤" },
      pipe: { line: "I just run the steps I’m given. Beep-boop-deploy.", confess: "Migration 042 said DROP the index… so I dropped it 😬" },
      hacker: { line: "SQL injection? Please. I’d steal it, not slow it.", deny: "Slow sites are boring. Didn’t touch it." }
    },
    culprit: "pipe", proof: ["mig", "pipeline"],
    clues: [
      { id: "qtime", icon: "⏱️", title: "Query time", kind: "graph", unit: "ms", max: 4500, danger: 1000, x: ["02:40", "03:10"],
        series: [5, 5, 6, 5, 5, 3900, 4100, 4000, 4200], mark: { i: 5, text: "deploy #812" } },
      { id: "slow", icon: "🐢", title: "Slow query log", kind: "log",
        lines: [["03:02", "WARN", "find orders of user 42 · 4.1 s", 1], ["03:02", "WARN", "↳ read 9,800,000 rows (no index!)", 1]] },
      { id: "pipeline", icon: "🚀", title: "Pipe’s run #812 · 03:00", kind: "table",
        rows: [["build", "✓ 2 min"], ["tests", "✓ 4 min"], ["run migration 042", "✓", 1], ["deploy", "✓"]] },
      { id: "mig", icon: "📄", title: "042_cleanup.sql", kind: "diff", file: "database migration",
        lines: [[" ", "-- tidy unused stuff"], ["+", "DROP INDEX idx_orders_user;", 1], ["+", "DROP TABLE old_promos;"]] },
      { id: "cpu", icon: "🔥", title: "Database CPU", kind: "graph", unit: "%", max: 100, danger: 90, x: ["02:40", "03:10"],
        series: [20, 22, 21, 20, 22, 98, 100, 100, 99] }
    ],
    fixes: [
      { t: "Re-create the index", ok: true },
      { t: "Buy a 10× bigger database", why: "Costs a fortune and it’s still reading 9.8 million rows." },
      { t: "Delete half the orders", why: "Customers want their order history!" }
    ],
    hint: "Dee Bee is a victim. What did the 03:00 run change inside her?",
    reveal: "Migration 042 dropped the index on orders. Without it, Dee Bee read all 9.8 million rows for every page, like a book with no index.",
    lesson: "Indexes make lookups fast. Review migrations, and test them on real-sized data."
  },
  {
    id: "key", title: "The Leaky Key", start: 6, rate: 500,
    symptom: "Servers at 100% CPU… and the cloud bill hit $4,800 overnight.",
    suspects: {
      hacker: { line: "Me? I’m just… mining. For fun 😇", confess: "Fine. Found your key on GitHub in 4 minutes. Thanks for the free servers 😈" },
      kabir: { line: "I pushed my config so the team could use it!", deny: "I pushed the file… but I’m not the one mining at 3am!" },
      cloudy: { line: "I rent servers to whoever has the key!", deny: "A valid key asked for 40 servers. I said yes!" }
    },
    culprit: "hacker", proof: ["login", "procs"],
    clues: [
      { id: "bill", icon: "💸", title: "Cloud bill per day", kind: "graph", unit: "$", max: 5000, danger: 500, x: ["Mon", "today"],
        series: [20, 21, 19, 20, 22, 900, 2400, 4800] },
      { id: "procs", icon: "🖥️", title: "Running on every server", kind: "table",
        rows: [["xmrig (crypto miner)", "99% CPU", 1], ["pizzaplz-web", "1% CPU"]] },
      { id: "commit", icon: "🐙", title: "Public repo · 02:37", kind: "diff", file: "config.js · by Kabir",
        lines: [["+", "// config.js"], ["+", "CLOUD_SECRET = \"AKIA9F…REAL…KEY\"", 1]] },
      { id: "login", icon: "🔑", title: "Login log", kind: "log",
        lines: [["02:41", "WARN", "login with Kabir’s key · unknown country", 1], ["02:42", "INFO", "40 new servers started"]] },
      { id: "chat", icon: "💬", title: "#team chat", kind: "chat",
        msgs: [["🧑‍🎓 Kabir", "pushed the config so everyone has the keys 🙌"], ["👩‍💻 Maya", "wait… is that repo PUBLIC??", 1]] }
    ],
    fixes: [
      { t: "Revoke the key & kill the miners", ok: true },
      { t: "Just make the repo private", why: "Too late. The key was already copied, and it still works." },
      { t: "Fire Kabir", why: "Blame the process, not people. And the key still works." }
    ],
    hint: "Someone logged in from far away at 02:41. Who’s using that key?",
    reveal: "Kabir pushed a secret key to a public repo. Bots scan GitHub for keys all day: Shadow found it in 4 minutes and started 40 crypto-mining servers on your bill.",
    lesson: "Never commit secrets. If one leaks, revoke it at once. Hiding the repo isn’t enough."
  },
  {
    id: "region", title: "The Cloud That Lied", start: 4, rate: 1500,
    symptom: "Half the world can order pizza. The other half sees errors.",
    suspects: {
      cloudy: { line: "Status page says all green. Everything is FINE ☁️🙂", confess: "Okay… us-east is down. My status page updates slowly 😳" },
      maya: { line: "I haven’t deployed in 3 days!", deny: "Look at the deploys. Nothing since Tuesday!" },
      db: { line: "My copies in both regions are fine… I think.", deny: "My eu-west copy is perfect. It’s the US half that’s cut off." }
    },
    culprit: "cloudy", proof: ["regions", "tweets", "dbrep"],
    clues: [
      { id: "status", icon: "☁️", title: "Cloud status page", kind: "status", rows: [["Servers", 1], ["Network", 1], ["All regions", 1]] },
      { id: "regions", icon: "🗺️", title: "Errors by region", kind: "table",
        rows: [["us-east", "100% errors 🔥", 1], ["eu-west", "0% ✓"], ["asia", "0% ✓"]] },
      { id: "deploys", icon: "🚢", title: "Deploy history", kind: "table", rows: [["Tue", "v4.2 · Maya"], ["since then", "nothing"]] },
      { id: "tweets", icon: "🐦", title: "#outage is trending", kind: "chat",
        msgs: [["🎮 @gameco", "is the cloud down? our app too", 1], ["🏦 @bankly", "us-east problems??"], ["🎵 @tunely", "same here 😩"]] },
      { id: "dbrep", icon: "🗄️", title: "Database copies", kind: "status", rows: [["Copy in us-east", 0], ["Copy in eu-west", 1]] }
    ],
    fixes: [
      { t: "Switch everyone to eu-west", ok: true },
      { t: "Roll back Maya’s code", why: "There was nothing to roll back. No deploys in 3 days." },
      { t: "Wait for the status page", why: "It still says green! Customers can’t wait that long." }
    ],
    hint: "Is it broken everywhere, or only in one place?",
    reveal: "A whole cloud region, us-east, went down. Cloudy’s status page still said green because it updates slowly. It wasn’t PizzaPlz’s code at all.",
    lesson: "Even giant clouds go down. Run in more than one region and practise switching."
  }
];

// angry customers, popping up while the site is down
export const TWEETS = [
  "is PizzaPlz down or is it just me 😩", "I’m STARVING and the app won’t load 😭", "3am pizza cravings and the app is dead 💀",
  "@PizzaPlz pls fix 🙏🍕", "switching to cereal 🥣", "my pizza is stuck in limbo", "refreshing every 5 seconds…",
  "PizzaPlz you had ONE job", "whole hostel waiting for pizza rn 👀", "plot twist: no pizza tonight"
];

// time: the outage clock runs while you investigate; every action costs minutes of downtime too
export const COST = { tick: 1, flip: 3, hint: 5, accuse: 10, proof: 6, fix: 8 };
export const TICK_MS = 3000;
export const PAR = { three: 38, two: 65 };
export const starsFor = min => (min <= PAR.three ? 3 : min <= PAR.two ? 2 : 1);

export const RANKS = [[0, "Rookie"], [4, "Junior Detective"], [9, "Detective"], [14, "Inspector"], [19, "Chief Inspector"], [24, "Legend of 3AM"]];
export const rankOf = stars => RANKS.reduce((r, [n, name]) => (stars >= n ? name : r), RANKS[0][1]);

export const clockAt = min => { const t = 3 * 60 + min; return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };

const KEY = "dt-progress";
export const loadProgress = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const saveProgress = p => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } };
export const unlocked = (p, i) => i === 0 || !!p[CASES[i - 1].id];
export const totalStars = p => CASES.reduce((s, c) => s + (p[c.id] || 0), 0);

// sanity check for development: every case is solvable and consistent
export function validate() {
  const bad = [];
  for (const c of CASES) {
    const ids = c.clues.map(k => k.id), sus = Object.keys(c.suspects);
    if (sus.length !== 3) bad.push(c.id + ": needs 3 suspects");
    if (!sus.includes(c.culprit)) bad.push(c.id + ": culprit not a suspect");
    for (const s of sus) { if (!CAST[s]) bad.push(c.id + ": unknown cast " + s); if (s === c.culprit ? !c.suspects[s].confess : !c.suspects[s].deny) bad.push(c.id + ": " + s + " missing line"); }
    if (ids.length !== 5 || new Set(ids).size !== 5) bad.push(c.id + ": needs 5 unique clues");
    if (!c.proof.length || c.proof.some(p => !ids.includes(p))) bad.push(c.id + ": bad proof");
    if (c.fixes.length !== 3 || c.fixes.filter(f => f.ok).length !== 1 || c.fixes.some(f => !f.ok && !f.why)) bad.push(c.id + ": bad fixes");
  }
  return bad;
}
