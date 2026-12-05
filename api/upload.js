import { put } from "@vercel/blob";
import { authed } from "./_auth.js";
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  if (!(await authed(req, res))) return;
  const { id, kind, data } = req.body || {};
  if (!/^[a-z0-9-]{1,48}$/.test(id || "") || !["html", "img"].includes(kind) || typeof data !== "string")
    return res.status(400).json({ error: "Bad request." });
  let body, type, path;
  if (kind === "html") {
    body = Buffer.from(data, "utf8"); type = "text/plain; charset=utf-8"; path = `games/${id}.html`;
  } else {
    const m = /^data:(image\/(?:webp|png|jpeg|gif));base64,([A-Za-z0-9+\/=]+)$/.exec(data);
    if (!m) return res.status(400).json({ error: "Bad image." });
    body = Buffer.from(m[2], "base64"); type = m[1]; path = `icons/${id}`;
  }
  const b = await put(path, body, { access: "public", contentType: type, addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
  res.json({ url: b.url });
}
