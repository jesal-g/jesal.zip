import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { currentUrl, navigate } from "../desktop/router";
import { useWideWindow } from "../desktop/wide";
import Button from "../ui/Button";
import { ChipGroups, PickedChips } from "../ui/ChipGroups";
import Link from "../ui/Link";
import { List, Row, Strip } from "../ui/List";
import Message from "../ui/Message";
import { NothingOpen } from "../ui/Open";
import { Panes, SIDE_ACTION, SideButton, SideFilters } from "../ui/Panes";
import { History } from "../ui/Rating";
import { Loading, Nothing, Trouble } from "../ui/State";
import { dot } from "../ui/colors";
import { Check, Input, Select } from "../ui/fields";
import { fits, tagCounts, toggled } from "../ui/filters";
import AddToPattern from "./AddToPattern";
import ItemPane from "./ItemPane";
import TodayPane from "./TodayPane";
import { LOG, addressOf, patternIn } from "./places";
import { dayText, listOf, rowFor } from "./sections";
import { niceDate, relative } from "./srs";

const count = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;

// What a wide window says before you've opened anything
const INTRO = {
  drills: ["Drills", "Small things to write from a blank editor, with tests. No autocomplete, no lookup."],
  patterns: ["Patterns", "The NeetCode 150 roadmap and Sean Prashad's LeetCode Patterns list, under NeetCode's patterns. Problems NeetCode doesn't have link to LeetCode."],
  schedule: ["Schedule", "When everything comes back. Pick one to see how it went, or to log it early."],
  items: ["All items", "Every problem and drill you've done. Pick one to see its history, or to change it."],
};
const EMPTY = {
  schedule: "Nothing scheduled yet. Everything you do gets a review date here.",
  items: "Problems and drills you've done show up here.",
};

