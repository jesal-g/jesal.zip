import { ITEMS, openFile } from "../desktop/items";
import { SECTIONS as MUSIC } from "../music/places";
import { SECTIONS, LOG, addressOf } from "../tracker/places";

// The pages of the site. An entry is {key, title, detail, words, icon or color} with an `href`, or `run` for the files on home.
const WORDS = { readme: "about me contact github linkedin youtube home", photo: "picture photo of me", resume: "cv work experience" };
const icon = (id) => ITEMS.find((item) => item.id === id).icon;

const FILES = ITEMS.filter((item) => WORDS[item.id]).map((item) => ({ key: item.id, title: item.name, detail: "Home", words: WORDS[item.id], icon: item.icon, run: () => openFile(item.id) }));
const tracker = (title, href, words) => ({ key: href, title, detail: "Tracker", words: `tracker leetcode ${words || ""}`, icon: icon("tracker"), href });
const TRACKER = [
  ...SECTIONS.map(({ id, label }) => tracker(label, addressOf(id), id === "today" ? "reviews due" : "")),
  tracker("Log an attempt", `${addressOf("today")}#${LOG}`, "add"),
  tracker("Settings", addressOf("settings"), "break"),
];

// dashboards: the ones you may see, once they're known
export const pages = (signedIn, dashboards) => [
  ...FILES,
  ...(signedIn ? TRACKER : []),
  ...MUSIC.map((s) => ({ key: s.href, title: s.label, detail: "Music", words: "music listening last.fm spotify", icon: icon("music"), href: s.href })),
  { key: "/dashboards", title: "Dashboards", detail: "Folder", words: "saved posts", icon: icon("dashboards"), href: "/dashboards" },
  ...dashboards.map((d) => ({ key: `/dashboards/${d.slug}`, title: d.title, detail: "Dashboards", words: "dashboard saved posts", icon: icon("dashboards"), href: `/dashboards/${d.slug}` })),
];
