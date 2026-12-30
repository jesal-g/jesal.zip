// The site with its /api, on a fake Redis filled with made-up data, for looking at signed-in pages.
// Usage: npm run dev:signed-in, then open the address it prints. Nothing here touches the real database.
import { readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import ffmpeg from "ffmpeg-static";
import { createServer } from "vite";
import { fakeGoogle } from "./fake-google.mjs";
import { fakeLastfm } from "./fake-lastfm.mjs";

const api = (name) => new URL(`../api/${name}.js`, import.meta.url).href;
const port = Number(process.env.PORT || 5199);
process.env.KV_REST_API_URL = "https://fake-redis.local";
process.env.KV_REST_API_TOKEN = "t";
process.env.SESSION_SECRET = "local-session-secret";
process.env.TOTP_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

const iso = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const store = new Map();
const hashes = new Map();
const prob = (id, stage, next, results, note = "", site = "neetcode") => [
  id,
  JSON.stringify({ id, site, note, stage, next: iso(next), mastered: false, added: iso(-40), attempts: results.map((r, i) => ({ date: iso(-30 + i * 6), result: r })) }),
];
hashes.set("lc:problems", new Map([
  prob("max-water-container", 1, -4, ["hint", "ok"], "Move the shorter wall inward."),
  prob("binary-search", 3, -2, ["ok", "ok", "ok"]),
  prob("merge-two-sorted-linked-lists", 3, -2, ["fail", "ok", "ok"], "Dummy head, then compare and advance."),
  prob("same-binary-tree", 2, 0, ["ok", "ok"]),
  prob("valid-tree", 0, 0, ["fail"]),
  prob("two-integer-sum", 2, 1, ["ok", "ok"]),
  prob("anagram-groups", 2, 3, ["hint", "ok", "ok"]),
  prob("duplicate-integer", 4, 6, ["ok", "ok", "ok", "ok"]),
  prob("is-palindrome", 3, 9, ["ok", "hint", "ok"]),
  prob("three-integer-sum", 1, 12, ["fail", "ok"]),
  prob("cpp-log-line", 1, 2, ["ok"], "", "drill"),
  prob("py-merge", 0, 0, ["fail"], "", "drill"),
]));
hashes.set("lc:inbox", new Map([
  ["nc-top-k-elements-in-list", JSON.stringify({ id: "nc-top-k-elements-in-list", slug: "top-k-elements-in-list", site: "neetcode", at: new Date(Date.now() - 864e5).toISOString(), source: "neetcode" })],
]));
store.set("lc:sync:at", String(Date.now() + 864e7)); // never calls GitHub

const posts = [
  ["Crispy Gochujang Chicken Bowl", "mains", "madeup.kitchen", "Ingredients:\n1 lb chicken thighs\n2 tbsp gochujang\n1 cup rice\n1 tbsp honey\n2 cloves garlic\nInstructions:\n1. Cook the rice.\n2. Toss the chicken in gochujang, honey and garlic.\n3. Sear 5 minutes a side until crisp.\n4. Slice and serve over the rice.\n520 calories, 45g protein", { mains: 1 }],
  ["Lemon Orzo with Peas", "pasta", "sample.cook", "Ingredients:\n1 cup orzo\n1 cup peas\n1 lemon\n1/2 cup parmesan\nInstructions:\n1. Boil the orzo.\n2. Stir in peas, lemon and parmesan.\n410 calories, 18g protein"],
  ["Smashed Turkey Tacos", "wraps", "not.a.real.chef", "Ingredients:\n1 lb ground turkey\n8 small tortillas\n1 cup shredded cheese\nInstructions:\n1. Press turkey onto tortillas.\n2. Cook meat side down 3 minutes.\n3. Flip and add cheese.\n480 calories, 42g protein"],
  ["Red Lentil Soup", "soups", "madeup.kitchen", "Ingredients:\n1 cup red lentils\n1 onion\n4 cups broth\nInstructions:\n1. Soften the onion.\n2. Add lentils and broth, simmer 20 minutes.\n320 calories, 19g protein"],
  ["Cottage Cheese Egg Bites", "breakfast", "sample.cook", "Ingredients:\n6 eggs\n1 cup cottage cheese\nInstructions:\n1. Blend.\n2. Bake at 325 for 25 minutes.\n210 calories, 24g protein"],
  ["Charred Broccoli Salad", "sides", "not.a.real.chef", "A side for everything. Char the broccoli hard, then dress it while it is hot."],
  ["Chili Lime Popcorn", "snacks", "sample.cook", "Popcorn, lime zest, chili powder. That is it."],
  ["Whipped Feta Dip", "sauces", "madeup.kitchen", "Ingredients:\n8 oz feta\n1/2 cup Greek yogurt\nInstructions:\n1. Blend until smooth.\n2. Top with honey."],
  ["Protein Brownie Bake", "desserts", "sample.cook", "Ingredients:\n1/2 cup cocoa powder\n2 scoops protein powder\n1 cup Greek yogurt\nInstructions:\n1. Mix.\n2. Bake 20 minutes.\n180 calories, 20g protein"],
  ["How to Temper Chocolate", "tips", "not.a.real.chef", "Technique: melt two thirds, stir in the rest off the heat."],
];
const items = new Map();
for (let i = 0; i < 40; i++) {
  const [title, kind, account, caption] = posts[i % posts.length];
  const youtube = i === 39; // one dashboard can mix where posts come from
  const id = `${youtube ? "yt-" : ""}Fake${String(i).padStart(7, "0")}`;
  const link = youtube ? `https://www.youtube.com/watch?v=${id.slice(3)}` : `https://www.instagram.com/reel/${id}/`;
  items.set(id, JSON.stringify({ id, link, account, caption, title: i < posts.length ? title : `${title} ${Math.floor(i / posts.length) + 1}`, kind, at: Date.now() - i * 36e5, ...(i > 1 && !youtube ? { video: { bytes: 1, ...(i === 10 ? { pictures: true } : {}) } } : {}) }));
}
hashes.set("ig:items:recipes", items);
// A second dashboard, without `access`, so it's private
hashes.set("ig:dashboards", new Map([["workouts", JSON.stringify({ slug: "workouts", title: "Workouts", folder: "Workouts", item: ["workout", "workouts"], kinds: [{ id: "legs", label: "Legs", color: "blue", words: "squat" }], tags: [] })]]));

// A one-page PDF standing in for the resume. RESUME_FILE=path/to/a.pdf uses a real one instead.
const line = "BT /F1 28 Tf 72 700 Td (A sample resume) Tj ET";
const samplePdf = `%PDF-1.4
1 0 obj <</Type/Catalog/Pages 2 0 R>> endobj
2 0 obj <</Type/Pages/Kids[3 0 R]/Count 1>> endobj
3 0 obj <</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>> endobj
4 0 obj <</Length ${line.length}>> stream
${line}
endstream endobj
5 0 obj <</Type/Font/Subtype/Type1/BaseFont/Helvetica>> endobj
trailer <</Root 1 0 R>>`;
process.env.LASTFM_USER = "made-up";
process.env.LASTFM_API_KEY = "made-up";
process.env.YOUTUBE_API_KEY = "made-up";
process.env.GEMINI_API_KEY = "made-up";
process.env.AI_TAKES = "1500"; // so you can see it working
process.env.RESUME_DOC_ID = "a-made-up-google-doc-id";
process.env.DASHBOARDS_PAGE = `http://localhost:${port}/dashboards`;

// Stands in for the private bucket. A saved video is a few seconds of moving color, different for each post
Object.assign(process.env, { R2_ACCOUNT_ID: "made-up", R2_BUCKET: "videos", R2_ACCESS_KEY_ID: "made-up", R2_SECRET_ACCESS_KEY: "made-up" });
const files = new Map();
const PALETTE = ["dd7a17", "ffd19c", "c79a00", "b0ecb0", "3f9e4d", "d9487d", "ffbcae", "7d5bd6", "1f968c", "ffee99"];
async function savedFile(key) {
  if (files.has(key) || key.includes(".clip.") || !key.endsWith(".mp4")) return files.get(key) || "";
  const n = Number(key.match(/(\d+)\.mp4$/)?.[1] || 0);
  const to = join(tmpdir(), `made-up-${process.pid}-${n}.mp4`);
  const color = (i) => `0x${PALETTE[(n * 3 + i) % PALETTE.length]}`;
  await promisify(execFile)(ffmpeg, ["-v", "error", "-y", "-f", "lavfi", "-i", `gradients=size=270x480:rate=20:duration=5:speed=0.05:seed=${n + 1}:nb_colors=3:c0=${color(0)}:c1=${color(1)}:c2=${color(2)}`, "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", to]);
  files.set(key, readFileSync(to));
  rmSync(to);
  return files.get(key);
}

const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://docs.google.com/")) {
    return new Response(process.env.RESUME_FILE ? readFileSync(process.env.RESUME_FILE) : samplePdf);
  }
  const google = await fakeGoogle(url, opts);
  if (google) return google;
  const lastfm = fakeLastfm(url);
  if (lastfm) return lastfm;
  if (new URL(url).hostname.endsWith(".r2.cloudflarestorage.com")) {
    const key = new URL(url).pathname;
    if (opts?.method === "PUT") files.set(key, Buffer.from(opts.body));
    if (opts?.method === "DELETE") files.delete(key);
    return new Response(opts?.method ? "" : await savedFile(key));
  }
  if (!String(url).startsWith("https://fake-redis.local")) {
    if (/github|godbolt|cdninstagram/.test(String(url))) throw new TypeError("no outside calls locally");
    return realFetch(url, opts);
  }
  const [cmd, ...a] = JSON.parse(opts.body);
  let result = null;
  if (cmd === "GET") result = store.get(a[0]) ?? null;
  else if (cmd === "SET") { store.set(a[0], a[1]); result = "OK"; }
  else if (cmd === "DEL") { a.forEach((k) => { store.delete(k); hashes.delete(k); }); result = 1; }
  else if (cmd === "INCR") { store.set(a[0], String(Number(store.get(a[0]) || 0) + 1)); result = Number(store.get(a[0])); }
  else if (cmd === "DECR") { store.set(a[0], String(Number(store.get(a[0]) || 0) - 1)); result = Number(store.get(a[0])); }
  else if (cmd === "EXPIRE") result = 1;
  else if (cmd === "HGET") result = hashes.get(a[0])?.get(a[1]) ?? null;
  else if (cmd === "HSET") { const h = hashes.get(a[0]) || new Map(); for (let i = 1; i < a.length; i += 2) h.set(a[i], a[i + 1]); hashes.set(a[0], h); result = 1; }
  else if (cmd === "HGETALL") result = [...(hashes.get(a[0]) || new Map())].flat();
  else if (cmd === "HDEL") { a.slice(1).forEach((f) => hashes.get(a[0])?.delete(f)); result = 1; }
  else throw new Error(`unhandled ${cmd}`);
  return { ok: true, json: async () => ({ result }) };
};