// One section of the tracker: its filters on the left, its list, and what's open.
//   names, at, settings  for the left side (ui/Panes.jsx)
//   open   what's open, from the address. "" for nothing
const SectionView = ({ t, section, names, at, settings, open, logInput }) => {
  const frame = useRef(null);
  const wide = useWideWindow(frame);
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState(false);
  const [sort, setSort] = useState("");
  const [topic, setTopic] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const [showFilters, setShowFilters] = useState(false); // narrow windows: everything but the search is behind a button
  const [opened, setOpened] = useState({}); // patterns you've opened or closed by hand
  const [adding, setAdding] = useState(false);

  const { rows, filters, check, sorts, topics } = listOf(section, t);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const pool = rows
    .filter((r) => !checked || check[1](r))
    .filter((r) => !topic || r.topics.includes(topic))
    .filter((r) => words.every((w) => r.haystack.includes(w)));
  const counts = tagCounts(pool, filters, picked);
  const order = sorts?.[sort || Object.keys(sorts)[0]];
  const matching = pool.filter((r) => fits(r, filters, picked));
  const sorted = order?.[1] ? [...matching].sort(order[1]) : matching;
  const filtering = Boolean(words.length || picked.size || checked || topic);
  const labels = useMemo(() => Object.fromEntries(filters.flatMap((g) => g.tags).map((x) => [x.id, x.label])), [filters]);
  const clearAll = () => {
    setQuery("");
    setPicked(new Set());
    setChecked(false);
    setTopic("");
  };

  // An address of a whole pattern: open it in the list, with nothing filtered out
  const pattern = patternIn(open);
  const listing = t.patterns.loading;
  useEffect(() => {
    if (!pattern || listing) return;
    clearAll();
    setOpened((now) => ({ ...now, [pattern]: true }));
    requestAnimationFrame(() => {
      const heading = frame.current?.querySelector(`button[data-pattern="${CSS.escape(pattern)}"]`);
      heading?.scrollIntoView({ block: "start" });
      heading?.focus({ preventScroll: true });
    });
  }, [pattern, listing]);

  // The rows in the order they're on screen
  const parts = (() => {
    if (section === "today") return ["rate", "due"].map((id) => ({ id, rows: sorted.filter((r) => r.group === id) }));
    if (section === "schedule") return [...new Set(sorted.map((r) => r.group))].map((id) => ({ id, rows: sorted.filter((r) => r.group === id) }));
    if (section === "patterns") {
      return t.patterns.patterns
        .map((id) => ({ id, rows: sorted.filter((r) => r.group === id), all: rows.filter((r) => r.group === id) }))
        .filter((g) => g.rows.length);
    }
    return [{ id: "", rows: sorted }];
  })();
  const shown = parts.flatMap((g) => g.rows);

  // Today opens the first review by itself where there's room for it beside the list. Not a new solve: those arrive
  // a moment later, and what you're about to rate shouldn't change under your pointer
  const logging = section === "today" && open === LOG;
  const chosen = logging ? null : rows.find((r) => r.id === open) || (open && rowFor(t, open, section)) || null;
  const first = section === "today" && wide && !open ? shown.find((r) => r.group === "due") || shown[0] : null;
  const current = chosen || first || null;
  // What's open stays in sight in the list, and after a rating the keyboard moves on to the next one
  const rated = useRef(false);
  const currentId = current?.id;
  useEffect(() => {
    if (!currentId) return;
    frame.current.querySelector(`button[data-id="${CSS.escape(currentId)}"]`)?.scrollIntoView({ block: "nearest" });
    if (rated.current) frame.current.querySelector("article")?.focus({ preventScroll: true });
    rated.current = false;
  }, [currentId]);

  const base = addressOf(section);
  const linkTo = (id) => `${base}${id ? `#${encodeURIComponent(id)}` : ""}`;

  // Opening something is a step the back button can undo. Going from one to the next isn't
  const select = (id, replace = Boolean(open)) => navigate(linkTo(id), { replace });

  // After rating on Today the next one opens by itself, so rating stays one click each
  const nextOf = (row) => {
    const i = shown.findIndex((r) => r.id === row.id);
    const left = shown.filter((r) => r.id !== row.id);
    return left[i] || left[0] || null;
  };
  const onRate = async (result, note, solved) => {
    const { p, entry, id } = current;
    const next = section === "today" ? nextOf(current) : current;
    rated.current = section === "today";
    if (section === "today") select(next?.id || "", true);
    const went = currentUrl();
    const problem = { id: p.id, site: p.site };
    const back = () => navigate(linkTo(id)); // Undo opens it again
    const saved = entry ? await t.rateInbox(entry, problem, result, note, solved, back) : await t.record(problem, result, note, back);
    if (!saved && section === "today" && currentUrl() === went) navigate(linkTo(id), { replace: true }); // still here to try again
    return saved;
  };
  const onGone = () => {
    if (section === "today") select(nextOf(current)?.id || "", true);
    else if (section === "items" || section === "schedule") select("", true);
  };

  const nextDrill = section === "drills" && ((!t.onBreak && shown.filter((r) => r.alert).sort((a, b) => a.rec.next.localeCompare(b.rec.next))[0]) || shown.find((r) => !r.rec));

  const row = (r) => (
    <Row key={r.id} id={r.id} active={r.id === current?.id} onSelect={(id) => select(id)} color={r.color} title={r.title}
      detail={<><span className="truncate">{r.detail}</span>{r.dots && <History attempts={r.dots} />}</>} fact={order?.[2] ? order[2](r) : r.fact} alert={r.alert} />
  );
  const says = (text) => <li className="border-b border-gray-100 px-3 py-3 font-sans text-gray-700">{text}</li>;

  const body = () => {
    if (section === "today") {
      const [rate, due] = parts;
      return (
        <>
          <Strip right={<Link onClick={t.checkNeetCode}>Check NeetCode</Link>}>To rate</Strip>
          {t.syncNote && says(t.syncNote)}
          {rate.rows.map(row)}
          {!rate.rows.length && says(filtering && t.inbox.length ? "Nothing here matches." : "New NeetCode solves show up here.")}
          <Strip>Due for review</Strip>
          {t.onBreak ? (
            <li className="grid justify-items-start gap-3 p-3 font-sans text-gray-700">
              Paused for your break, which started {niceDate(t.brk.start)}.
              <Button onClick={t.endBreak} className="font-mono">I&apos;m back</Button>
            </li>
          ) : (
            <>
              {due.rows.map(row)}
              {!due.rows.length && says(filtering && t.due.length ? "Nothing here matches." : t.all.length ? "No reviews due today." : "Nothing yet. Log your first attempt, especially a failed one.")}
            </>
          )}
          <li className="p-3 @lg/window:hidden"><Button look="second" onClick={() => select(LOG)}>Log an attempt</Button></li>
        </>
      );
    }
    if (!shown.length) {
      if (section === "patterns" && t.patterns.loading) return <li><Loading /></li>;
      if (section === "patterns" && t.patterns.failed) return <li><Trouble onRetry={t.patterns.retry}>The pattern list didn&apos;t load.</Trouble></li>;
      if (rows.length) return <Nothing action={{ label: "Clear search and filters", run: clearAll }}>Nothing matches all of that.</Nothing>;
      return <Nothing action={{ label: "Log an attempt", run: () => navigate(`${addressOf("today")}#${LOG}`) }}>{EMPTY[section]}</Nothing>;
    }
    if (section === "schedule") {
      return parts.map((g) => (
        <Fragment key={g.id}>
          <Strip right={count(g.rows.length, "review")}><b>{dayText(g.id, t.today)}</b>{dayText(g.id, t.today) !== "Tomorrow" && `, ${relative(g.id, t.today)}`}</Strip>
          {g.rows.map(row)}
        </Fragment>
      ));
    }
    if (section === "patterns") {
      return parts.map((g) => {
        const isOpen = filtering || (opened[g.id] ?? g.id === current?.group);
        const done = g.all.filter((r) => r.rec).length;
        return (
          <Fragment key={g.id}>
            <li className="border-b border-gray-200 bg-gray-100">
              <button type="button" onClick={() => setOpened({ ...opened, [g.id]: !isOpen })} aria-expanded={isOpen} disabled={filtering} data-pattern={g.id}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 enabled:hover:bg-gray-200">
                <span aria-hidden="true" className="w-3 text-gray-600">{isOpen ? "▾" : "▸"}</span>
                <span className="min-w-0 flex-1">{g.id}</span>
                <span className="text-small tabular-nums text-gray-600">{filtering ? `${g.rows.length} of ${g.all.length}` : `${done}/${g.all.length}`}</span>
                <span aria-hidden="true" className="h-1.5 w-10 shrink-0 overflow-hidden rounded-full bg-gray-300">
                  <span className="block h-full" style={{ background: dot("green"), width: `${(100 * done) / g.all.length}%` }} />
                </span>
              </button>
            </li>
            {isOpen && g.rows.map(row)}
          </Fragment>
        );
      });
    }
    return shown.map(row);
  };

  const chips = <ChipGroups groups={filters} picked={picked} counts={counts} onToggle={(id) => setPicked((now) => toggled(now, id))} />;
  const more = Boolean(check || sorts || topics || filters.length);
  const onBack = () => select("");
  const back = chosen || logging ? onBack : undefined;

  return (
    <div ref={frame} className="h-full">
      <Panes at={at} open={Boolean(chosen || logging)} sideLabel="Sections" label={`List of ${section}`}
        side={<>
          {names}
          {filters.length > 0 && <SideFilters>{chips}</SideFilters>}
          {section === "patterns" && <button type="button" onClick={() => setAdding(true)} className={`${SIDE_ACTION} @lg/window:mt-auto`}>Add a problem</button>}
          <div className={`shrink-0 ${section === "patterns" ? "" : "@lg/window:mt-auto"}`}><SideButton {...settings} /></div>
        </>}
        list={<>
          {adding && (
            <AddToPattern t={t} onClose={() => setAdding(false)}
              onAdd={(p, name) => {
                t.setProblemPattern(p, name);
                setOpened({ ...opened, [name]: true });
                setAdding(false);
                clearAll();
              }} />
          )}
          <div className="grid shrink-0 grid-cols-1 gap-2 border-b border-gray-200 p-3">
            <div className="flex gap-2">
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names and patterns" aria-label={`Search ${section}`} className="min-w-0 flex-1" />
              {more && <Button look="second" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} className="shrink-0 @lg/window:hidden">Filter</Button>}
            </div>
            {(check || sorts || topics) && (
              <div className={`${showFilters || checked || topic ? "flex" : "hidden"} items-center justify-between gap-2 text-sm @lg/window:flex`}>
                {check && <Check checked={checked} onChange={(e) => setChecked(e.target.checked)}>{check[0]}</Check>}
                {topics && (
                  <Select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic tag" className="w-full">
                    <option value="">Any topic tag</option>
                    {topics.map(([x, n]) => <option key={x} value={x}>{x} ({n})</option>)}
                  </Select>
                )}
                {sorts && (
                  <Select value={sort || Object.keys(sorts)[0]} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="min-w-0 shrink">
                    {Object.entries(sorts).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
                  </Select>
                )}
              </div>
            )}
            {showFilters && <div className="max-h-[45cqh] overflow-y-auto @lg/window:hidden">{chips}</div>}
            <PickedChips picked={picked} says={`${shown.length} of ${rows.length}`} labelOf={(id) => labels[id] || id.replace(/^\w+:/, "")}
              onToggle={(id) => setPicked((now) => toggled(now, id))} onClear={() => setPicked(new Set())} />
            {nextDrill && (
              <Button href={nextDrill.p.url} className="!text-left">Do next: {nextDrill.title} ({nextDrill.drill.minutes} min)</Button>
            )}
          </div>
          {section === "today" && t.brk && !t.onBreak && (
            <div className="border-b border-gray-200 p-3 text-sm">
              <Message>
                <span className="min-w-0 flex-1">Break starts {niceDate(t.brk.start)} ({relative(t.brk.start, t.today)}).</span>
                <Link onClick={t.cancelBreak} className="font-mono">Cancel break</Link>
              </Message>
            </div>
          )}
          <List onSelect={(id) => select(id)}>{body()}</List>
        </>}
        pane={current ? (
          <ItemPane key={current.id} t={t} row={current} section={section} onRate={onRate} onGone={onGone} onBack={back} />
        ) : section === "today" ? (
          <TodayPane t={t} log={logging || (filtering && rows.length > 0)} inputRef={logInput} onBack={back} />
        ) : (
          <NothingOpen title={INTRO[section][0]}>{INTRO[section][1]}</NothingOpen>
        )} />
    </div>
  );
};

export default SectionView;
