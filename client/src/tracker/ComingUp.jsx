import Link from "../ui/Link";
import { Heading } from "../ui/Title";
import { addressOf } from "./places";
import { dayText } from "./sections";

// The next three days with reviews
const ComingUp = ({ t }) => {
  const days = [];
  for (const p of t.upcoming) {
    if (days.at(-1)?.day !== p.next) days.push({ day: p.next, names: [] });
    days.at(-1).names.push(p.title);
  }
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <Heading>Coming up</Heading>
        <Link href={addressOf("schedule")} className="text-sm">Whole schedule</Link>
      </div>
      {!days.length && <p className="mt-2 font-sans text-gray-700">Nothing scheduled yet. Everything you do gets a review date.</p>}
      <dl className="mt-2">
        {days.slice(0, 3).map(({ day, names }) => (
          <div key={day} className="grid grid-cols-[6.9rem_minmax(0,1fr)] gap-2.5 border-t border-gray-200 py-2 text-sm">
            <dt>
              <b>{dayText(day, t.today)}</b>
              <span className="block text-small text-gray-600">{names.length} review{names.length === 1 ? "" : "s"}</span>
            </dt>
            <dd className="font-sans text-[0.9375rem] leading-snug">{names.slice(0, 4).join(", ")}{names.length > 4 && ` and ${names.length - 4} more`}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

export default ComingUp;
