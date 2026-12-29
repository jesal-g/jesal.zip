import { execFile } from "node:child_process";
import { statSync } from "node:fs";
import ffmpeg from "ffmpeg-static";
export default function handler(req, res) {
  const t = Date.now();
  execFile(ffmpeg, ["-y","-f","lavfi","-i","testsrc=size=720x1280:rate=30:duration=20","-c:v","libx264","-preset","ultrafast","/tmp/in.mp4"], (e1) => {
    const t1 = Date.now();
    execFile(ffmpeg, ["-y","-ss","0.5","-t","4","-i","/tmp/in.mp4","-an","-vf","scale=360:-2,fps=20","-c:v","libx264","-preset","veryfast","-crf","30","-movflags","+faststart","-pix_fmt","yuv420p","/tmp/clip.mp4","-ss","0.5","-frames:v","1","-vf","scale=360:-2","-q:v","5","-update","1","/tmp/still.jpg"], (e2, so, se) => {
      let sizes; try { sizes = [statSync("/tmp/clip.mp4").size, statSync("/tmp/still.jpg").size]; } catch (e) { sizes = String(e); }
      res.status(200).json({ ffmpeg, e1: e1 && String(e1).slice(0, 300), e2: e2 && String(e2).slice(0, 300), first: t1 - t, second: Date.now() - t1, sizes, cpus: (await0()) });
    });
  });
}
const await0 = () => process.report?.getReport?.().header.cpus?.length;
