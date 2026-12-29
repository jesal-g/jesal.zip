import { useKept } from "../desktop/kept";
import Section from "./Section";
import { comesBack, localDate, niceDate } from "./srs";
import { describe } from "./catalog";
import ProblemSearch from "./ProblemSearch";
import Link from "../ui/Link";
import { RatingButtons } from "../ui/Rating";
import { TextArea } from "../ui/fields";

function InboxItem({ entry, catalog, tracked, onRate, onDismiss }) {
  const [note, setNote] = useKept(`rate/${entry.id}`);
  const problem = { id: entry.slug, site: entry.site || "neetcode" };
  const d = describe(catalog, problem);
  const rate = async (result) => {
    if (await onRate(entry, problem, result, note, solved)) setNote("");
  };
  const solved = entry.source === "neetcode" ? localDate(new Date(entry.at)) : null;
  return (
    <li className="grid gap-2 rounded border border-gray-200 p-3">
      <div className="flex flex-wrap items-center gap-2 text-small text-gray-600">
        <span>{solved ? `Solved on NeetCode · ${niceDate(solved)}` : "Added by hand, rating counts for today"}</span>
        {tracked && <span>· already tracked, rating counts as a review</span>}
        <Link onClick={() => onDismiss(entry)} className="ml-auto">Dismiss</Link>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={d.url}>{d.title}</Link>
        <span className="text-small text-gray-600">{d.pattern}</span>
      </div>
      <TextArea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="Key insight and how it went (optional)"
        aria-label="Key insight"
      />
      <RatingButtons onRate={rate} when={(result) => comesBack(tracked, result, localDate(), solved || undefined)} />
    </li>
  );
}

const InboxWindow = ({ inbox, catalog, problems, onRate, onDismiss, onAddPast, onSync, syncNote }) => (
  <Section title="To rate" note={inbox.length ? `${inbox.length} waiting` : ""}>
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2 text-small text-gray-600">
        <span>New NeetCode submissions show up here to rate. {syncNote}</span>
        <Link onClick={onSync} className="ml-auto">Check NeetCode now</Link>
      </div>
      {inbox.length > 0 && (
        <ul className="grid gap-3">
          {inbox.map((entry) => (
            <InboxItem
              key={entry.id}
              entry={entry}
              catalog={catalog}
              tracked={problems[entry.slug]}
              onRate={onRate}
              onDismiss={onDismiss}
            />
          ))}
        </ul>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer">Add problems you did before</summary>
        <div className="mt-2">
          <ProblemSearch catalog={catalog} onPick={(p) => onAddPast([p.id])} label="Pick a problem to add it to the inbox" />
        </div>
      </details>
    </div>
  </Section>
);

export default InboxWindow;
