import { useRef, useState } from "react";
import { useKept } from "../desktop/kept";
import Button from "../ui/Button";
import Link from "../ui/Link";
import { HeaderButton, Open, OpenHeader } from "../ui/Open";
import { RatingButtons } from "../ui/Rating";
import { Dot } from "../ui/Tag";
import { Heading } from "../ui/Title";
import { Field, TextArea } from "../ui/fields";
import { ratingOf } from "../ui/ratings";
import ComingUp from "./ComingUp";
import EditPanel from "./EditPanel";
import LogForm from "./LogForm";
import PatternPicker from "./PatternPicker";
import { levelName } from "./levels";
import { NC150, SEAN } from "./patterns";
import { solvedOn } from "./sections";
import { comesBack, lateness, levelText, niceDate } from "./srs";

const History = ({ attempts }) => {
  const [every, setEvery] = useState(false);
  const newest = [...attempts].reverse();
  return (
    <section>
      <Heading>History</Heading>
      <ol className="mt-2">
        {(every ? newest : newest.slice(0, 5)).map((a, i) => (
          <li key={i} className="flex items-center gap-2.5 border-t border-gray-200 py-1.5 text-sm">
            <Dot color={ratingOf(a.result)?.color} />
            <span className="flex-1">{ratingOf(a.result)?.label}</span>
            <span className="text-gray-600">{niceDate(a.date)}</span>
          </li>
        ))}
      </ol>
      {!every && newest.length > 5 && <Link onClick={() => setEvery(true)} className="mt-1 text-sm">Show all {newest.length}</Link>}
    </section>
  );
};

const Insight = ({ note, due }) => {
  const [shown, setShown] = useState(false);
  return (
    <section className="grid content-start justify-items-start gap-2.5">
      <Heading>Key insight</Heading>
      {note ? (
        <>
          <Button look="second" onClick={() => setShown(!shown)} aria-expanded={shown}>{shown ? "Hide my note" : "Show my note"}</Button>
          {shown ? <p className="w-full whitespace-pre-wrap rounded bg-gray-100 px-3 py-2 font-sans [overflow-wrap:anywhere]">{note}</p>
            : due && <p className="font-sans text-gray-700">Try the problem first.</p>}
        </>
      ) : (
        <p className="font-sans text-gray-700">No note yet. Add one with Edit.</p>
      )}
    </section>
  );
};

