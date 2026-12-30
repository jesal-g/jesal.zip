import { onLeetHost } from "../tracker/host";

// Every window on the desktop. The first three are files on the home screen; the rest are apps with
// an address of their own.
export const HOME_WINDOWS = ["readme", "photo", "resume"];
export const APP_WINDOWS = ["tracker", "drill", "dashboards", "music"];
// Only for you: they show nothing until you're signed in
export const PRIVATE = ["tracker", "drill"];
// What the menu bar calls the app you're in. A drill is part of the tracker.
export const NAMES = { tracker: "Tracker", drill: "Tracker", dashboards: "Dashboards", music: "Music" };

// Which app an address belongs to: "home", one of APP_WINDOWS, or null when it isn't a page of this site
export function appFor(pathname) {
  if (pathname === "/") return onLeetHost() ? "tracker" : "home";
  if (/^\/tracker\/drill\/?$/.test(pathname)) return "drill";
  if (/^\/tracker(?:\/(?:drills|patterns|schedule|items|settings))?\/?$/.test(pathname)) return "tracker"; // src/tracker/sections.js
  if (/^\/dashboards(?:\/[a-z0-9-]+(?:\/[\w-]+)?)?\/?$/.test(pathname)) return "dashboards";
  if (/^\/music(?:\/(?:artists|albums|songs))?\/?$/.test(pathname)) return "music"; // src/music/places.js
  return null;
}
