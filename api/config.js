import { list } from "@vercel/blob";
export default async function handler(req, res) {
  const base = (process.env.BLOB_BASE_URL || "").replace(/\/$/, "");
  let url = base && base + "/sentix-config.json";
  if (!url) {
    const { blobs } = await list({ prefix: "sentix-config.json", limit: 1 });
    if (!blobs.length) return res.status(404).json({ error: "Nothing published yet." });
    url = blobs[0].url;
  }
  const r = await fetch(url + "?t=" + Date.now());
  if (!r.ok) return res.status(404).json({ error: "Nothing published yet." });
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  res.setHeader("Content-Type", "application/json");
  res.send(await r.text());
}