// One problem or drill, opened: rate it, your note, how it went before, and what's next.
//   row      from sections.js
//   section  where you opened it. Today also shows what's coming up, and Patterns lets you move it
//   onRate   (result, note, date) => whether it was saved
//   onGone   it was dismissed or removed
const ItemPane = ({ t, row, section, onRate, onGone, onBack }) => {
  const { p, rec, entry, drill } = row;
  const [editingId, setEditing] = useKept("editing", null); // kept, so closing the window halfway doesn't lose it
  const [moving, setMoving] = useState(false);
  const [note, setNote] = useKept(`rate/${entry?.id || p.id}`);
  const editing = Boolean(rec) && editingId === p.id;
  const isDrill = p.site === "drill";
  const solved = entry && solvedOn(entry);
  const due = !entry && rec && !rec.mastered && rec.next <= t.today;
  const paused = due && t.onBreak;

  // A second click in a row would count as another attempt, or rate the one that just opened
  const opened = useRef(Date.now());
  const rate = async (result) => {
    if (Date.now() - opened.current < 400) return;
    opened.current = Date.now() + 1000;
    if (await onRate(result, note, solved)) setNote("");
    else opened.current = 0;
  };

  const facts = [
    <Link key="open" href={p.url}>{isDrill ? "Open drill" : `Open on ${p.site === "leetcode" ? "LeetCode" : "NeetCode"}`}</Link>,
    ...[
      drill && `${drill.minutes} min`,
      entry && (solved ? `Solved ${niceDate(solved)}` : "Added by hand"),
      !entry && rec && !rec.mastered && (due ? (rec.next < t.today ? lateness(rec.next, t.today) : "Due today") : `Next review ${niceDate(rec.next)}`),
      rec && (rec.mastered ? "Mastered" : `Level ${levelText(rec).slice(6)}`),
      !rec && !entry && "Not tried yet",
      section === "patterns" && [p.flags & NC150 && "NeetCode 150", p.flags & SEAN && "Sean's list", p.premium && "Premium"].filter(Boolean).join(", "),
      section === "patterns" && p.mine && (p.listed ? "Moved by you" : "Added by you"),
    ].filter(Boolean).map((f) => <span key={f}>{f}</span>),
  ];
  const label = [drill?.num, p.pattern, levelName(p)].filter(Boolean).join(", ");

  return (
    <Open aria-label={p.title}>
      <OpenHeader color={row.color} label={label} title={p.title} onBack={onBack}
        facts={<><span className="@lg/window:hidden">{label}</span>{facts}</>}
        actions={<>
          {entry && <HeaderButton onClick={() => { onGone(); t.dismissEntry(entry); }}>Dismiss</HeaderButton>}
          {section === "patterns" && <HeaderButton onClick={() => setMoving(!moving)} aria-expanded={moving}>Move</HeaderButton>}
          {rec && <HeaderButton onClick={() => setEditing(editing ? null : p.id)} aria-expanded={editing}>Edit</HeaderButton>}
        </>}>
        {moving && (
          <div className="mt-4 grid max-w-xl justify-items-start gap-3 rounded bg-white p-4 text-sm">
            <PatternPicker patterns={t.patterns.patterns} initial={p.pattern} onCancel={() => setMoving(false)}
              onDone={(name) => { t.setProblemPattern(p, name); setMoving(false); }} />
            {p.mine && <Link onClick={() => { t.resetProblemPattern(p); setMoving(false); }}>{p.listed ? "Undo move" : "Remove from list"}</Link>}
          </div>
        )}
        {editing && (
          <EditPanel key={p.id} record={t.problems[p.id]} onCancel={() => setEditing(null)}
            onSave={async (next) => {
              const saved = await t.saveEdit(next);
              if (saved) setEditing(null);
              return saved;
            }}
            onRemove={() => { setEditing(null); onGone(); t.remove(p.id); }} />
        )}
      </OpenHeader>

      <div className="grid gap-x-9 gap-y-7 p-4 @sm/window:p-6 @[620px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="col-span-full grid gap-3">
          <Heading>{isDrill ? (due ? "Do it again" : "Do this drill") : due || entry ? "How did it go?" : "Log an attempt"}</Heading>
          {paused && <p className="font-sans text-gray-700">Reviews are paused for your break, so this can wait.</p>}
          {isDrill ? (
            <>
              <p className="font-sans text-gray-700">A blank editor, tests and a clock. You rate it there when you&apos;re done.</p>
              <Button href={p.url} className="justify-self-start">Open drill</Button>
            </>
          ) : (
            <>
              {(entry || !due) && rec && (
                <p className="font-sans text-gray-700">
                  {entry ? `Already tracked${rec.mastered ? " (mastered)" : `, next review ${niceDate(rec.next)}`}. Rating it counts as a review.`
                    : rec.mastered ? "It's mastered. If you did it again, log it here." : `Not due until ${niceDate(rec.next)}. If you did it early, log it here.`}
                </p>
              )}
              {!due && (
                <Field label={entry ? "Key insight and how it went (optional)" : "Key insight (optional, hidden until you ask for it)"}>
                  <TextArea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="What you'd tell yourself next time" />
                </Field>
              )}
              <RatingButtons onRate={rate} when={(result) => comesBack(rec, result, t.today, solved || undefined)} />
            </>
          )}
        </section>

        {rec && (
          // Beside what's coming up on Today, and beside each other everywhere else
          <div className={section === "today" ? "grid content-start gap-7" : "contents"}>
            <Insight note={rec.note} due={due} />
            <History attempts={rec.attempts || []} />
          </div>
        )}
        {section === "today" && <div className={rec ? "" : "col-span-full"}><ComingUp t={t} /></div>}
        {section === "today" && (
          <section className="col-span-full grid gap-3 border-t border-gray-200 pt-5">
            <Heading>Log something else</Heading>
            <LogForm t={t} />
          </section>
        )}
      </div>
    </Open>
  );
};

export default ItemPane;
