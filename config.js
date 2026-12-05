import { list } from "@vercel/blob";
export default async function handler(req, res) {
  const { blobs } = await list({ prefix: "sentix-config.json", limit: 1 });
  if (!blobs.length) return res.status(404).json({ error: "Nothing published yet." });
  const r = await fetch(blobs[0].url + "?t=" + Date.now());
  res.setHeader("Cache-Control", "public, s-maxage=10, stale-while-revalidate=30");
  res.setHeader("Content-Type", "application/json");
  res.send(await r.text());
}
