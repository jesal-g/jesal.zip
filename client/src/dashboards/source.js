// Where a post came from. It belongs to the post, not the dashboard, so one dashboard can mix them.
// It's read from the post's link, so nothing extra is saved.
//   name     what "Open on …" says
//   creator  the address of whoever made it
//   embed    the address of their own player
const SOURCES = {
  youtube: {
    name: "YouTube",
    link: /^https:\/\/www\.youtube\.com\//,
    creator: (post) => `https://www.youtube.com/@${encodeURIComponent(post.account)}`,
    embed: (post) => `https://www.youtube-nocookie.com/embed/${post.id.slice(3)}`,
  },
  instagram: {
    name: "Instagram",
    link: /^https:\/\/(?:www\.)?instagram\.com\//,
    creator: (post) => `https://www.instagram.com/${post.account}/`,
    embed: (post) => `${post.link}embed/`,
  },
};

// The few posts with no link all came from an Instagram folder
export const sourceOf = (post) => (SOURCES.youtube.link.test(post.link || "") ? SOURCES.youtube : SOURCES.instagram);

// A pasted link -> { id, link } the way it's saved, or null if it isn't a video on YouTube or a post on Instagram.
// The two make ids that look alike, so YouTube's start with "yt-". A Short keeps its own address, because it's upright.
export function readLink(pasted) {
  let url;
  try {
    url = new URL(/^https?:/i.test(String(pasted).trim()) ? String(pasted).trim() : `https://${String(pasted).trim()}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(?:www|m|music)\./, "");
  if (host === "youtube.com" || host === "youtu.be") {
    const [, kind, rest] = url.pathname.match(/^\/(shorts|embed|live|v)\/([^/]+)/) || [];
    const video = host === "youtu.be" ? url.pathname.slice(1).split("/")[0] : rest || url.searchParams.get("v");
    if (!/^[\w-]{11}$/.test(video || "")) return null;
    return { id: `yt-${video}`, link: kind === "shorts" ? `https://www.youtube.com/shorts/${video}` : `https://www.youtube.com/watch?v=${video}` };
  }
  if (host === "instagram.com") {
    const [, post] = url.pathname.match(/^\/(?:[\w.]+\/)?(?:reels?|p|tv)\/([\w-]+)/) || [];
    return post ? { id: post, link: `https://www.instagram.com/reel/${post}/` } : null;
  }
  return null;
}
export const isYouTube = (post) => sourceOf(post) === SOURCES.youtube;
export const isWide = (post) => isYouTube(post) && !post.link.includes("/shorts/");

// YouTube's own picture for a video. An upright one for Shorts, which some older ones don't have
export function youtubeStill(post, tries = 0) {
  const names = isWide(post) ? ["hq720", "mqdefault"] : ["oardefault", "hqdefault"];
  return names[tries] ? `https://i.ytimg.com/vi/${post.id.slice(3)}/${names[tries]}.jpg` : null;
}
