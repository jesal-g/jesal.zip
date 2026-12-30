// The names on the left of the tracker, in order. Each has an address: /tracker is Today, the rest are /tracker/<id>.
// The same list is in desktop/apps.js, and in vercel.json for the live site.
export const SECTIONS = [
  { id: "today", label: "Today" },
  { id: "drills", label: "Drills" },
  { id: "patterns", label: "Patterns" },
  { id: "schedule", label: "Schedule" },
  { id: "items", label: "All items" },
];
export const addressOf = (id) => (id === "today" ? "/tracker" : `/tracker/${id}`);
export const sectionOf = (pathname) => /^\/tracker\/([a-z]+)/.exec(pathname)?.[1] || "today";
export const LOG = "log-attempt"; // the address of the page for logging anything is /tracker#log-attempt

// A whole pattern has an address too: /tracker/patterns#pattern:Sliding%20Window
const PATTERN = "pattern:";
export const patternAddress = (name) => `${addressOf("patterns")}#${encodeURIComponent(PATTERN + name)}`;
export const patternIn = (open) => (open.startsWith(PATTERN) ? open.slice(PATTERN.length) : "");
