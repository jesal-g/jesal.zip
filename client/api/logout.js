// Throwaway test, never merged: can this server read a public Instagram post? Answers with facts about the page, not its text.
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
export default async function handler(req, res) {
  const id = String(req.query.id || "");
  if (!/^[\w-]{5,20}$/.test(id)) return res.status(400).json({ error: "id" });
  const out = {};
  for (const [name, path] of [["embed", `reel/${id}/embed/captioned/`], ["page", `reel/${id}/`], ["p-embed", `p/${id}/embed/captioned/`]]) {
    try {
      const r = await fetch(`https://www.instagram.com/${path}`, { headers: { "User-Agent": UA, "Accept-Language": "en-US,en" }, signal: AbortSignal.timeout(9000) });
      const t = await r.text();
      const cap = t.match(/class="Caption"[\s\S]*?<\/div>/);
      const og = t.match(/property="og:(?:title|description)" content="([^"]*)"/);
      out[name] = { status: r.status, login: /\/accounts\/login/.test(r.url), chars: t.length, captionChars: cap ? cap[0].replace(/<[^>]+>/g, "").trim().length : 0, ogChars: og ? og[1].length : 0,
        videoUrl: /video_url/.test(t), mp4: /\.mp4/.test(t), captionJson: /edge_media_to_caption|\\"caption\\"/.test(t), title: (t.match(/<title>([^<]*)/) || [])[1]?.slice(0, 40) };
    } catch (e) { out[name] = { error: String(e.message) }; }
  }
  res.status(200).json(out);
}
