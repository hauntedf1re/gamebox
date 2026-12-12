import { put } from "@vercel/blob";
const base = () => String(process.env.BLOB_BASE_URL || "").replace(/\/$/, "");
const key = id => `ratings/${id}.json`;
async function read(id) {
  const b = base();
  if (!b) return { votes: {} };
  const r = await fetch(`${b}/${key(id)}?t=${Date.now()}`);
  if (r.status === 404) return { votes: {} };
  if (!r.ok) throw new Error("Storage unavailable");
  return r.json();
}
export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const id = String(req.query.game || "");
      if (!/^[a-z0-9-]{1,64}$/.test(id)) return res.status(400).json({ error: "Bad game." });
      const d = await read(id), a = Object.values(d.votes || {});
      return res.json({ count: a.length, average: a.length ? a.reduce((x, v) => x + v, 0) / a.length : 0 });
    }
    if (req.method !== "POST") return res.status(405).end();
    const { game, rating, user = "anonymous" } = req.body || {};
    if (!/^[a-z0-9-]{1,64}$/.test(game || "") || !Number.isFinite(rating) || rating < .5 || rating > 5 || Math.round(rating * 2) !== rating * 2)
      return res.status(400).json({ error: "Choose a rating from 0.5 to 5." });
    if (!base()) return res.status(500).json({ error: "BLOB_BASE_URL is not set." });
    const d = await read(game), who = String(user).slice(0, 32).replace(/[^a-z0-9_-]/gi, "") || "anonymous";
    d.votes = d.votes || {}; d.votes[who] = rating;
    await put(key(game), JSON.stringify(d), { access: "public", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
    const a = Object.values(d.votes);
    return res.json({ count: a.length, average: a.reduce((x, v) => x + v, 0) / a.length });
  } catch { return res.status(500).json({ error: "Rating service unavailable." }); }
}
