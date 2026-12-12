import { put } from "@vercel/blob";
import { authed } from "./_auth.js";
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  if (!(await authed(req, res))) return;
  const { id, kind, data } = req.body || {};
  if (!/^[a-z0-9-]{1,48}$/.test(id || "") || !["html", "img", "audio", "cursor"].includes(kind) || typeof data !== "string")
    return res.status(400).json({ error: "Bad request." });
  let body, type, path;
  if (kind === "html") {
    body = Buffer.from(data, "utf8"); type = "text/plain; charset=utf-8"; path = `games/${id}.html`;
  } else if (kind === "cursor") {
    const re = /^data:image\/(?:x-icon|vnd\.microsoft\.icon|cur);base64,([A-Za-z0-9+\/=]+)$/i;
    const m = re.exec(data); if (!m) return res.status(400).json({ error: "Bad cursor file." });
    body = Buffer.from(m[1], "base64"); type = "image/x-icon"; path = `cursors/${id}.cur`;
  } else {
    const re = kind === "img" ? /^data:(image\/(?:webp|png|jpeg|gif));base64,([A-Za-z0-9+\/=]+)$/ : /^data:(audio\/[a-z0-9.+-]+);base64,([A-Za-z0-9+\/=]+)$/i;
    const m = re.exec(data);
    if (!m) return res.status(400).json({ error: kind === "img" ? "Bad image." : "Bad audio file." });
    body = Buffer.from(m[2], "base64"); type = m[1]; path = (kind === "img" ? "icons/" : "music/") + id;
  }
  const b = await put(path, body, { access: "public", contentType: type, addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
  res.json({ url: b.url });
}
