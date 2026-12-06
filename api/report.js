const seen = (globalThis.__rp ||= new Map());
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return res.status(500).json({ error: "Reports aren't set up yet (DISCORD_WEBHOOK_URL is missing in Vercel)." });
  const b = req.body || {}, ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  if (b.hp) return res.json({ ok: true });
  const t = (seen.get(ip) || []).filter((x) => Date.now() - x < 6e5);
  if (t.length >= 3) return res.status(429).json({ error: "Too many reports. Try again in a few minutes." });
  const s = (v, n) => String(v || "").slice(0, n);
  const type = ["Bug", "Feedback", "Game request"].includes(b.type) ? b.type : "Feedback";
  const msg = s(b.message, 1500).trim();
  if (msg.length < 5) return res.status(400).json({ error: "Message is too short." });
  const fields = [{ name: "From", value: s(b.name, 40).trim() || "Anonymous", inline: true }];
  if (b.game) fields.push({ name: "Game", value: s(b.game, 80), inline: true });
  if (b.tech) fields.push({ name: "Technical info", value: "```\n" + s(b.tech, 900).replace(/```/g, "'''") + "\n```" });
  const r = await fetch(hook, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "Sentix reports", allowed_mentions: { parse: [] }, embeds: [{ title: type, description: msg, color: type === "Bug" ? 0xef4444 : 0x6366f1, fields }] }),
  });
  if (!r.ok) return res.status(502).json({ error: "Couldn't reach the report inbox." });
  seen.set(ip, [...t, Date.now()]);
  res.json({ ok: true });
}
