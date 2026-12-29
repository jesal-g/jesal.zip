import Button from "../ui/Button";
import { Open, OpenHeader } from "../ui/Open";
import { Heading } from "../ui/Title";
import ComingUp from "./ComingUp";
import LogForm from "./LogForm";
import { niceDate } from "./srs";

// What Today shows when there's nothing to review, and the page for logging anything.
//   log  you asked to log something, so it says that and not how today is going
const TodayPane = ({ t, log, inputRef, onBack }) => {
  const [color, title, words] = log
    ? ["gray", "Log an attempt", "Anything you fail is worth logging. Those are what this is for."]
    : t.onBreak
      ? ["blue", "On a break", `Since ${niceDate(t.brk.start)}. Reviews are paused.`]
      : t.all.length
        ? ["green", "All done today", "No reviews due. Do a new drill, or a new problem and log it here."]
        : ["green", "Nothing here yet", "Log your first attempt, especially a failed one. Those are what this queue is for."];
  return (
    <Open aria-label={title}>
      <OpenHeader color={color} label="Today" title={title} onBack={onBack} facts={<span className="font-sans text-base">{words}</span>}>
        {!log && t.onBreak && <Button onClick={t.endBreak} className="mt-4">I&apos;m back</Button>}
      </OpenHeader>
      <div className="grid gap-x-9 gap-y-7 p-4 @sm/window:p-6 @[760px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="grid content-start gap-3">
          <Heading>{log ? "What did you do?" : "Log an attempt"}</Heading>
          <LogForm t={t} inputRef={inputRef} />
        </section>
        <ComingUp t={t} />
      </div>
    </Open>
  );
};

export default TodayPane;
