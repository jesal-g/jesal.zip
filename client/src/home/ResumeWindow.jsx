import { lazy, Suspense } from "react";
import Window from "../desktop/Window";
import Button from "../ui/Button";
import Link from "../ui/Link";

// The PDF viewer is big, so it loads after the window is on screen
const PdfPages = lazy(() => import("./PdfPages"));
const PDF = "/resume.pdf"; // made from the Google Doc each time (api/resume.js)

const ResumeWindow = () => (
  <Window id="resume" title="resume.pdf" tab="jesal.zip">
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 bg-gray-100 px-4 py-1.5 text-sm">
        <Link href={PDF} target="_blank">jesal.zip/resume.pdf</Link>
        <Button href={PDF} download="Jesal_Gandhi_Resume.pdf">Download</Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Suspense fallback={<p role="status" className="p-5 text-sm">Loading…</p>}>
          <PdfPages src={PDF} label="Jesal Gandhi's resume" />
        </Suspense>
      </div>
    </div>
  </Window>
);

export default ResumeWindow;