const { makeSession, totpAt } = await import(api("_lib/auth"));
// One post has its pictures already, so home has a recipe to show
await (await import(api("_lib/pictures"))).makePictures("recipes", "Fake0000010");
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "mpa", logLevel: "warn" });

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  // /sign-in sets the cookie without an authenticator code
  if (url.pathname === "/sign-in") {
    res.writeHead(302, { "Set-Cookie": `lc_session=${makeSession()}; Path=/; HttpOnly; SameSite=Strict`, Location: "/" });
    return res.end();
  }
  // desktop_checks.py sends the browser here for anything it wants from the bucket
  if (url.pathname.startsWith("/made-up-bucket/")) {
    res.writeHead(200, { "Content-Type": url.pathname.endsWith(".jpg") ? "image/jpeg" : "video/mp4" });
    return res.end(await savedFile(url.pathname.slice("/made-up-bucket".length)));
  }
  // What vercel.json sends to a function
  const post = /^\/dashboards\/([a-z0-9-]+)\/([\w-]+)$/.exec(url.pathname);
  if (post) url.search = new URLSearchParams({ d: post[1], page: post[2] });
  const path = url.pathname === "/resume.pdf" ? "/api/resume" : post ? "/api/dashboards" : url.pathname;
  const m = /^\/api\/([a-z-]+)$/.exec(path);
  if (!m) {
    if (/^\/tracker\/drill\/?$/.test(url.pathname)) req.url = `/tracker/drill/index.html${url.search}`;
    else if (/^\/tracker(\/(drills|patterns|schedule|items|settings))?\/?$/.test(url.pathname)) req.url = `/tracker/index.html${url.search}`;
    return vite.middlewares(req, res);
  }
  let body = "";
  for await (const c of req) body += c;
  req.body = body ? JSON.parse(body) : undefined;
  req.query = Object.fromEntries(url.searchParams);
  res.status = (c) => { res.statusCode = c; return res; };
  res.send = (d) => res.end(d);
  res.json = (d) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(d)); };
  try {
    const { default: handler } = await import(api(m[1]));
    await handler(req, res);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: String(e.message) });
  }
}).listen(port, () => {
  console.log(`Signed out:  http://localhost:${port}\nSigned in:   http://localhost:${port}/sign-in`);
  console.log(`A sign-in code that works right now: ${totpAt(process.env.TOTP_SECRET, Math.floor(Date.now() / 30000))}`);
});
