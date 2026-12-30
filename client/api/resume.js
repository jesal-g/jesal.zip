import { createHash } from "node:crypto";
import { music } from "./_lib/music.js";
import { redis, redisConfigured } from "./_lib/redis.js";

// jesal.zip/resume.pdf (vercel.json): the resume in Google Docs, as a PDF, always the latest version.
// The doc has to be shared as "anyone with the link can view", with its id in RESUME_DOC_ID. The id stays
// on the server. ?music=… is something else, what Jesal listens to (_lib/music.js): the free plan has no room for
// another function. Each new version is also kept in Redis, and that copy is sent when Google doesn't answer.
const COPY = "site:resume"; // hash: { hash, pdf (base64) }
const MAX = 3 * 1024 * 1024;

async function fromGoogle() {
  const id = process.env.RESUME_DOC_ID;
  if (!/^[\w-]{20,}$/.test(id || "")) throw new Error("RESUME_DOC_ID isn't set");
  const res = await fetch(`https://docs.google.com/document/d/${id}/export?format=pdf`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Google answered ${res.status}`);
  const pdf = Buffer.from(await res.arrayBuffer());
  // A doc that isn't shared answers with a sign-in page
  if (pdf.subarray(0, 5).toString() !== "%PDF-") throw new Error("Google didn't send a PDF. Is the doc still shared by link?");
  if (pdf.length > MAX) throw new Error("The resume is too big to send");
  return pdf;
}

const readCopy = async (field) => (redisConfigured() ? redis("HGET", COPY, field) : null);

async function keepCopy(pdf) {
  if (!redisConfigured()) return;
  const hash = createHash("sha256").update(pdf).digest("hex");
  if ((await readCopy("hash")) !== hash) await redis("HSET", COPY, "hash", hash, "pdf", pdf.toString("base64"));
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") return res.status(405).json({ error: "GET only" });
  if (req.query?.music !== undefined) return music(req, res);
  let pdf;
  let fresh = true;
  try {
    pdf = await fromGoogle();
    await keepCopy(pdf).catch((e) => console.error(e));
  } catch (e) {
    console.error(e);
    fresh = false;
    pdf = Buffer.from((await readCopy("pdf").catch(() => null)) || "", "base64");
  }
  if (!pdf.length) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).json({ error: "The resume isn't available right now. Try again in a minute." });
  }
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", 'inline; filename="Jesal_Gandhi_Resume.pdf"');
  // Vercel keeps it for two minutes, so most visits don't wait for Google. A saved copy is only kept briefly.
  res.setHeader("Cache-Control", fresh ? "public, max-age=0, s-maxage=120, stale-while-revalidate=600" : "public, max-age=0, s-maxage=20");
  return res.status(200).send(pdf);
}
