// Calls to /api/dashboards. Sign-in is shared with the tracker (same cookie, same authenticator code).
import { call } from "../tracker/api";

const at = (slug, id) => `/api/dashboards?d=${encodeURIComponent(slug)}${id ? `&id=${encodeURIComponent(id)}` : ""}`;

export const getDashboards = () => call("/api/dashboards").then((r) => r.dashboards);
// For home (api/_lib/home.js). turn: which recipe. seen: when you last opened each dashboard, or null for a visitor
export const getHome = (turn, seen) => call(`/api/dashboards?home=${turn}${seen ? `&mine=${Object.entries(seen).map((one) => one.join(":")).join()}` : ""}`);
export const getDashboard = (slug, options) => call(at(slug), options);
export const editItem = (slug, id, change) => call(at(slug, id), { method: "PATCH", body: change }).then((r) => r.item);
export const addLink = (slug, link) => call(at(slug), { method: "POST", body: { link } }); // { item, already?, needsAi }
export const writeRecipe = (slug, id) => call(at(slug), { method: "POST", body: { write: id } }).then((r) => r.item);
export const nameItem = (slug, id) => call(at(slug), { method: "POST", body: { name: id } }).then((r) => r.item);
export const removeItem = (slug, id) => call(at(slug, id), { method: "DELETE" });

export const getVideo = (slug, id) => call(`/api/dashboard-video?d=${encodeURIComponent(slug)}&id=${encodeURIComponent(id)}`).then((r) => r.url);

// For browsing by picture: { id: { still, clip } }, and having them made the first time
const video = (slug, rest) => `/api/dashboard-video?d=${encodeURIComponent(slug)}&${rest}`;
export const getPictures = (slug, ids) => call(video(slug, `pictures=${ids.map(encodeURIComponent).join(",")}`)).then((r) => r.pictures);
export const makePictures = (slug, id) => call(video(slug, `id=${encodeURIComponent(id)}`), { method: "POST", body: { pictures: true } }).then((r) => r.video);

// Imports go up in batches, last ones first, so the newest saves end up on top
export async function addItems(slug, items, onProgress) {
  let added = 0;
  const batches = [];
  for (let i = 0; i < items.length; i += 100) batches.push(items.slice(i, i + 100));
  for (const [n, batch] of batches.reverse().entries()) {
    added += (await call(at(slug), { method: "POST", body: { items: batch } })).added;
    onProgress?.(Math.round(((n + 1) / batches.length) * 100));
  }
  return added;
}
