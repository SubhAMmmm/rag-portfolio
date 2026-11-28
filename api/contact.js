// Vercel serverless function: POST /api/contact (same logic as the Docker mailer).
import { handleContact } from "../mailer/contact.js";

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "Method not allowed." }); }
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const out = await handleContact(body, ip);
  res.status(out.status).json(out.body);
}
