import { useRef, useState } from "react";
import { signOut } from "../desktop/session";
import Button from "../ui/Button";
import Message from "../ui/Message";
import { BigTitle, Heading } from "../ui/Title";
import { Field, Input } from "../ui/fields";
import { addDays, niceDate, relative } from "./srs";

const Part = ({ title, children }) => (
  <section className="grid content-start justify-items-start gap-3 border-t border-gray-200 pt-5">
    <Heading>{title}</Heading>
    {children}
  </section>
);
const Words = ({ children }) => <p className="max-w-prose font-sans leading-relaxed text-gray-700">{children}</p>;

const Break = ({ t }) => {
  const [start, setStart] = useState("");
  const first = start || addDays(t.today, 2);
  if (t.onBreak) {
    return (
      <>
        <Message>On break since {niceDate(t.brk.start)}. Reviews are paused.</Message>
        <Words>When you&apos;re back, every review that came due during the break moves later by the number of days you were away.</Words>
        <Button onClick={t.endBreak}>I&apos;m back</Button>
      </>
    );
  }
  if (t.brk) {
    return (
      <>
        <Message>Break starts {niceDate(t.brk.start)} ({relative(t.brk.start, t.today)}).</Message>
        <Button look="second" onClick={t.cancelBreak}>Cancel break</Button>
      </>
    );
  }
  return (
    <>
      <Words>
        Reviews pause from the day you pick. Press &quot;I&apos;m back&quot; when you return and due dates move later by the length of the break.
      </Words>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="First day off">
          <Input type="date" value={first} min={t.today} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Button onClick={() => t.scheduleBreak(first)} className="py-2">Schedule break</Button>
      </div>
    </>
  );
};

const SettingsPane = ({ t }) => {
  const file = useRef(null);
  const { due, week, fresh, mastered } = t.numbers;
  return (
    <div className="h-full w-full overflow-y-auto p-4 @sm/window:p-6">
      <BigTitle className="text-3xl @sm/window:text-4xl">Settings</BigTitle>
      <div className="mt-6 grid gap-x-9 gap-y-7 @lg/window:grid-cols-2">
        <Part title="Going on a break?"><Break t={t} /></Part>
        <Part title="Backup">
          <Words>
            Your problems and drills are saved in your database and sync to any device you sign in on. You can also download a
            copy. Restoring a backup merges it in: for a problem in both, the more recent copy wins.
          </Words>
          <div className="flex flex-wrap gap-2">
            <Button onClick={t.download}>Download backup</Button>
            <Button look="second" onClick={() => file.current?.click()}>Restore from backup</Button>
            <input ref={file} type="file" accept="application/json,.json" onChange={t.restore} aria-label="Backup file" className="hidden" />
          </div>
        </Part>
        <Part title="How it works">
          <Words>
            LeetCode problems and coding drills, on one schedule. Anything you fail comes back tomorrow, then at 3, 7, 14, 30 and
            60 days as you solve it cleanly. Clean at every step and it&apos;s mastered.
          </Words>
          <dl className="grid w-full max-w-prose grid-cols-2 gap-2 @sm/window:grid-cols-4">
            {[[due, "due today"], [week, "next 7 days"], [fresh, "new this week"], [mastered, "mastered"]].map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse justify-end rounded bg-gray-100 px-3 py-2">
                <dt className="text-small text-gray-600">{label}</dt>
                <dd className="text-2xl font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {t.catalog && (
            <Words>The problem list covers {t.catalog.count.toLocaleString()} NeetCode problems. For a newer one, paste its neetcode.io link.</Words>
          )}
        </Part>
        <Part title="This device">
          <Words>You stay signed in for 60 days.</Words>
          <Button look="second" onClick={signOut}>Sign out on this device</Button>
        </Part>
      </div>
    </div>
  );
};

export default SettingsPane;
