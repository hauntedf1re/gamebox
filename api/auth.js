import { get, put } from "@vercel/blob";
import { scrypt, randomBytes, timingSafeEqual, createHmac } from "node:crypto";
import { promisify } from "node:util";

const sc = promisify(scrypt);
const secret = () => process.env.AUTH_SECRET || "";
const hm = (s) => createHmac("sha256", secret()).update(s).digest("hex");
const seen = (globalThis.__sx ||= new Map());
const recent = (k, ms) => (seen.get(k) || []).filter((t) => Date.now() - t < ms);
const mark = (k) => seen.set(k, [...recent(k, 36e5), Date.now()]);
const cookie = (v, age) => `sx_session=${v}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${age}`;
const sess = (u) => {
  const p = Buffer.from(JSON.stringify({ u, e: Date.now() + 90 * 864e5 })).toString("base64url");
  return p + "." + hm("s:" + p);
};
const who = (req) => {
  const m = /(?:^|;\s*)sx_session=([^;]+)/.exec(req.headers.cookie || "");
  if (!m) return null;
  const [p, s] = m[1].split(".");
  if (!p || !s || s.length !== 64) return null;
  const expected = hm("s:" + p);
  if (!timingSafeEqual(Buffer.from(s), Buffer.from(expected))) return null;
  try {
    const o = JSON.parse(Buffer.from(p, "base64url"));
    return o.e > Date.now() ? o.u : null;
  } catch { return null; }
};
const path = (u) => `acct/${hm("u:" + u)}.json`;

// Account records live in the private Blob store. Never fetch a private Blob URL directly.
async function read(u) {
  const result = await get(path(u), { access: "private" });
  if (!result) return null;
  const raw = await new Response(result.stream).text();
  return JSON.parse(raw);
}
async function write(u, rec) {
  return put(path(u), JSON.stringify(rec), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  });
}
function clean(d) {
  const o = {}; let n = 0, size = 0;
  if (!d || typeof d !== "object") return o;
  for (const [k, v] of Object.entries(d)) {
    if (!/^(sx|gb)\.[\w.-]{1,60}$/.test(k) || typeof v !== "string" || v.length > 2e5) continue;
    size += v.length;
    if (++n > 80 || size > 9e5) break;
    o[k] = v;
  }
  return o;
}
const nap = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  if (!secret()) return res.status(500).json({ error: "AUTH_SECRET is not set in Vercel." });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(500).json({ error: "BLOB_READ_WRITE_TOKEN is missing. Reconnect your Vercel Blob store to this project and redeploy." });
  const b = req.body || {};
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  try {
    if (b.action === "signup") {
      const u = String(b.username || "").toLowerCase(), pw = String(b.password || "");
      if (!/^[a-z0-9_]{3,20}$/.test(u)) return res.status(400).json({ error: "Username must be 3-20 letters, numbers or underscores." });
      if (pw.length < 8 || pw.length > 100) return res.status(400).json({ error: "Password must be 8-100 characters." });
      if (process.env.SIGNUP_CODE && b.invite !== process.env.SIGNUP_CODE) return res.status(403).json({ error: "Wrong invite code." });
      if (recent("su:" + ip, 36e5).length >= 5) return res.status(429).json({ error: "Too many sign-ups. Try again later." });
      if (await read(u)) return res.status(409).json({ error: "That username is taken." });
      const salt = randomBytes(16), hash = await sc(pw, salt, 32), now = Date.now();
      await write(u, { u, salt: salt.toString("base64"), hash: hash.toString("base64"), created: now, updated: now, data: clean(b.data) });
      mark("su:" + ip);
      res.setHeader("Set-Cookie", cookie(sess(u), 90 * 86400));
      return res.json({ user: u, updated: now });
    }
    if (b.action === "login") {
      const u = String(b.username || "").toLowerCase(), k = "li:" + ip + ":" + u;
      if (recent(k, 6e5).length >= 8) return res.status(429).json({ error: "Too many tries. Wait 10 minutes." });
      const rec = /^[a-z0-9_]{3,20}$/.test(u) ? await read(u) : null;
      let ok = false;
      if (rec) {
        const h = await sc(String(b.password || ""), Buffer.from(rec.salt, "base64"), 32);
        ok = timingSafeEqual(h, Buffer.from(rec.hash, "base64"));
      }
      if (!ok) { mark(k); await nap(800); return res.status(401).json({ error: "Wrong username or password." }); }
      res.setHeader("Set-Cookie", cookie(sess(u), 90 * 86400));
      return res.json({ user: u, data: rec.data || {}, updated: rec.updated || 0 });
    }
    if (b.action === "logout") {
      res.setHeader("Set-Cookie", cookie("", 0));
      return res.json({ ok: true });
    }
    const u = who(req);
    if (!u) return b.action === "me" ? res.json({ user: null }) : res.status(401).json({ error: "Not logged in." });
    const rec = await read(u);
    if (!rec) return res.status(401).json({ error: "Account not found." });
    if (b.action === "me") return res.json({ user: u, updated: rec.updated || 0 });
    if (b.action === "load") return res.json({ data: rec.data || {}, updated: rec.updated || 0 });
    if (b.action === "save") {
      rec.data = clean(b.data);
      rec.updated = Date.now();
      await write(u, rec);
      return res.json({ updated: rec.updated });
    }
    return res.status(400).json({ error: "Bad request." });
  } catch (e) {
    console.error("Account storage error:", e);
    return res.status(500).json({ error: "Account storage failed. Check that this project's BLOB_READ_WRITE_TOKEN belongs to the connected private Blob store and redeploy." });
  }
}
