import { useKept } from "../desktop/kept";
import Button from "../ui/Button";
import Link from "../ui/Link";
import { RatingButtons } from "../ui/Rating";
import { Tag } from "../ui/Tag";
import { Field, TextArea } from "../ui/fields";
import { describe } from "./catalog";
import Difficulty from "./Difficulty";
import ProblemSearch from "./ProblemSearch";
import { comesBack, niceDate } from "./srs";

// Log a problem that isn't in front of you: find it, then rate it now or put it under To rate for later.
const LogForm = ({ t, inputRef }) => {
  const [picked, setPicked] = useKept("log/problem", null);
  const [note, setNote] = useKept("log/note");
  const found = picked ? { ...picked, ...describe(t.catalog, picked) } : null;
  const tracked = found ? t.problems[found.id] : null;
  const done = () => {
    setPicked(null);
    setNote("");
    inputRef?.current?.focus();
  };
  const log = async (result) => {
    if (await t.record({ id: found.id, site: found.site }, result, note)) done();
  };
  const later = async () => {
    if (await t.addPastProblems([found.id])) done();
  };

  return (
    <div id="log-attempt" className="grid gap-3">
      <ProblemSearch catalog={t.catalog} onPick={setPicked} label="NeetCode problem" hideLabel inputRef={inputRef} />
      {!found ? (
        <p className="font-sans text-gray-700">Pick a problem, then rate it the same way.</p>
      ) : (
        <div className="grid gap-3 rounded border border-gray-300 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={found.url}>{found.title}</Link>
            <Difficulty level={found.diff} />
            <Tag>{found.pattern}</Tag>
            <Link onClick={() => setPicked(null)} className="ml-auto text-sm">Clear</Link>
          </div>
          {tracked && (
            <p className="font-sans text-sm text-gray-700">
              Already tracked{tracked.mastered ? " (mastered)" : `, next review ${niceDate(tracked.next)}`}. Logging now counts as a review.
            </p>
          )}
          <Field label="Key insight (optional, hidden until you ask for it)">
            <TextArea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="What you'd tell yourself next time" />
          </Field>
          <RatingButtons onRate={log} when={(result) => comesBack(tracked, result, t.today)} />
          <div><Button look="second" onClick={later}>Rate it later</Button></div>
        </div>
      )}
    </div>
  );
};

export default LogForm;
