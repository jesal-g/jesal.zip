import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ffmpeg from "ffmpeg-static";
import { asked, fakeGoogle } from "./fake-google.mjs";
import { asked as askedMusic, fakeListenbrainz, trouble } from "./fake-listenbrainz.mjs";
// End-to-end check of the /api handlers against an in-memory fake of Upstash's REST API.
// Usage: npm run test:api
const API = new URL("../api", import.meta.url).href;
process.env.KV_REST_API_URL = "https://fake-redis"; process.env.KV_REST_API_TOKEN = "t";
process.env.SESSION_SECRET = "test-session-secret"; process.env.TOTP_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
const store = new Map(), hashes = new Map();
// Data saved before the switch to NeetCode slugs (records keyed by LeetCode number).
const day = (date, result) => ({ date, result });
const old = (num, attempts, extra = {}) => JSON.stringify({ num, note: "", attempts, stage: 1, next: "2026-11-20", mastered: false, added: attempts[0].date, ...extra });
hashes.set("lc:problems", new Map([
  ["217", old(217, [day("2026-10-01", "ok")], { note: "hash set" })], // NeetCode: duplicate-integer
  ["703", old(703, [day("2026-10-02", "fail")])], // matched before in lc:ncmap
  ["2000", old(2000, [day("2026-10-03", "ok")])], // not on NeetCode
  ["duplicate-integer", JSON.stringify({ id: "duplicate-integer", site: "neetcode", note: "", attempts: [day("2026-10-09", "hint")], stage: 1, next: "2026-10-12", mastered: false, added: "2026-10-09" })],
]));
hashes.set("lc:ncmap", new Map([["kth-largest-integer-in-a-stream", "703"]]));
hashes.set("lc:inbox", new Map([
  ["sha1", JSON.stringify({ id: "sha1", slug: "is-palindrome", num: null, at: "2026-10-04T10:00:00Z", source: "neetcode" })],
  ["sha2", JSON.stringify({ id: "sha2", slug: "is-palindrome", num: null, at: "2026-10-05T10:00:00Z", source: "neetcode" })],
  ["manual-146", JSON.stringify({ id: "manual-146", slug: null, num: 146, at: "2026-10-06T10:00:00Z", source: "manual" })],
]));
store.set("lc:sync:since", "2026-10-05T10:00:00Z");
const githubCommits = [
  { sha: "c4", commit: { message: "Add: two-integer-sum - submission-1", author: { date: "2026-10-07T12:00:00Z" } } },
  { sha: "c3", commit: { message: "Add: two-integer-sum - submission-0", author: { date: "2026-10-07T11:00:00Z" } } },
  { sha: "c2", commit: { message: "Add: anagram-groups - submission-0", author: { date: "2026-10-06T19:25:59Z" } } },
  { sha: "c1", commit: { message: "Initialize NeetCode solutions repository", author: { date: "2026-10-01T19:11:32Z" } } },
];
let githubCalls = 0;
let runner = null; // what the fake Compiler Explorer answers
let runnerSaw = null;
let doc = "%PDF-1.7 first version"; // what Google Docs exports
let docUrl = "";
const bucket = new Map(); // the fake R2
function sampleVideo(seconds) {
  const dir = mkdtempSync(join(tmpdir(), "sample-"));
  execFileSync(ffmpeg, ["-v", "error", "-f", "lavfi", "-i", `testsrc=size=720x1280:rate=30:duration=${seconds}`, "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", join(dir, "a.mp4")]);
  const bytes = readFileSync(join(dir, "a.mp4"));
  rmSync(dir, { recursive: true });
  return bytes;
}
let cdn = { ok: true, type: "video/mp4", bytes: Buffer.from("video-bytes") };
globalThis.fetch = async (url, opts) => {
  const google = await fakeGoogle(url, opts);
  if (google) return google;
  const listens = fakeListenbrainz(url);
  if (listens) return listens;
  if (new URL(url).hostname.endsWith(".r2.cloudflarestorage.com")) {
    const key = new URL(url).pathname;
    if (opts?.method === "PUT") bucket.set(key, opts.body);
    if (opts?.method === "DELETE") bucket.delete(key);
    return { ok: true, status: 200, arrayBuffer: async () => bucket.get(key) };
  }
  if (new URL(url).hostname.endsWith(".cdninstagram.com")) {
    return { ok: cdn.ok, headers: new Headers({ "content-type": cdn.type }), arrayBuffer: async () => cdn.bytes };
  }
  if (String(url).startsWith("https://site.test/")) return new Response('<html><head><meta property="og:title" content="Dashboards" /><title>old</title></head><body><div id="root"></div></body></html>');
  if (String(url).startsWith("https://docs.google.com/")) {
    docUrl = String(url);
    if (doc === "down") throw new TypeError("fetch failed");
    return new Response(doc);
  }
  if (String(url).startsWith("https://godbolt.org/")) {
    runnerSaw = { url: String(url), body: JSON.parse(opts.body) };
    if (runner === "down") throw new TypeError("fetch failed");
    return { ok: true, json: async () => runner };
  }
  if (String(url).startsWith("https://api.github.com/")) {
    githubCalls++;
    const since = new URL(url).searchParams.get("since");
    return { ok: true, json: async () => githubCommits.filter((c) => !since || c.commit.author.date >= since) };
  }
  const [cmd, ...a] = JSON.parse(opts.body); let result = null;
  switch (cmd) {
    case "GET": result = store.get(a[0]) ?? null; break;
    case "SET": store.set(a[0], a[1]); result = "OK"; break;
    case "DEL": a.forEach((k) => { store.delete(k); hashes.delete(k); }); result = 1; break;
    case "INCR": store.set(a[0], String(Number(store.get(a[0]) || 0) + 1)); result = Number(store.get(a[0])); break;
    case "DECR": store.set(a[0], String(Number(store.get(a[0]) || 0) - 1)); result = Number(store.get(a[0])); break;
    case "EXPIRE": result = 1; break;
    case "HGET": result = hashes.get(a[0])?.get(a[1]) ?? null; break;
    case "HSET": { const h = hashes.get(a[0]) || new Map(); for (let i = 1; i < a.length; i += 2) h.set(a[i], a[i+1]); hashes.set(a[0], h); result = 1; break; }
    case "HGETALL": result = [...(hashes.get(a[0]) || new Map())].flat(); break;
    case "HDEL": a.slice(1).forEach((f) => hashes.get(a[0])?.delete(f)); result = 1; break;
    default: throw new Error("unhandled " + cmd);
  }
  return { ok: true, json: async () => ({ result }) };
};
const { totpAt } = await import(`${API}/_lib/auth.js`);
const login = (await import(`${API}/login.js`)).default;
const problems = (await import(`${API}/problems.js`)).default;
const session = (await import(`${API}/session.js`)).default;
const inbox = (await import(`${API}/inbox.js`)).default;
const settings = (await import(`${API}/settings.js`)).default;
const patterns = (await import(`${API}/patterns.js`)).default;
const run = (await import(`${API}/run.js`)).default;
const dashboards = (await import(`${API}/dashboards.js`)).default;
const sync = (await import(`${API}/dashboard-sync.js`)).default;
const video = (await import(`${API}/dashboard-video.js`)).default;
const resume = (await import(`${API}/resume.js`)).default;
function call(handler, { method = "GET", body, query, cookie, key, ip = "1.1.1.1" } = {}) {
  return new Promise((resolve) => {
    const res = { headers: {}, statusCode: 200, setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.statusCode = c; return this; }, json(d) { resolve({ status: this.statusCode, data: d, headers: this.headers }); }, send(d) { this.json(d); }, end() { this.json(undefined); } };
    handler({ method, body, query: query || {}, headers: { cookie, authorization: key && `Bearer ${key}`, "x-forwarded-for": ip } }, res);
  });
}
const assert = (c, m) => { if (!c) { console.error("FAIL:", m); process.exit(1); } console.log("ok -", m); };
assert(totpAt("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 1) === "287082", "TOTP matches RFC 6238 test vector");
let r = await call(session); assert(r.data.configured && !r.data.authed, "session: configured, signed out");
r = await call(problems); assert(r.status === 401, "problems needs sign-in");
r = await call(login, { method: "POST", body: { code: "000000" } }); assert(r.status === 401, "wrong code rejected");
const good = totpAt(process.env.TOTP_SECRET, Math.floor(Date.now() / 30000));
r = await call(login, { method: "POST", body: { code: good } }); assert(r.status === 200, "right code accepted");
const cookieHeader = r.headers["Set-Cookie"]; assert(/HttpOnly; Secure; SameSite=Strict; Max-Age=5184000/.test(cookieHeader), "cookie is HttpOnly/Secure/60 days");
const cookie = cookieHeader.split(";")[0];
r = await call(login, { method: "POST", body: { code: good }, ip: "2.2.2.2" }); assert(r.status === 401, "same code can't be reused");
r = await call(session, { cookie }); assert(r.data.authed, "session cookie recognized");
r = await call(session, { cookie: cookie.slice(0, -2) + "xx" }); assert(!r.data.authed, "tampered cookie rejected");
r = await call(problems, { cookie });
const P = r.data.problems;
assert(Object.keys(P).sort().join() === "duplicate-integer,kth-largest-integer-in-a-stream,reverse-prefix-of-word", "old records move to NeetCode slugs");
assert(P["duplicate-integer"].note === "hash set" && P["duplicate-integer"].site === "neetcode" && !("num" in P["duplicate-integer"]), "moved record keeps its note, no LeetCode number");
assert(P["duplicate-integer"].attempts.map((a) => a.result).join() === "ok,hint" && P["duplicate-integer"].next === "2026-10-12", "an old and a new record of one problem merge (newer schedule wins)");
assert(P["kth-largest-integer-in-a-stream"].attempts[0].result === "fail", "old matches (lc:ncmap) are used for the move");
assert(P["reverse-prefix-of-word"].site === "leetcode", "a problem NeetCode doesn't have is kept, marked as LeetCode");
assert(store.has("lc:migrate:neetcode"), "move is recorded as done");
const rec = { id: "lru-cache", site: "neetcode", note: "hash map + list", attempts: [{ date: "2026-10-05", result: "fail" }], stage: 0, next: "2026-10-06", mastered: false, added: "2026-10-05" };
r = await call(problems, { method: "PUT", body: { records: [rec] }, cookie }); assert(r.status === 200, "save a record");
r = await call(problems, { method: "PUT", body: { records: [{ ...rec, attempts: [{ date: "x", result: "fail" }] }] }, cookie }); assert(r.status === 400, "malformed record rejected");
r = await call(problems, { method: "PUT", body: { records: [{ ...rec, id: "Not A Slug" }] }, cookie }); assert(r.status === 400, "bad id rejected");
r = await call(problems, { cookie }); assert(r.data.problems["lru-cache"]?.note === "hash map + list", "read it back");
const { id: _id, site: _site, ...oldShape } = rec;
r = await call(problems, { method: "PUT", body: { records: [{ ...oldShape, num: 1 }] }, cookie });
r = await call(problems, { cookie }); assert(r.data.problems["two-integer-sum"], "an old backup record (LeetCode number) is converted on save");
r = await call(problems, { method: "PUT", body: { records: [JSON.parse(old(217, [day("2026-09-01", "fail")]))] }, cookie });
r = await call(problems, { cookie }); assert(r.data.problems["duplicate-integer"].attempts.length === 3 && r.data.problems["duplicate-integer"].next === "2026-10-12", "restoring an old backup merges into the NeetCode record instead of replacing it");
r = await call(problems, { method: "DELETE", query: { id: "lru-cache" }, cookie }); r = await call(problems, { cookie });
assert(!r.data.problems["lru-cache"], "delete works");
store.delete("lc:login:fail:day");
for (let i = 0; i < 5; i++) await call(login, { method: "POST", body: { code: "111111" }, ip: "9.9.9.9" });
r = await call(login, { method: "POST", body: { code: totpAt(process.env.TOTP_SECRET, Math.floor(Date.now() / 30000) + 1) }, ip: "9.9.9.9" });
assert(r.status === 429, "locked after 5 wrong codes, even with a valid one");
const statuses = (list) => list.reduce((n, x) => ({ ...n, [x.status]: (n[x.status] || 0) + 1 }), {});
const guess = (ip, code = "111111") => call(login, { method: "POST", body: { code }, ip });
store.delete("lc:login:fail:day");
let many = statuses(await Promise.all(Array.from({ length: 200 }, () => guess("7.7.7.7"))));
assert(many[401] === 5 && many[429] === 195, "200 guesses sent at once only get 5 tries");
store.delete("lc:login:fail:day");
many = statuses(await Promise.all(Array.from({ length: 200 }, (_, i) => guess(`6.6.6.${i}`))));
assert(many[401] === 10 && many[429] === 190, "and 10 a day from everywhere together");
r = await guess("5.5.5.5", "not a code"); assert(r.status === 401, "something that isn't six digits doesn't count");
store.delete("lc:login:fail:day");
await call(login, { method: "POST", body: { code: totpAt(process.env.TOTP_SECRET, Math.floor(Date.now() / 30000) + 1) }, ip: "4.4.4.4" });
assert(Number(store.get("lc:login:fail:day")) === 0, "a right code doesn't use up a try");
r = await call(inbox, { cookie });
let ids = r.data.inbox.map((e) => e.id).sort().join();
assert(r.status === 200 && ids === "add-lru-cache,nc-anagram-groups,nc-is-palindrome,nc-two-integer-sum", "old inbox moved, new NeetCode solves synced");
const bySlug = Object.fromEntries(r.data.inbox.map((e) => [e.slug, e]));
assert(bySlug["is-palindrome"].at === "2026-10-05T10:00:00Z" && bySlug["two-integer-sum"].at === "2026-10-07T12:00:00Z", "several submissions of one problem make one entry (newest)");
assert(r.data.inbox.every((e) => !("num" in e)), "inbox entries carry no LeetCode number");
r = await call(inbox, { cookie, query: { sync: "force" } }); assert(r.data.inbox.length === 4 && githubCalls === 2, "re-sync doesn't duplicate");
r = await call(inbox, { cookie }); assert(githubCalls === 2 && r.data.sync.checked === false, "GitHub checked at most every 2 minutes");
r = await call(inbox, { method: "PUT", body: { slug: "x", num: 1 }, cookie }); assert(r.status === 405, "no more LeetCode matching");
r = await call(inbox, { method: "POST", body: { slugs: ["duplicate-integer", "duplicate-integer", "Bad Slug"] }, cookie }); assert(r.data.added === 1, "add past problems by NeetCode slug (deduped, bad ones skipped)");
r = await call(inbox, { method: "DELETE", query: { id: "nc-two-integer-sum" }, cookie }); r = await call(inbox, { cookie }); assert(r.data.inbox.length === 4, "remove a rated entry");
r = await call(inbox); assert(r.status === 401, "inbox needs sign-in");
r = await call(settings, { cookie }); assert(r.status === 200 && r.data.break === null, "no break by default");
r = await call(settings, { method: "PUT", body: { break: { start: "2026-10-15" } }, cookie }); assert(r.data.break?.start === "2026-10-15", "schedule a break");
r = await call(settings, { cookie }); assert(r.data.break?.start === "2026-10-15", "break is remembered");
r = await call(settings, { method: "PUT", body: { break: { start: "soon" } }, cookie }); assert(r.status === 400, "bad break date rejected");
r = await call(settings, { method: "PUT", body: { break: null }, cookie }); assert(r.data.break === null, "end the break");
r = await call(settings); assert(r.status === 401, "settings need sign-in");
r = await call(patterns, { cookie }); assert(r.status === 200 && Object.keys(r.data.custom).length === 0, "no custom patterns by default");
r = await call(patterns, { method: "PUT", body: { id: "jump-game", pattern: "  My   Greedy " }, cookie }); assert(r.data.pattern === "My Greedy" && r.data.site === "neetcode", "add a problem under a pattern");
r = await call(patterns, { method: "PUT", body: { id: "jump-game", pattern: "" }, cookie }); assert(r.status === 400, "empty pattern rejected");
r = await call(patterns, { method: "PUT", body: { id: "Bad Id", pattern: "Greedy" }, cookie }); assert(r.status === 400, "bad id rejected");
r = await call(patterns, { cookie }); assert(r.data.custom["jump-game"]?.pattern === "My Greedy", "custom pattern remembered");
r = await call(patterns, { method: "DELETE", query: { id: "jump-game" }, cookie }); r = await call(patterns, { cookie }); assert(!r.data.custom["jump-game"], "undo a custom pattern");
r = await call(patterns); assert(r.status === 401, "patterns need sign-in");
// Drills: same database and login as the LeetCode problems
const drill = { id: "cpp-log-line", site: "drill", note: "", attempts: [{ date: "2026-12-28", result: "ok" }], stage: 1, next: "2026-12-31", mastered: false, added: "2026-12-28" };
r = await call(problems, { method: "PUT", body: { records: [drill] } }); assert(r.status === 401, "a drill result can't be saved without sign-in");
r = await call(problems, { method: "PUT", body: { records: [drill] }, cookie }); assert(r.status === 200, "save a drill result");
r = await call(problems, { cookie }); assert(r.data.problems["cpp-log-line"]?.site === "drill" && r.data.problems["duplicate-integer"], "drills sit next to the LeetCode problems");
r = await call(problems, { method: "PUT", body: { records: [{ ...drill, site: "elsewhere" }] }, cookie }); assert(r.status === 400, "unknown site rejected");
r = await call(patterns, { method: "PUT", body: { id: "cpp-log-line", site: "drill", pattern: "Greedy" }, cookie }); assert(r.status === 400, "drills stay out of the LeetCode patterns");
const code = { lang: "cpp", source: "int main() {}" };
r = await call(run, { method: "POST", body: code }); assert(r.status === 401 && !runnerSaw, "running code needs sign-in");
r = await call(run, { cookie }); assert(r.status === 405, "run is POST only");
r = await call(run, { method: "POST", body: { ...code, lang: "bash" }, cookie }); assert(r.status === 400 && !runnerSaw, "only C++ and Python run");
r = await call(run, { method: "POST", body: { ...code, source: "x".repeat(65 * 1024) }, cookie }); assert(r.status === 413 && !runnerSaw, "code size is limited");
runner = { code: 0, didExecute: true, timedOut: false, stdout: [{ text: "PASS  a" }, { text: "PASS  b" }], stderr: [], buildResult: { code: 0 } };
r = await call(run, { method: "POST", body: code, cookie }); assert(r.data.compiled && r.data.stdout === "PASS  a\nPASS  b" && r.data.code === 0, "run returns the program's output");
assert(/-std=c\+\+17 .*-fsanitize=address,undefined -pthread/.test(runnerSaw.body.options.userArguments) && runnerSaw.body.allowStoreCodeDebug === false, "C++17, warnings as errors, sanitizers, threads");
runner = { code: -1, didExecute: false, timedOut: false, stdout: [], stderr: [{ text: "Build failed" }], buildResult: { code: 1, stdout: [], stderr: [{ text: "\u001b[01m\u001b[Kyour_code.cpp:3:5:\u001b[m\u001b[K error: no" }] } };
r = await call(run, { method: "POST", body: code, cookie }); assert(!r.data.compiled && r.data.compileOutput === "your_code.cpp:3:5: error: no", "compile errors come back without color codes");
runner = "down";
r = await call(run, { method: "POST", body: code, cookie }); assert(r.status === 502 && /code runner/.test(r.data.error), "a runner outage gives a clear message");
// dashboards
const d = { d: "recipes" };
const reel = (id) => `https://www.instagram.com/reel/${id}/`;
const soup = { link: reel("AAA"), account: "@cook", caption: "Tomato Soup\n\nIngredients:\n2 cups tomatoes\n1 onion\n1 tbsp olive oil\n\nMethod\nCook the onion.\nAdd the tomatoes." };
r = await call(dashboards); assert(r.status === 200 && r.data.dashboards.map((t) => t.slug).join() === "recipes", "visitors see the public dashboards");
r = await call(dashboards, { method: "POST", query: d, body: { items: [soup] } }); assert(r.status === 401, "adding posts needs sign-in");
r = await call(dashboards, { cookie }); assert(r.data.dashboards[0].slug === "recipes" && r.data.dashboards[0].count === 0, "the recipes dashboard exists before anything is saved");
r = await call(dashboards, { method: "POST", query: d, cookie, body: { items: [{ ...soup, title: "Soup", kind: "soups" }, { link: "javascript:alert(1)", account: "x", caption: "no reel" }, { link: null }, soup] } });
assert(r.data.added === 2 && r.data.skipped === 2, "import adds posts once and skips empty ones");
r = await call(dashboards, { query: d, cookie });
assert(r.data.items[0].id === "AAA" && r.data.items[0].title === "Soup" && r.data.items[1].link === null, "posts come back in order, and only Instagram links are kept");
r = await call(dashboards, { query: { d: "constructor" }, cookie }); assert(r.status === 404, "unknown dashboard is a 404");
r = await call(dashboards, { method: "PATCH", query: { ...d, id: "AAA" }, cookie, body: { title: "Best Soup", kind: "nope" } }); assert(r.data.item.title === "Best Soup" && r.data.item.kind === "soups", "rename works, unknown category is ignored");
r = await call(sync, { query: d, key: "undefined" }); assert(r.status === 401, "sync is off until a key is set");
process.env.SYNC_KEY = "k".repeat(40);
r = await call(sync, { query: d, cookie }); assert(r.status === 401, "sync needs its own key");
r = await call(sync, { query: d, key: process.env.SYNC_KEY }); assert(r.data.folder === "Recipes" && r.data.known.includes("AAA") && !JSON.stringify(r.data).includes("Tomato"), "sync lists known posts without their captions");
r = await call(sync, { method: "POST", query: d, key: process.env.SYNC_KEY, body: { items: [{ ...soup, title: "Overwritten" }, { link: reel("BBB"), account: "chef", caption: "Creamy Garlic Pasta 🍝\n300g pasta" }] } });
assert(r.data.added === 1 && r.data.skipped === 1, "sync adds only new posts");
r = await call(dashboards, { query: d, cookie });
assert(r.data.items[0].id === "BBB" && r.data.items[0].title === "Creamy Garlic Pasta" && r.data.items[0].kind === "pasta", "a new save lands on top with a name and category");
assert(r.data.items.find((i) => i.id === "AAA").title === "Best Soup", "sync never changes a post you edited");
r = await call(dashboards, { method: "PATCH", query: { ...d, id: "AAA" }, cookie, body: { tags: ["quick", " Date  Night ", "date night", "", 7] } }); assert(r.data.item.tags.join("|") === "quick|Date Night" && r.data.item.title === "Best Soup", "tags save cleanly and leave the rest alone");
r = await call(dashboards, { query: d, cookie }); assert(!("tags" in r.data.items[0]), "untouched posts store no tags, so the template's rules keep tagging them");
const { sourceOf } = await import(new URL("../src/dashboards/source.js", import.meta.url).href);
for (const [link, name] of [[reel("AAA"), "Instagram"], ["https://www.youtube.com/watch?v=abc", "YouTube"], ["https://www.youtube.com/shorts/abc", "YouTube"], [null, "Instagram"]]) assert(sourceOf({ link }).name === name, `${link || "a post with no link"} is from ${name}`);
const { RECIPES, autoTags, cleanTemplate } = await import(new URL("../src/dashboards/templates.js", import.meta.url).href);
const tagged = (title, caption, kind = "mains", n) => autoTags(RECIPES, { title, caption, kind }, n).sort().join();
assert(tagged("Chicken Shawarma", "2 lbs chicken thighs\n1 cup beef broth", "mains", { protein: 52, cal: 480 }) === "chicken,high-protein,lighter", "tags come from the dish and its numbers, not the broth");
assert(tagged("Brownies", "3 eggs\n#chicken #highprotein", "desserts") === "", "eggs in a dessert and stray hashtags don't count");
const gym = cleanTemplate({ slug: "workouts", title: "Workouts", kinds: [{ id: "legs", label: "Legs" }], tags: [{ id: "gear", label: "Gear", match: "any", tags: [{ id: "dumbbells", label: "Dumbbells", words: "dumbbell, dumbbells" }, { id: "Bad Id", label: "x" }] }] });
assert(gym.tags[0].tags.length === 1 && autoTags(gym, { title: "Dumbbell lunges", caption: "", kind: "legs" }).join() === "dumbbells", "another dashboard brings its own tags");
// Writing a recipe yourself
const mine = { ingredients: [{ group: " Sauce ", items: [" 60 g yogurt ", "", 5] }, { group: "empty", items: [] }], steps: ["Mix.", " "], extra: "x" };
r = await call(dashboards, { method: "PATCH", query: { ...d, id: "AAA" }, cookie, body: { recipe: mine } });
assert(JSON.stringify(r.data.item.recipe) === '{"ingredients":[{"group":"Sauce","items":["60 g yogurt"]}],"steps":["Mix."]}' && r.data.item.title === "Best Soup", "your own recipe is saved clean");
r = await call(dashboards, { method: "PATCH", query: { ...d, id: "AAA" }, cookie, body: { title: "Best Soup" } }); assert(r.data.item.recipe.steps.length === 1, "renaming keeps your recipe");
r = await call(dashboards, { method: "PATCH", query: { ...d, id: "AAA" }, cookie, body: { recipe: null } }); assert(!("recipe" in r.data.item), "clearing it goes back to the caption");
const { ingredientsToText, recipeOf, textToRecipe } = await import(new URL("../src/dashboards/recipe.js", import.meta.url).href);
const typed = textToRecipe("- 450 g chicken\n2 cloves garlic\n\nSauce:\n60 g yogurt\nLemon: half", "1. Sear it.\n\n2) Rest 5 minutes.");
assert(JSON.stringify(typed) === '{"ingredients":[{"group":"","items":["450 g chicken","2 cloves garlic"]},{"group":"Sauce","items":["60 g yogurt","Lemon: half"]}],"steps":["Sear it.","Rest 5 minutes."]}', "typed lines become ingredients, sections and steps");
assert(JSON.stringify(textToRecipe(ingredientsToText(typed.ingredients), "").ingredients) === JSON.stringify(typed.ingredients), "editing again starts from the same text");
assert(recipeOf({ caption: soup.caption }).ingredients.length === 1 && recipeOf({ caption: soup.caption, recipe: typed }) === typed, "your version wins over the caption");

// What the rating buttons promise is what gets saved
const srs = await import(new URL("../src/tracker/srs.js", import.meta.url).href);
const now = "2026-12-29", at = (stage, mastered = false) => ({ id: "x", stage, mastered, attempts: [], next: now });
assert(["fail", "hint", "ok"].map((r) => srs.comesBack(null, r, now)).join() === "back tomorrow,back tomorrow,back in 3 days", "a new problem: tomorrow, tomorrow, in 3 days");
assert(["fail", "hint", "ok"].map((r) => srs.comesBack(at(3), r, now)).join() === "back tomorrow,back in 3 days,back in 30 days" && srs.comesBack(at(5), "ok", now) === "mastered" && srs.comesBack(at(6, true), "hint", now) === "back in 3 days", "later levels, and mastering it");
assert(srs.comesBack(null, "ok", now, "2026-12-28") === "back in 2 days" && srs.comesBack(null, "fail", now, "2026-12-20") === "back today", "something solved earlier counts from that day");
for (const rec of [undefined, at(0), at(2), at(5), at(6, true)]) for (const how of ["fail", "hint", "ok"]) {
  const real = srs.applyAttempt(rec, { id: "x" }, how, "", now), said = srs.comesBack(rec, how, now);
  if (said !== (real.mastered ? "mastered" : `back ${srs.relative(real.next, now)}`)) assert(false, `${how} says ${said} but saves ${real.next}`);
}
assert(true, "and the saved date always matches");

// Your own copies of the videos
const v = { ...d, id: "AAA" };
const from = "https://scontent-lga3-1.cdninstagram.com/o1/v/clip.mp4?oe=1";
r = await call(video, { query: v }); assert(r.status === 401, "videos need sign-in");
r = await call(video, { query: v, key: process.env.SYNC_KEY }); assert(r.status === 401, "the sync key can save videos but not watch them");
r = await call(video, { query: v, cookie }); assert(r.status === 503, "clear message until storage is set up");
Object.assign(process.env, { R2_ACCOUNT_ID: "acct", R2_BUCKET: "videos", R2_ACCESS_KEY_ID: "id", R2_SECRET_ACCESS_KEY: "secret" });
r = await call(video, { query: v, cookie }); assert(r.status === 404, "no copy yet");
for (const bad of ["https://evil.com/a.mp4", "http://scontent.cdninstagram.com/a", "https://cdninstagram.com.evil.com/a", "https://x@evil.com/.cdninstagram.com", "https://169.254.169.254/", "nope", undefined]) {
  r = await call(video, { method: "POST", query: v, cookie, body: { from: bad } }); if (r.status !== 400) assert(false, `refuses ${bad}`);
}
assert(bucket.size === 0, "only fetches from Instagram's own video servers");
cdn = { ...cdn, type: "text/html" }; r = await call(video, { method: "POST", query: v, cookie, body: { from } }); assert(r.status === 502 && bucket.size === 0, "an expired link isn't saved as a video");
cdn = { ...cdn, type: "video/mp4" }; r = await call(video, { method: "POST", query: v, key: process.env.SYNC_KEY, body: { from } }); assert(r.data.saved && bucket.get("/videos/recipes/AAA.mp4").toString() === "video-bytes", "a copy lands in the private bucket");
r = await call(video, { method: "POST", query: v, cookie, body: { from } }); assert(r.data.already, "a second copy is skipped");
r = await call(video, { query: v, cookie }); assert(/^https:\/\/acct\.r2\.cloudflarestorage\.com\/videos\/recipes\/AAA\.mp4\?.*X-Amz-Expires=21600.*X-Amz-Signature=[0-9a-f]{64}$/.test(r.data.url), "signed-in viewers get a link that expires");
r = await call(sync, { query: d, key: process.env.SYNC_KEY }); assert(!r.data.needVideo.includes("AAA") && r.data.needVideo.includes("BBB"), "sync says which posts still need a video");
r = await call(dashboards, { method: "PATCH", query: v, cookie, body: { title: "Best Soup" } }); assert(r.data.item.video.bytes === 11, "editing a post keeps its video");
// Browsing by picture
const pics = (ids, who = cookie) => call(video, { query: { ...d, pictures: ids }, cookie: who });
r = await pics("AAA"); assert(!Object.keys(r.data.pictures).length && !r.data.error, "a video that can't be read has no picture, and is still saved");
bucket.set("/videos/recipes/AAA.mp4", await sampleVideo(3));
r = await call(video, { method: "POST", query: v, key: process.env.SYNC_KEY, body: { pictures: true } }); assert(r.status === 401, "making pictures needs sign-in");
r = await call(video, { method: "POST", query: v, cookie, body: { pictures: true } }); assert(r.data.video?.pictures === true && r.data.video.bytes === 11, "pictures are made from your copy", r.data);
const [stillFile, clipFile] = ["jpg", "clip.mp4"].map((end) => bucket.get(`/videos/recipes/AAA.${end}`));
assert(stillFile.subarray(0, 2).toString("hex") === "ffd8" && clipFile.subarray(4, 8).toString() === "ftyp" && clipFile.length < 400_000, "a small still and a small clip");
r = await pics("AAA,BBB,nope,__proto__"); assert(Object.keys(r.data.pictures).join() === "AAA" && /AAA\.jpg\?/.test(r.data.pictures.AAA.still) && /AAA\.clip\.mp4\?/.test(r.data.pictures.AAA.clip), "links only for the ones that have them");
assert((await pics("AAA")).data.pictures.AAA.still === r.data.pictures.AAA.still, "that stay the same, so the browser keeps the picture");
r = await pics("AAA", null); assert(r.data.pictures.AAA.still && !JSON.stringify(r.data).includes("clip"), "visitors get the still, and nothing of the clip");
r = await call(video, { query: { d: "nope", pictures: "AAA" } }); assert(r.status === 401, "only on a public dashboard");
r = await call(video, { query: v }); assert(r.status === 401, "and the saved video still needs sign-in");
r = await call(dashboards, { query: d }); assert(!JSON.stringify(r.data.items).includes('"video"') && r.data.items.find((it) => it.id === "AAA").still === true, "visitors only hear that there's a still");
cdn = { ...cdn, bytes: await sampleVideo(0.3) }; r = await call(video, { method: "POST", query: { ...d, id: "BBB" }, key: process.env.SYNC_KEY, body: { from } }); assert(r.data.saved && bucket.has("/videos/recipes/BBB.jpg"), "a new video gets its pictures right away, even a very short one");
await call(dashboards, { method: "DELETE", query: { ...d, id: "BBB" }, cookie });
// Names and categories from AI
process.env.GEMINI_API_KEY = "ai-key";
const send = (id, caption) => call(sync, { method: "POST", query: d, key: process.env.SYNC_KEY, body: { items: [{ link: reel(id), account: "cook", caption }] } });
const saved = async (id) => (await call(dashboards, { query: d, cookie })).data.items.find((it) => it.id === id);
const nameIt = (id, who = cookie) => call(dashboards, { method: "POST", query: d, cookie: who, body: { name: id } });
await send("Hook1", "you need to try this one tonight"); r = await saved("Hook1");
assert(r.kind === "mains" && r.guessed === true, "a save that matches no words isn't filed under Not recipes", r);
cdn = { ...cdn, bytes: await sampleVideo(2) }; await call(video, { method: "POST", query: { ...d, id: "Hook1" }, key: process.env.SYNC_KEY, body: { from } }); r = await saved("Hook1");
assert(r.title === "Corn and Chicken Bowl" && !r.guessed && r.video.pictures, "when its video arrives, AI names it from the caption and the video", r);
assert((asked.at(-1).body.match(/inline_data/g) || []).length === 6 && asked.at(-1).url.includes("flash-lite"), "with six moments of the video, on the model with the bigger free limit");
await send("Hook2", "comment “PIE” and I’ll DM you every last detail about this made-up mushroom pie that I tested over and over this month!\nWhy is it so good?"); r = await saved("Hook2");
assert(!/comment/i.test(r.title), "asking for a comment is never the name", r.title);
r = await nameIt("Hook2", null); assert(r.status === 401, "naming needs sign-in");
r = await nameIt("Hook2"); assert(r.data.item.title === "Mushroom Pie" && r.data.item.kind === "wraps", "without a video the caption has to do");
await send("Hook3", "nameless dinner"); r = await nameIt("Hook3"); assert(r.data.item.title === "nameless dinner" && r.data.item.kind === "mains" && !r.data.item.guessed, "when AI can't tell, nothing changes");
await send("Hook4", "yum yum yum"); await call(dashboards, { method: "PATCH", query: { ...d, id: "Hook4" }, cookie, body: { title: "My stew" } }); assert(!("guessed" in (await saved("Hook4"))), "a name you give is yours");
r = await call(dashboards, { query: d }); assert(!JSON.stringify(r.data.items).includes("guessed"), "visitors don't see any of that");
for (const id of ["Hook1", "Hook2", "Hook3", "Hook4"]) await call(dashboards, { method: "DELETE", query: { ...d, id }, cookie });
delete process.env.GEMINI_API_KEY; asked.length = 0;
await call(dashboards, { method: "DELETE", query: v, cookie }); assert(bucket.size === 0, "removing a post deletes its video too");
await call(dashboards, { method: "POST", query: d, cookie, body: { items: [soup] } });
const batch = (from) => Array.from({ length: 100 }, (_, i) => ({ link: reel(`P${from + i}`), account: "a", caption: "x" }));
await call(dashboards, { method: "POST", query: d, cookie, body: { items: batch(100) } }); await call(dashboards, { method: "POST", query: d, cookie, body: { items: batch(0) } });
r = await call(dashboards, { query: d, cookie }); assert(r.data.items.slice(0, 200).every((it, i) => it.id === `P${i}`), "a long import keeps Instagram's order across batches");
r = await call(dashboards, { method: "DELETE", query: { ...d, id: "BBB" }, cookie }); r = await call(dashboards, { query: d, cookie }); assert(r.data.items.length === 202, "remove takes a post off the dashboard");

// Public and private dashboards
const long = "Secret caption words. Follow me!\n\nIngredients:\n1 lb chicken\n2 tbsp honey\n1 cup rice\n\nMethod\nCook the chicken until done.\n510 calories, 44g protein";
await call(dashboards, { method: "POST", query: d, cookie, body: { items: [{ link: reel("PUB"), account: "@cook", caption: long, title: "Bowl <b>&\"", kind: "mains" }] } });
hashes.get("ig:items:recipes").set("PUB", JSON.stringify({ ...JSON.parse(hashes.get("ig:items:recipes").get("PUB")), video: { bytes: 11 } }));
hashes.set("ig:dashboards", new Map([["hidden", JSON.stringify(cleanTemplate({ slug: "hidden", title: "Hidden", kinds: [{ id: "a", label: "A" }] }))]]));
assert(cleanTemplate({ slug: "x", title: "X", access: "Public", kinds: [{ id: "a", label: "A" }] }).access === "private" && RECIPES.access === "public", "a dashboard is private unless it says public");
r = await call(dashboards, { query: d }); const seen = r.data.items.find((it) => it.id === "PUB");
assert(r.status === 200 && r.data.canEdit === false && r.data.items.length === 203, "visitors can read a public dashboard");
assert(seen.recipe.ingredients[0].items.length === 3 && seen.protein === 44 && seen.cal === 510 && seen.tags.includes("chicken") && seen.account === "cook", "with the recipe, numbers, tags and credit");
assert(!/caption|video|Secret/.test(JSON.stringify(r.data.items)), "but no captions and no saved videos");
r = await call(video, { query: { ...d, id: "PUB" } }); assert(r.status === 401, "and no link to a saved video");
for (const method of ["POST", "PATCH", "DELETE"]) { r = await call(dashboards, { method, query: { ...d, id: "PUB" }, body: { title: "Hacked", items: [soup] } }); assert(r.status === 401, `visitors can't ${method}`); }
r = await call(dashboards); assert(r.data.dashboards.map((t) => t.slug).join() === "recipes", "a private dashboard isn't in the visitors' list");
const [hidden, missing] = [await call(dashboards, { query: { d: "hidden" } }), await call(dashboards, { query: { d: "nothing-here" } })];
assert(hidden.status === 401 && JSON.stringify(hidden.data) === JSON.stringify(missing.data) && missing.status === 401, "and answers like one that doesn't exist");
r = await call(dashboards, { cookie }); assert(r.data.dashboards.length === 2, "signed in, it's there");
const link = async (q) => String((await call(dashboards, { query: q })).data);
let html = await link({ ...d, page: "PUB" });
assert(html.includes('og:title" content="Bowl &#60;b&#62;&#38;&#34;"') && !html.includes("<b>") && html.includes("/dashboards/recipes#PUB"), "a shared link shows the recipe's name, safely");
process.env.DASHBOARDS_PAGE = "https://site.test/dashboards";
html = await link({ ...d, page: "PUB" }); assert(html.split("og:title").length === 2 && html.includes('id="root"') && html.includes("by @cook") && !html.includes("<title>old"), "on the site's own page");
const nothing = await link({ ...d, page: "constructor" });
hashes.set("ig:items:hidden", new Map([["Z", JSON.stringify({ id: "Z", title: "Private thing", caption: "", account: "", kind: "a", at: 1 })]]));
assert(!nothing.includes("og:title") && (await link({ d: "hidden", page: "Z" })) === nothing, "a private post's link says nothing about it");

// Home
r = await call(dashboards, { query: { home: "0" } });
assert(r.status === 200 && r.data.recipe.id && r.data.recipe.dashboard === "recipes" && r.data.recipe.title && r.data.fresh === undefined, "home gets one public recipe, and visitors no counts");
assert(!/caption|video|clip|Secret/.test(JSON.stringify(r.data)) && Object.keys(r.data).join() === "recipe", "and nothing a visitor can't have");
const recipeAt = async (n) => (await call(dashboards, { query: { home: String(n) } })).data.recipe.id;
const round = [];
for (let n = 0; n < 50 && !(n && (await recipeAt(n)) === round[0]); n++) round.push(await recipeAt(n));
assert(round.length > 1 && new Set(round).size === round.length, "each number is another recipe, and none repeats until they've all been");
r = await call(dashboards, { query: { home: "3", mine: "recipes:1" } });
assert(r.data.fresh === undefined, "asking for counts signed out gives none");
const newest = Math.max(...[...hashes.get("ig:items:recipes").values()].map((s) => JSON.parse(s).at));
r = await call(dashboards, { query: { home: "3", mine: `recipes:${newest - 1},hidden:0` }, cookie });
assert(r.data.fresh.recipes >= 1 && r.data.fresh.recipes < 10 && r.data.fresh.hidden === 0, "signed in, it says how many are new");
r = await call(dashboards, { query: { home: "3", mine: `recipes:${newest}` }, cookie });
assert(r.data.fresh.recipes === 0, "and none once you've seen them");
r = await call(dashboards, { query: { home: "../x" } });
assert(r.status === 400, "home wants a number");

// Adding by link
const { readLink } = await import(new URL("../src/dashboards/source.js", import.meta.url).href);
for (const [pasted, id, to] of [
  ["https://www.youtube.com/watch?v=madeupvid01&t=30s", "yt-madeupvid01", "https://www.youtube.com/watch?v=madeupvid01"],
  ["youtu.be/madeupvid01?si=abc", "yt-madeupvid01", "https://www.youtube.com/watch?v=madeupvid01"],
  [" https://m.youtube.com/shorts/madeupvid01?feature=share ", "yt-madeupvid01", "https://www.youtube.com/shorts/madeupvid01"],
  ["https://www.instagram.com/p/New_Post-1/?igsh=x", "New_Post-1", "https://www.instagram.com/reel/New_Post-1/"],
  ["instagram.com/some.cook/reel/New_Post-1", "New_Post-1", "https://www.instagram.com/reel/New_Post-1/"],
]) assert(JSON.stringify(readLink(pasted)) === JSON.stringify({ id, link: to }), `understands ${pasted.trim()}`);
for (const bad of ["", "hello", "https://youtube.com.evil.com/watch?v=madeupvid01", "https://evil.com/youtu.be/madeupvid01", "https://www.youtube.com/@cook", "https://www.youtube.com/watch?v=../../etc", "javascript:alert(1)//youtu.be/madeupvid01"]) assert(readLink(bad) === null, `refuses ${bad || "nothing"}`);
const { parseCaption: read } = await import(new URL("../src/dashboards/parse.js", import.meta.url).href);
const wordy = read("Welcome to our channel\nIngredients:\n300 g noodles\n2 tbsp oil\n1 onion\nYouTube Audio Library License\nMusic: Some Song\nInstructions:\n1. Boil the noodles.\n2. Fry the onion.\nFor the top\nServe it hot with plenty of\nsesame, the way it should be\nnoodles\nhow to make noodles\nveg noodles\nveg noodles at home");
assert(wordy.ingredients[0].items.length === 3 && JSON.stringify(wordy.steps) === JSON.stringify(["Boil the noodles.", "Fry the onion.", "For the top", "Serve it hot with plenty of", "sesame, the way it should be"]), "search words and music credits aren't part of a recipe", wordy);
const paste = (link, who = cookie) => call(dashboards, { method: "POST", query: d, cookie: who, body: { link } });
const write = (id, who = cookie) => call(dashboards, { method: "POST", query: d, cookie: who, body: { write: id } });
r = await paste("https://youtu.be/madeupvid01", null); assert(r.status === 401 && asked.length === 0, "adding a link needs sign-in");
r = await write("yt-madeupvid01", null); assert(r.status === 401 && asked.length === 0, "and so does asking AI");
r = await paste("https://evil.com/x"); assert(r.status === 400 && asked.length === 0, "another site's link is refused, and never opened");
process.env.YOUTUBE_API_KEY = "yt-key";
r = await paste("https://youtu.be/madeupvid01");
assert(r.data.item.id === "yt-madeupvid01" && r.data.item.title === "The BEST Honey Garlic Salmon" && r.data.item.account === "madeup-kitchen" && r.data.item.kind === "mains" && r.data.needsAi === false, "a YouTube link becomes a recipe from its description", r.data);
assert(!asked.some((a) => a.url.includes("yt-key") || a.url.includes("generativelanguage")), "without AI, and the key isn't in the address");
r = await call(dashboards, { query: d, cookie }); assert(r.data.items[0].id === "yt-madeupvid01", "it's on top of the list");
r = await paste("https://www.youtube.com/watch?v=madeupvid01"); assert(r.data.already === true && r.data.item.title === "The BEST Honey Garlic Salmon", "pasting it again finds the same one");
r = await paste("https://youtu.be/madeupvid03"); assert(r.status === 404, "a video that isn't there says so");
r = await paste("https://youtu.be/madeupvid02"); assert(r.data.needsAi === true, "without a recipe in the description it needs AI");
r = await write("yt-madeupvid02"); assert(r.status === 503, "which says so when it isn't set up");
process.env.GEMINI_API_KEY = "ai-key";
r = await write("yt-madeupvid02");
assert(r.data.item.ai === true && r.data.item.title === "Grandma's Tomato Pasta" && r.data.item.kind === "pasta" && r.data.item.recipe.ingredients.length === 2, "AI writes it, and it's marked", r.data);
assert(asked.at(-1).key === "ai-key" && !asked.at(-1).url.includes("ai-key") && asked.at(-1).body.includes("watch?v=madeupvid02"), "Google gets the link, not the video");
r = await write("yt-madeupvid02"); assert(r.status === 409, "it never writes over a recipe");
r = await call(dashboards, { query: d }); const byAi = r.data.items.find((it) => it.id === "yt-madeupvid02");
assert(byAi.ai === true && !/Secret description|Thanks for watching/.test(JSON.stringify(r.data.items)), "visitors see the mark, and no descriptions");
r = await call(dashboards, { method: "PATCH", query: { ...d, id: "yt-madeupvid02" }, cookie, body: { recipe: mine } }); assert(!("ai" in r.data.item), "once you edit it, it's yours");
await paste("https://youtu.be/madeupvid04"); r = await write("yt-madeupvid04"); assert(r.status === 422, "a video without a recipe says so");
await paste("https://youtu.be/madeupvid05"); const quiet = console.error; console.error = () => {}; r = await write("yt-madeupvid05"); console.error = quiet;
assert(r.status === 429 && /free limit/.test(r.data.error) && asked.filter((a) => a.body.includes("madeupvid05")).length === 2, "when the free limit is used up it tries the other model, then says so");
r = await write("PUB"); assert(r.status === 400, "AI only watches YouTube");
r = await paste("https://www.instagram.com/reel/Later1/"); assert(r.data.item.waiting === true && r.data.needsAi === false, "an Instagram link is saved without its caption");
await call(dashboards, { method: "PATCH", query: { ...d, id: "Later1" }, cookie, body: { title: "My name for it" } });
r = await call(sync, { query: d, key: process.env.SYNC_KEY }); assert(JSON.stringify(r.data.needCaption) === '["Later1"]', "the sync hears which ones need a caption");
const placed = (await call(dashboards, { query: d, cookie })).data.items.find((it) => it.id === "Later1").at;
r = await call(dashboards, { method: "POST", query: d, cookie, body: { items: [{ ...soup, link: reel("Later1") }] } });
r = (await call(dashboards, { query: d, cookie })).data.items.find((it) => it.id === "Later1");
assert(!r.waiting && r.caption.includes("tomatoes") && r.account === "cook" && r.title === "My name for it" && r.kind === "soups" && r.at === placed, "and filled in later, keeping what you changed", r);
r = await call(sync, { query: d, key: process.env.SYNC_KEY }); assert(r.data.needVideo.includes("Later1") && !r.data.needVideo.some((id) => id.startsWith("yt-")), "the sync never asks for a YouTube video");

const errors = console.error;
console.error = () => {}; // the checks below fail on purpose
r = await call(resume); assert(r.status === 503, "resume: says so when the doc isn't set up");
process.env.RESUME_DOC_ID = "a-made-up-google-doc-id";
r = await call(resume); assert(r.status === 200 && String(r.data) === "%PDF-1.7 first version" && docUrl.includes("/a-made-up-google-doc-id/export?format=pdf"), "resume comes from the Google Doc, without signing in");
assert(r.headers["Content-Type"] === "application/pdf" && /^inline/.test(r.headers["Content-Disposition"]), "resume opens in the browser");
assert(!JSON.stringify(r.headers).includes("made-up-google-doc"), "the doc's id isn't sent to visitors");
doc = "%PDF-1.7 second version";
r = await call(resume); assert(String(r.data) === "%PDF-1.7 second version", "a change in the doc shows up");
doc = "down";
r = await call(resume); assert(r.status === 200 && String(r.data) === "%PDF-1.7 second version", "the last good copy is sent when Google doesn't answer");
doc = "<html>Sign in to continue</html>";
r = await call(resume); assert(String(r.data) === "%PDF-1.7 second version", "and when the doc is no longer shared");
r = await call(resume, { method: "POST" }); assert(r.status === 405, "resume is read-only");

const music = (query) => call(resume, { query });
r = await music({ music: "now" }); assert(r.status === 503 && !askedMusic.length, "music: says so when it isn't set up");
process.env.LISTENBRAINZ_USER = "made up/listener";
r = await music({ music: "now" }); assert(r.data.items[0].now && r.data.items[0].name === "Paper Lanterns" && !r.data.items[0].at && r.data.items[0].spotify === "https://open.spotify.com/track/PaperLanterns000000000" && r.data.items[0].image === "/api/resume?music=cover&of=track/PaperLanterns000000000" && r.data.items[0].other === "https://coverartarchive.org/release/made-up-0/1000-500.jpg", "what's playing, without signing in", r);
assert(askedMusic[0].path.startsWith("/1/user/made%20up%2Flistener/") && /s-maxage=30/.test(r.headers["Cache-Control"]), "asks for his name only, and the answer is kept a little while");
r = await music({ music: "recent" }); assert(r.data.more && r.data.items.length === 41 && r.data.items[0].now, "recent songs, after what's on now");
assert(r.data.items.filter((s) => s.name === "Night Bus").every((s) => s.lead === "The Made Ups"), "a guest doesn't change whose song it is, even when ListenBrainz doesn't know the song");
const pages = [r.data.items.slice(1)];
while (r.data.more) { r = await music({ music: "recent", before: String(pages.at(-1).at(-1).at / 1000) }); pages.push(r.data.items); }
assert(pages.length === 3 && pages.flat().every((s) => s.at && !s.now) && new Set(pages.flat().map((s) => s.at)).size === 120, "older songs until there are no more, none twice", pages.map((p) => p.length));
r = await music({ music: "songs", period: "all" });
const total = r.data.items.reduce((n, s) => n + s.plays, 0), lanterns = r.data.items[0];
assert(total === 120 && lanterns.name === "Paper Lanterns" && lanterns.plays === 28 && r.data.items.find((s) => s.name === "Night Bus").lead === "The Made Ups", "the site counts the songs itself while there aren't many", r);
r = await music({ music: "artists", period: "all" }); assert(r.data.items[0].name === "The Made Ups" && r.data.items[0].image.endsWith("of=artist/TheMadeUps000000000000") && r.data.items.find((x) => x.name === "Placeholder").plays === 36, "a guest gets a play too, and artists have their own picture", r);
r = await music({ music: "albums" }); assert(r.data.items[0].artist && r.data.items[0].image && askedMusic.at(-1).min_ts, "top albums, this month unless you say so");
const monday = new Date((Number((await music({ music: "songs", period: "week" }), askedMusic.at(-1).min_ts)) + 1) * 1000);
assert(monday.getUTCDay() === 1 && monday.getUTCHours() === 0 && Date.now() - monday < 7 * 864e5, "a week starts on Monday", monday);
trouble.many = true;
r = await music({ music: "artists", period: "year" }); assert(r.data.items[0].plays === 412 && askedMusic.at(-1).range === "this_year", "with too many songs to read at once, ListenBrainz's own count", r);
r = await music({ music: "songs", period: "week" }); assert(r.status === 200 && r.data.items.length === 0, "an empty list when it hasn't counted yet");
trouble.many = false;
const picture = (of, more) => music({ music: "cover", of, ...more });
r = await picture("track/PaperLanterns000000000"); assert(r.status === 302 && r.headers.Location === "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02PaperLanterns000000000", "a song's picture is Spotify's", r);
r = await picture("track/PaperLanterns000000000", { big: "1" }); assert(r.headers.Location.includes("/ab67616d0000b273"), "and there's a larger one");
r = await picture("album/Drafts0000000000000000"); assert(r.status === 404, "no picture when Spotify has none");
for (const of of ["track/../../x", "playlist/PaperLanterns000000000", "https://example.com", undefined]) { r = await picture(of); assert(r.status === 400, "pictures of nothing else", of); }
for (const q of [{ music: "constructor" }, { music: "songs", period: "toString" }, { music: "recent", before: "yesterday" }, { music: "recent", before: "" }, { music: "" }]) { r = await music(q); assert(r.status === 400, "no other lists", q); }
trouble.on = true;
r = await music({ music: "songs" }); assert(r.status === 502 && r.headers["Cache-Control"] === "no-store", "says so when ListenBrainz doesn't answer");
trouble.on = false;
console.error = errors;
console.log("all API checks passed");
