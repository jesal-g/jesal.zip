import { useState } from "react";
import Window from "../components/Window";
import { DRILLS, drillUrl } from "./drills";
import { RESULT_LABEL, niceDate } from "./srs";

// Every coding drill, with how the last tries went and when it's due again.
const DOT = { fail: "bg-red-500", hint: "bg-yellow-500", ok: "bg-green-500" };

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
    <Window width="w-full" height="h-auto" title={`⌨️ drills/ (${tried}/${rows.length} tried)`}>
      <div className="grid gap-3">
        <p className="text-sm text-gray-700">
          Small things to write from a blank editor, with tests. No autocomplete, no lookup.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {next && (
            <a href={drillUrl(next.id)} className="bg-gray-800 hover:bg-gray-700 text-white text-sm px-3 py-1.5 rounded">
              Do next: {next.num} {next.title} ({next.minutes} min)
            </a>
          )}
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            aria-label="Language"
            className="ml-auto text-sm border border-gray-300 rounded px-2 py-1"
          >
            <option value="all">C++ and Python</option>
            <option value="cpp">C++</option>
            <option value="python">Python</option>
          </select>
        </div>
        <ul className="grid divide-y divide-gray-200">
          {shown.map((d) => (
            <li key={d.id} className="py-2 grid grid-cols-[2.25rem_1fr] sm:grid-cols-[2.25rem_1fr_auto] gap-x-2 items-baseline text-sm">
              <span className="text-gray-500 tabular-nums">{d.num}</span>
              <span className="min-w-0">
                <a href={drillUrl(d.id)} className="font-bold text-blue-500 hover:underline break-words">
                  {d.title}
                </a>{" "}
                <span className="text-xs text-gray-500 whitespace-nowrap">{d.minutes} min</span>
              </span>
              <span
                className={`col-start-2 sm:col-start-3 inline-flex items-center gap-1 text-xs whitespace-nowrap ${d.status.order === 0 ? "text-red-600 font-bold" : "text-gray-500"}`}
              >
                {(d.rec?.attempts || []).slice(-5).map((a, i) => (
                  <span key={i} title={`${a.date}: ${RESULT_LABEL[a.result]}`} className={`inline-block w-2 h-2 rounded-full ${DOT[a.result]}`} />
                ))}
                {d.status.text}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Window>
  );
};

export default DrillsWindow;
