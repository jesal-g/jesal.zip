import { useState } from "react";
import Section from "./Section";
import { DRILLS, drillUrl } from "./drills";
import { niceDate } from "./srs";
import Button from "../ui/Button";
import Link from "../ui/Link";
import { History } from "../ui/Rating";
import { Select } from "../ui/fields";

// Every coding drill, with how the last tries went and when it's due again.
function status(rec, today) {
  if (!rec) return { order: 1, text: "Not tried yet" };
  if (rec.mastered) return { order: 3, text: "Mastered" };
  if (rec.next <= today) return { order: 0, text: "Review due" };
  return { order: 2, text: `Next ${niceDate(rec.next)}` };
}

const DrillsWindow = ({ problems, today, paused }) => {
  const [lang, setLang] = useState("all");
  const rows = DRILLS.map((d) => ({ ...d, rec: problems[d.id], status: status(problems[d.id], today) }));
  const shown = rows.filter((d) => lang === "all" || d.lang === lang);
  const tried = rows.filter((d) => d.rec).length;
  // Oldest due review first, then the first drill you haven't tried
  const due = shown.filter((d) => d.status.order === 0).sort((a, b) => a.rec.next.localeCompare(b.rec.next));
  const next = (paused ? null : due[0]) || shown.find((d) => !d.rec);

  return (
    <Section title="Drills" note={`${tried} of ${rows.length} tried`}>
      <div className="grid gap-3">
        <p className="font-sans text-gray-700">
          Small things to write from a blank editor, with tests. No autocomplete, no lookup.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {next && (
            <Button href={drillUrl(next.id)}>Do next: {next.num} {next.title} ({next.minutes} min)</Button>
          )}
          <Select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language" className="ml-auto">
            <option value="all">C++ and Python</option>
            <option value="cpp">C++</option>
            <option value="python">Python</option>
          </Select>
        </div>
        <ul className="grid divide-y divide-gray-200">
          {shown.map((d) => (
            <li key={d.id} className="py-2 grid grid-cols-[2.25rem_1fr] @sm/window:grid-cols-[2.25rem_1fr_auto] gap-x-2 items-baseline text-sm">
              <span className="tabular-nums text-gray-600">{d.num}</span>
              <span className="min-w-0">
                <Link href={drillUrl(d.id)} className="break-words">{d.title}</Link>{" "}
                <span className="whitespace-nowrap text-small text-gray-600">{d.minutes} min</span>
              </span>
              <span
                className={`col-start-2 inline-flex items-center gap-2 whitespace-nowrap text-small @sm/window:col-start-3 ${d.status.order === 0 ? "text-red-700" : "text-gray-600"}`}
              >
                <History attempts={d.rec?.attempts} />
                {d.status.text}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
};

export default DrillsWindow;
