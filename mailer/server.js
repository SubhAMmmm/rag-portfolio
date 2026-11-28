// Contact-form mailer: POST /api/contact -> email to MAIL_TO via SMTP (Nodemailer).
// Run: node --env-file=../.env server.js   (or through docker compose)
import http from "node:http";
import nodemailer from "nodemailer";

const {
  SMTP_HOST = "smtp.gmail.com",
  SMTP_PORT = "465",
  SMTP_USER = "",
  SMTP_PASS = "",
  MAIL_TO = "",
  MAIL_FROM = "",
  MAILER_PORT = "8001",
  ALLOWED_ORIGINS = "http://localhost:5173",
  MAIL_RATE_PER_HOUR = "5"
} = process.env;

const origins = ALLOWED_ORIGINS.split(",").map(s => s.trim()).filter(Boolean);
const configured = Boolean(SMTP_USER && SMTP_PASS && MAIL_TO);
const transport = configured
  ? nodemailer.createTransport({ host: SMTP_HOST, port: +SMTP_PORT, secure: +SMTP_PORT === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } })
  : null;

// naive in-memory rate limit per IP
const hits = new Map();
const limited = ip => {
  const now = Date.now(), win = 3600_000;
  const list = (hits.get(ip) || []).filter(t => now - t < win);
  if (list.length >= +MAIL_RATE_PER_HOUR) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list); return false;
};

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const clean = (s, n) => String(s ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, n);
const esc = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function send(res, status, body, origin) {
  const headers = { "Content-Type": "application/json" };
  if (origin && origins.includes(origin)) Object.assign(headers, { "Access-Control-Allow-Origin": origin, Vary: "Origin" });
  res.writeHead(status, headers);
  res.end(JSON.stringify(body));
}

function readJson(req, limit = 20_000) {
  return new Promise((resolve, reject) => {
    let size = 0, data = "";
    req.on("data", c => { size += c.length; if (size > limit) { reject(new Error("too large")); req.destroy(); } else data += c; });
    req.on("end", () => { try { resolve(JSON.parse(data || "{}")); } catch { reject(new Error("bad json")); } });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (req.method === "OPTIONS") {
    res.writeHead(204, origin && origins.includes(origin)
      ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" } : {});
    return res.end();
  }
  if (req.method === "GET" && req.url === "/healthz") return send(res, 200, { ok: true, configured }, origin);
  if (req.method !== "POST" || req.url !== "/api/contact") return send(res, 404, { error: "not found" }, origin);

  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  if (limited(ip)) return send(res, 429, { error: "Too many messages. Try again later." }, origin);

  let body;
  try { body = await readJson(req); } catch { return send(res, 400, { error: "Invalid request." }, origin); }

  if (body.website) return send(res, 200, { ok: true }, origin); // honeypot: pretend success for bots
  const name = clean(body.name, 100);
  const email = clean(body.email, 200);
  const message = String(body.message ?? "").trim().slice(0, 5000);
  if (!EMAIL_RE.test(email)) return send(res, 400, { error: "Enter a valid email so I can reply." }, origin);
  if (message.length < 5) return send(res, 400, { error: "Write at least a few words." }, origin);
  if (!transport) return send(res, 503, { error: "Mail isn't configured on the server." }, origin);

  try {
    await transport.sendMail({
      from: MAIL_FROM || `Portfolio contact <${SMTP_USER}>`,
      to: MAIL_TO,
      replyTo: name ? `"${name.replace(/"/g, "")}" <${email}>` : email,
      subject: `Portfolio message from ${name || email}`,
      text: `From: ${name || "(no name)"} <${email}>\n\n${message}`,
      html: `<p><b>From:</b> ${esc(name || "(no name)")} &lt;${esc(email)}&gt;</p><p style="white-space:pre-wrap">${esc(message)}</p>`
    });
    send(res, 200, { ok: true }, origin);
  } catch (e) {
    console.error("sendMail failed:", e.message);
    send(res, 502, { error: "The message couldn't be sent right now." }, origin);
  }
});

server.listen(+MAILER_PORT, () => console.log(`mailer listening on :${MAILER_PORT} (smtp ${configured ? "configured" : "NOT configured"})`));
