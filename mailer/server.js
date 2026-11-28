// Standalone contact-form mailer: POST /api/contact -> email to MAIL_TO via SMTP (Nodemailer).
// Run: node --env-file=../.env server.js   (or through docker compose). On Vercel, api/contact.js is used instead.
import http from "node:http";
import { handleContact, configured } from "./contact.js";

const MAILER_PORT = +(process.env.MAILER_PORT || 8001);
const origins = (process.env.ALLOWED_ORIGINS || "http://localhost:5173").split(",").map(s => s.trim()).filter(Boolean);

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
  let body;
  try { body = await readJson(req); } catch { return send(res, 400, { error: "Invalid request." }, origin); }
  const out = await handleContact(body, ip);
  send(res, out.status, out.body, origin);
});

server.listen(MAILER_PORT, () => console.log(`mailer listening on :${MAILER_PORT} (smtp ${configured ? "configured" : "NOT configured"})`));
