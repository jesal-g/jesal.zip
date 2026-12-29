// The picture and the few seconds of video a post shows when you browse by picture. Both are made once from your
// saved copy and kept next to it in the private bucket, so a screen full of them loads quickly on a phone.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import ffmpeg from "ffmpeg-static";
import { stillKey, clipKey, videoKey } from "./dashboards.js";
import { getFile, putFile, signedUrl } from "./r2.js";

const run = promisify(execFile);
const SECONDS = 4;
const SMALL = "scale=360:-2"; // wide enough for a sharp tile
const KEEP = "private, max-age=31536000, immutable"; // they never change, so the browser can hold on to them

export async function makePictures(slug, id, video) {
  const bytes = video || (await getFile(videoKey(slug, id)));
  const dir = await mkdtemp(join(tmpdir(), "pictures-"));
  const [from, clip, still] = ["in.mp4", "clip.mp4", "still.jpg"].map((name) => join(dir, name));
  try {
    await writeFile(from, bytes);
    // Half a second in, past a black first frame. A video shorter than that starts at the beginning
    const make = (start) =>
      run(ffmpeg, [
        "-v", "error", "-y", "-protocol_whitelist", "file", "-ss", start, "-t", String(SECONDS), "-i", from,
        "-map", "0:v:0", "-an", "-vf", `${SMALL},fps=20`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart", clip,
        "-map", "0:v:0", "-frames:v", "1", "-vf", SMALL, "-q:v", "5", "-update", "1", still,
      ], { timeout: 40_000 }).then(() => Promise.all([readFile(clip), readFile(still)]));
    const [clipBytes, stillBytes] = await make("0.5").catch(() => make("0"));
    if (!clipBytes.length || !stillBytes.length) throw new Error("No picture in this video");
    await Promise.all([putFile(clipKey(slug, id), clipBytes, "video/mp4", KEEP), putFile(stillKey(slug, id), stillBytes, "image/jpeg", KEEP)]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// A few moments spread over a video, for AI to see what's being made
const MOMENTS = 6;
export async function takeFrames(video) {
  const dir = await mkdtemp(join(tmpdir(), "frames-"));
  try {
    const from = join(dir, "in.mp4");
    await writeFile(from, video);
    // Asked about a file and nothing to make, ffmpeg prints its length and stops with an error
    const about = await run(ffmpeg, ["-hide_banner", "-protocol_whitelist", "file", "-i", from], { timeout: 10_000 }).catch((e) => e);
    const [, h, m, s] = String(about.stderr).match(/Duration: (\d+):(\d+):([\d.]+)/) || [];
    if (!s) throw new Error("Not a video");
    const length = Number(h) * 3600 + Number(m) * 60 + Number(s);
    const shots = await Promise.all(Array.from({ length: MOMENTS }, async (_, i) => {
      const to = join(dir, `${i}.jpg`);
      await run(ffmpeg, ["-v", "error", "-y", "-protocol_whitelist", "file", "-ss", String((length * (i + 0.5)) / MOMENTS), "-i", from, "-frames:v", "1", "-vf", SMALL, "-q:v", "5", "-update", "1", to], { timeout: 15_000 });
      return readFile(to);
    }).map((shot) => shot.catch(() => null)));
    return shots.filter((bytes) => bytes?.length);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// Links to them that stay the same for half a day, so the browser doesn't load the same picture twice
const HALF_DAY = 12 * 3600;
export function pictureLinks(slug, ids, { clips }, now = Date.now()) {
  const since = new Date(Math.floor(now / (HALF_DAY * 1000)) * HALF_DAY * 1000);
  const link = (key) => signedUrl("GET", key, 2 * HALF_DAY, since);
  return Object.fromEntries(ids.map((id) => [id, { still: link(stillKey(slug, id)), ...(clips ? { clip: link(clipKey(slug, id)) } : {}) }]));
}
