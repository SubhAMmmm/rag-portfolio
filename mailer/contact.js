// Contact-form logic shared by the standalone mailer (server.js, Docker) and the Vercel function (api/contact.js).
import nodemailer from "nodemailer";

const env = process.env;
const SMTP_HOST = env.SMTP_HOST || "smtp.gmail.com";
const SMTP_PORT = +(env.SMTP_PORT || 465);
const SMTP_USER = env.SMTP_USER || "";
const SMTP_PASS = env.SMTP_PASS || "";
const MAIL_TO = env.MAIL_TO || "";
const MAIL_FROM = env.MAIL_FROM || "";
const RATE = +(env.MAIL_RATE_PER_HOUR || 5);

export const configured = Boolean(SMTP_USER && SMTP_PASS && MAIL_TO);
const transport = configured
  ? nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_PORT === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } })
  : null;

// naive in-memory rate limit per IP (per instance on serverless)
const hits = new Map();
const limited = ip => {
  const now = Date.now(), win = 3600_000;
  const list = (hits.get(ip) || []).filter(t => now - t < win);
  if (list.length >= RATE) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list); return false;
};

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const clean = (s, n) => String(s ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, n);
const esc = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Validates and sends one contact message. Returns { status, body } for the caller to write out. */
export async function handleContact(body, ip = "") {
  if (limited(ip)) return { status: 429, body: { error: "Too many messages. Try again later." } };
  if (!body || typeof body !== "object") return { status: 400, body: { error: "Invalid request." } };
  if (body.website) return { status: 200, body: { ok: true } }; // honeypot: pretend success for bots

  const name = clean(body.name, 100);
  const email = clean(body.email, 200);
  const message = String(body.message ?? "").trim().slice(0, 5000);
  if (!EMAIL_RE.test(email)) return { status: 400, body: { error: "Enter a valid email so I can reply." } };
  if (message.length < 5) return { status: 400, body: { error: "Write at least a few words." } };
  if (!transport) return { status: 503, body: { error: "Mail isn't configured on the server." } };

  try {
    await transport.sendMail({
      from: MAIL_FROM || `Portfolio contact <${SMTP_USER}>`,
      to: MAIL_TO,
      replyTo: name ? `"${name.replace(/"/g, "")}" <${email}>` : email,
      subject: `Portfolio message from ${name || email}`,
      text: `From: ${name || "(no name)"} <${email}>\n\n${message}`,
      html: `<p><b>From:</b> ${esc(name || "(no name)")} &lt;${esc(email)}&gt;</p><p style="white-space:pre-wrap">${esc(message)}</p>`
    });
    return { status: 200, body: { ok: true } };
  } catch (e) {
    console.error("sendMail failed:", e.message);
    return { status: 502, body: { error: "The message couldn't be sent right now." } };
  }
}
