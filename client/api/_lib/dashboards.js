// Storage for the dashboards. Redis keys:
//   ig:dashboards        hash  slug -> template JSON (dashboards added after the built-in ones)
//   ig:items:<slug>      hash  post id -> saved post JSON
import { createHash, timingSafeEqual } from "node:crypto";
import { deleteFile, r2Configured } from "./r2.js";
import { redis } from "./redis.js";
import { BUILT_IN, cleanTags, cleanTemplate, guessKind } from "../../src/dashboards/templates.js";
import { guessTitle } from "../../src/dashboards/parse.js";
import { cleanRecipe } from "../../src/dashboards/recipe.js";
import { readLink } from "../../src/dashboards/source.js";

const DASHBOARDS = "ig:dashboards";
const itemsKey = (slug) => `ig:items:${slug}`;
export const MAX_ITEMS = 200; // per request

function hash(flat) {
  const out = {};
  for (let i = 0; i < (flat || []).length; i += 2) out[flat[i]] = JSON.parse(flat[i + 1]);
  return out;
}

export async function getDashboards() {
  const added = hash(await redis("HGETALL", DASHBOARDS));
  return { ...BUILT_IN, ...added };
}

export async function saveDashboard(input) {
  const template = cleanTemplate(input);
  if (template) await redis("HSET", DASHBOARDS, template.slug, JSON.stringify(template));
  return template;
}

export const getItems = async (slug) => hash(await redis("HGETALL", itemsKey(slug)));
export const saveItem = (slug, item) => redis("HSET", itemsKey(slug), item.id, JSON.stringify(item));

const text = (v, max) => (typeof v === "string" ? v.replace(/\r/g, "").trim().slice(0, max) : "");

// One post from Muse or an import file -> what gets stored, or null if there's nothing usable
export function cleanItem(raw, template) {
  if (!raw || typeof raw !== "object") return null;
  const caption = text(raw.caption, 6000);
  const account = (text(raw.account, 60).match(/@?([\w.]+)/) || [])[1] || "";
  const from = raw.link ? readLink(raw.link) : null;
  if (!from && !caption) return null;
  const id = from?.id || `x${createHash("sha1").update(`${account}\n${caption}`).digest("hex").slice(0, 16)}`;
  const title = text(raw.title, 120) || guessTitle(caption, account && `@${account}`);
  const known = template.kinds.some((k) => k.id === raw.kind);
  return {
    id,
    link: from?.link || null,
    account,
    caption,
    title,
    kind: known ? raw.kind : guessKind(template, title, caption),
    ...(known || text(raw.title, 120) ? {} : { guessed: true }), // naming.js does better
    // Only stored when given. Without it, the template's rules tag the post each time it's shown
    ...(Array.isArray(raw.tags) ? { tags: cleanTags(raw.tags) } : {}),
  };
}

// The name of a post added by link while Instagram won't say more about it (links.js)
export const WAITING = "New from Instagram";

// Adds posts that aren't stored yet. Ones that are keep their title, category and place.
// Posts are given newest first, the way Instagram lists a folder.
export async function addItems(slug, template, list, now = Date.now()) {
  const have = await getItems(slug);
  // Everything new sorts above everything here, even when batches arrive milliseconds apart
  const top = Math.max(now, ...Object.values(have).map((it) => it.at + list.length));
  const fresh = new Map();
  let skipped = 0;
  for (const raw of list) {
    const item = cleanItem(raw, template);
    const here = item && Object.hasOwn(have, item.id) ? have[item.id] : null;
    if (here?.waiting && item.caption) {
      // Added by link before its caption was known. Fill in the rest, and keep what you changed by hand
      const named = here.title !== WAITING;
      const filled = { ...item, ...here, caption: item.caption, account: item.account, title: named ? here.title : item.title };
      if (here.kind === template.kinds[0].id) filled.kind = item.kind;
      delete filled.waiting;
      if (named) delete filled.guessed;
      fresh.set(item.id, filled);
      continue;
    }
    if (!item || have[item.id] || fresh.has(item.id)) skipped++;
    else fresh.set(item.id, { ...item, at: top - fresh.size });
  }
  const pairs = [...fresh.values()].map((item) => [item.id, JSON.stringify(item)]);
  for (let i = 0; i < pairs.length; i += 50) await redis("HSET", itemsKey(slug), ...pairs.slice(i, i + 50).flat());
  return { added: fresh.size, skipped };
}

export async function editItem(slug, template, id, change) {
  const item = (await getItems(slug))[id];
  if (!item) return null;
  const title = text(change?.title, 120);
  if (title) item.title = title;
  if (title || change?.kind) delete item.guessed; // yours now
  if (template.kinds.some((k) => k.id === change?.kind)) item.kind = change.kind;
  if (Array.isArray(change?.tags)) item.tags = cleanTags(change.tags);
  if (change && "recipe" in change) {
    const recipe = cleanRecipe(change.recipe);
    delete item.ai; // yours now
    if (recipe) item.recipe = recipe;
    else delete item.recipe; // back to what the caption says
  }
  await redis("HSET", itemsKey(slug), id, JSON.stringify(item));
  return item;
}

export const videoKey = (slug, id) => `${slug}/${id}.mp4`;
export const stillKey = (slug, id) => `${slug}/${id}.jpg`; // pictures.js
export const clipKey = (slug, id) => `${slug}/${id}.clip.mp4`;

// Notes that a copy of the video is in storage. Reads the post again first, so an edit made while
// the video was copying isn't lost.
export async function markVideo(slug, id, video) {
  const item = (await getItems(slug))[id];
  if (item) await redis("HSET", itemsKey(slug), id, JSON.stringify({ ...item, video: { ...item.video, ...video } }));
}

export async function removeItem(slug, id) {
  const item = (await getItems(slug))[id];
  if (item?.video && r2Configured()) await Promise.all([videoKey, stillKey, clipKey].map((key) => deleteFile(key(slug, id))));
  await redis("HDEL", itemsKey(slug), id);
}

// The secret a scheduled job uses instead of signing in
const digest = (s) => createHash("sha256").update(s).digest();
export function validSyncKey(req) {
  const key = process.env.SYNC_KEY;
  if (!key || key.length < 24) return false;
  const given = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return timingSafeEqual(digest(given), digest(key));
}
