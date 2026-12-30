// The sections of Music, on the left. Each has its own address
//   list  what the server calls it (api/_lib/music.js). The ones with `tops` are counted over a period
export const SECTIONS = [
  { id: "recent", label: "Recently played", href: "/music" },
  { id: "artists", label: "Artists", href: "/music/artists", tops: true },
  { id: "albums", label: "Albums", href: "/music/albums", tops: true },
  { id: "songs", label: "Songs", href: "/music/songs", tops: true },
];
export const sectionOf = (pathname) => SECTIONS.find((s) => s.href === pathname.replace(/\/$/, "")) || SECTIONS[0];
export const PERIODS = [["week", "7 days"], ["month", "30 days"], ["year", "1 year"], ["all", "All time"]];
