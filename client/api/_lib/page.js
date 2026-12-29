// The page behind a link to one post, with the post's name in it, so the link shows a name when you send it to
// someone. It's the site's own page with a few more tags. If that can't be read, a small page that goes there.
const safe = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Only the live site: a preview deployment can't read its own pages, because they need a Vercel sign-in
const PAGE = () =>
  process.env.DASHBOARDS_PAGE ||
  (process.env.VERCEL_ENV === "production" ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || "jesal.zip"}/dashboards` : null);

async function sitePage() {
  try {
    const res = await fetch(PAGE(), { signal: AbortSignal.timeout(4000) });
    const html = await res.text();
    return res.ok && html.includes('id="root"') ? html : null;
  } catch {
    return null;
  }
}

// post: null when there's nothing to say about it, because it's private or isn't there. Those answer the same way
export async function postPage(dashboard, slug, id, post) {
  const tags = post
    ? `<title>${safe(post.title)} · jesal.zip</title>
    <meta property="og:title" content="${safe(post.title)}" />
    <meta property="og:description" content="${safe(`A ${dashboard.item[0]}${post.account ? ` by @${post.account}` : ""}, on jesal.zip`)}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="jesal.zip" />
    <meta name="twitter:card" content="summary" />`
    : "<title>dashboards · jesal.zip</title>";
  const html = await sitePage();
  // Its own words for a preview make way for the post's
  if (html) return html.replace(/\s*<meta (?:property="og:|name="twitter:)[^>]*>/g, "").replace(/<title>.*?<\/title>/s, () => tags);
  const to = `/dashboards/${encodeURIComponent(slug)}#${encodeURIComponent(id)}`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="robots" content="noindex" />
    ${tags}
    <meta http-equiv="refresh" content="0;url=${safe(to)}" /></head><body style="background:#ffef9b"><a href="${safe(to)}">Open it on jesal.zip</a></body></html>`;
}
