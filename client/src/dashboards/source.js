// Where a post came from. It belongs to the post, not the dashboard, so one dashboard can mix them.
// It's read from the post's link, so nothing extra is saved.
//   name     what "Open on …" says
//   creator  the address of whoever made it
const SOURCES = [
  { name: "YouTube", link: /^https:\/\/(?:(?:www|m)\.)?(?:youtube\.com|youtu\.be)\//, creator: (account) => `https://www.youtube.com/@${account}` },
  { name: "Instagram", link: /^https:\/\/(?:www\.)?instagram\.com\//, creator: (account) => `https://www.instagram.com/${account}/` },
];
const INSTAGRAM = SOURCES[1]; // the few posts with no link all came from an Instagram folder

export const sourceOf = (post) => SOURCES.find((s) => s.link.test(post.link || "")) || INSTAGRAM;
