import { timingSafeEqual, createHash } from "node:crypto";
const h = (s) => createHash("sha256").update(String(s)).digest();
export async function authed(req, res) {
  const p = req.body && req.body.password, w = process.env.ADMIN_PASSWORD;
  if (w && typeof p === "string" && timingSafeEqual(h(p), h(w))) return true;
  await new Promise((r) => setTimeout(r, 1000));
  res.status(401).json({ error: w ? "Wrong password." : "ADMIN_PASSWORD is not set in Vercel." });
  return false;
}
