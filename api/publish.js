import { put } from "@vercel/blob";
import { authed } from "./_auth.js";
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  if (!(await authed(req, res))) return;
  const c = req.body && req.body.config;
  if (!c || typeof c !== "object") return res.status(400).json({ error: "Bad request." });
  const body = JSON.stringify(c);
  if (body.length > 1e6) return res.status(413).json({ error: "Config too large." });
  await put("sentix-config.json", body, { access: "public", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
  res.json({ ok: true });
}
