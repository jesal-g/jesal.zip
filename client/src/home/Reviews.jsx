import { describe, useCatalog } from "../tracker/catalog";
import { colorOf } from "../tracker/levels";
import { daysBetween, niceDate, relative } from "../tracker/srs";
import Button from "../ui/Button";
import { Dot } from "../ui/Tag";
import { BigTitle } from "../ui/Title";
import Card from "./Card";
import { useReviews } from "./news";

const ROW = 35;
const between = (n, low, high) => Math.min(Math.max(n, low), high);
const Reviews = ({ box }) => {
  const reviews = useReviews();
  const { catalog } = useCatalog();
  if (!reviews) return <Card box={box} label="Reviews due today" />;
  const { due, next, onBreak, brk, today } = reviews;
  const rows = box ? between(Math.floor((box.h - 126) / ROW), 1, 4) : 4;
  return (
    <Card box={box} label="Reviews due today">
      <div className="flex h-full flex-col px-[18px] pb-4 pt-3.5">
        <div className="mb-2 flex items-baseline gap-3">
          <BigTitle className="text-[2.625rem] tabular-nums">{due.length}</BigTitle>
          <span className="text-[0.9375rem]">review{due.length === 1 ? "" : "s"} due</span>
        </div>
        {due.length ? (
          <ul>
            {due.slice(0, rows).map((p) => {
              const { title } = describe(catalog, p);
              return (
                <li key={p.id} className="border-t border-gray-200">
                  <a href={`/tracker#${encodeURIComponent(p.id)}`} className="group flex items-center gap-2.5 rounded py-[7px] text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                    <Dot color={colorOf({ ...p, ...describe(catalog, p) })} />
                    <span className="min-w-0 flex-1 truncate group-hover:underline">{title}</span>
                    <span className="shrink-0 text-small text-gray-600">{p.next < today ? `${daysBetween(p.next, today)}d late` : "today"}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="border-t border-gray-200 pt-3 font-sans leading-relaxed text-gray-700">
            {onBreak ? `On a break since ${niceDate(brk.start)}. Reviews are paused.` : next ? `All done today. ${describe(catalog, next).title} is next, ${relative(next.next, today)}.` : "All done today."}
          </p>
        )}
        <div className="mt-auto pt-3"><Button href="/tracker">{due.length ? "Start reviewing" : "Open tracker"}</Button></div>
      </div>
    </Card>
  );
};

export default Reviews;
