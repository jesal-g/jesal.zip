import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Window from "../desktop/Window";
import { useCommand } from "../desktop/menu";
import { navigate } from "../desktop/router";
import { inWideWindow } from "../desktop/wide";
import { useKept } from "../desktop/kept";
import AddLink from "./AddLink";
import Item from "./Item";
import Pictures from "./Pictures";
import { usePictures } from "./usePictures";
import Button from "../ui/Button";
import Link from "../ui/Link";
import { Dot } from "../ui/Tag";
import { BigTitle } from "../ui/Title";
import { Check, Input, Select } from "../ui/fields";
import { parseMacros, parseMuseExport } from "./parse";
import { hasRecipe, ingredientsToText, recipeOf } from "./recipe";
import { autoTags } from "./templates";
import TagFilters from "./TagFilters";
import { fits, tagCounts, tagGroups, tagLabel } from "./filters";

const SORTS = {
  new: ["Newest saved", (a, b) => b.at - a.at],
  protein: ["Most protein", (a, b) => (b.protein || 0) - (a.protein || 0)],
  cal: ["Fewest calories", (a, b) => (a.cal || 1e9) - (b.cal || 1e9)],
  name: ["Name", (a, b) => a.title.localeCompare(b.title)],
};

// The key keeps its old name, so the choice you made is remembered
const GRAMS = "insta:grams";
const readGrams = () => {
  try {
    return localStorage.getItem(GRAMS) !== "off";
  } catch {
    return true;
  }
};

// Reads a file for import: Muse's export (.md or .txt), or a .json list of posts
async function readImport(file) {
  const text = await file.text();
  if (/^\s*[[{]/.test(text)) {
    const data = JSON.parse(text);
    return Array.isArray(data) ? data : data.items || [];
  }
  return parseMuseExport(text);
}

const SideButton = ({ active, onClick, color, label, count }) => (
  <button type="button" onClick={onClick} aria-pressed={active}
    className={`flex shrink-0 items-center gap-2 rounded px-2.5 py-2 text-left text-sm @lg/window:w-full @lg/window:py-1 ${active ? "bg-blue-600 text-white" : "hover:bg-gray-200"}`}>
    {color && <Dot color={color} />}
    <span className="flex-1 whitespace-nowrap @lg/window:whitespace-normal">{label}</span>
    <span className={`tabular-nums ${active ? "text-white" : "text-gray-600"}`}>{count}</span>
  </button>
);

const LIST_ICON = "M2 4h12M2 8h12M2 12h12";
const PICTURES_ICON = "M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z";
const ViewButton = ({ on, onClick, label, icon }) => (
  <button type="button" onClick={onClick} aria-pressed={on} aria-label={label} title={label}
    className={`grid w-10 place-items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${on ? "bg-gray-800 text-white" : "bg-white text-gray-700 hover:bg-gray-100"}`}>
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={icon} /></svg>
  </button>
);

const HOME = "/dashboards";

// One dashboard: categories, list, open post. Everything specific to it comes from `dashboard`.
// open: the id of the open post, or "". canEdit: you're signed in; visitors can only look
const Dashboard = ({ dashboard, items, setItems, canEdit, api, open }) => {
  const [kind, setKind] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("new");
  const [onlyWritten, setOnlyWritten] = useState(false);
  const [picked, setPicked] = useState(() => new Set()); // tags being filtered by
  const [showFilters, setShowFilters] = useState(false); // phones: the tags sit behind a button
  const [grams, setGramsState] = useState(readGrams);
  const [message, setMessage] = useState("");
  const list = useRef(null);
  const picker = useRef(null);
  const [adding, setAdding] = useState(false); // the box for pasting a link is open
  const [aiAt, setAiAt] = useState({}); // post id -> "busy" while AI watches its video, or what went wrong
  const [view, setView] = useKept(`view/${dashboard.slug}`, "list");
  const pictures = view === "pictures";
  const showPictures = () => {
    setView("pictures");
    if (open) select(""); // the wall, not the post that was open
  };
  const onMade = (id, video) => setItems((all) => all.map((it) => (it.id === id ? { ...it, video } : it)));
  const { links, want, see, making } = usePictures({ slug: dashboard.slug, items, on: pictures, api, onMade });
  const startAdding = () => {
    setAdding(true);
    if (pictures || !inWideWindow(list.current)) select(""); // the box sits above the list
  };
  useCommand("dashboards", "add", canEdit ? startAdding : null);
  useCommand("dashboards", "import", canEdit ? () => picker.current.click() : null);
  const [one, many] = dashboard.item;

  const setGrams = (on) => {
    setGramsState(on);
    try {
      localStorage.setItem(GRAMS, on ? "on" : "off");
    } catch {
      // Private browsing: the choice just isn't remembered
    }
  };

  const rows = useMemo(() => {
    const aside = new Set(dashboard.kinds.filter((k) => k.aside).map((k) => k.id));
    return items.map((it) => {
      const numbers = dashboard.recipe && canEdit ? parseMacros(it.caption) : {}; // visitors get them with the post
      const own = it.recipe ? `${ingredientsToText(it.recipe.ingredients)} ${it.recipe.steps.join(" ")}` : "";
      return {
        ...it,
        ...numbers,
        aside: aside.has(it.kind),
        tags: it.tags || autoTags(dashboard, it, numbers),
        written: dashboard.recipe && !aside.has(it.kind) && hasRecipe(recipeOf(it)),
        haystack: `${it.title} @${it.account} ${own} ${it.caption || ""}`.toLowerCase(),
      };
    });
  }, [items, dashboard, canEdit]);

  const counts = useMemo(() => {
    const c = { all: 0, written: 0 };
    for (const r of rows) {
      c[r.kind] = (c[r.kind] || 0) + 1;
      if (!r.aside) c.all++;
      if (r.written) c.written++;
    }
    return c;
  }, [rows]);

  const groups = useMemo(() => tagGroups(dashboard, rows), [dashboard, rows]);
  const words = useMemo(() => query.toLowerCase().split(/[\s,]+/).filter(Boolean), [query]);
  // Everything but the tags, so the tag counts can follow the category and search
  const pool = useMemo(
    () =>
      rows
        .filter((r) => (kind === "all" ? !r.aside : r.kind === kind))
        .filter((r) => !onlyWritten || r.written)
        .filter((r) => words.every((w) => r.haystack.includes(w))),
    [rows, kind, onlyWritten, words]
  );
  const perTag = useMemo(() => tagCounts(pool, groups, picked), [pool, groups, picked]);
  const shown = useMemo(() => {
    const titleHit = (r) => (words.length && words.every((w) => r.title.toLowerCase().includes(w)) ? 1 : 0);
    return pool
      .filter((r) => fits(r, groups, picked))
      .sort((a, b) => titleHit(b) - titleHit(a) || SORTS[sort][1](a, b));
  }, [pool, groups, picked, words, sort]);

  const current = rows.find((r) => r.id === open) || null;

  // Opening a post from the list is a step the back button can undo. Going from one to the next isn't,
  // or you'd have to press back once for every post you looked at.
  const select = useCallback(
    (id) => navigate(`${HOME}/${dashboard.slug}${id ? `#${encodeURIComponent(id)}` : ""}`, { replace: Boolean(open) }),
    [dashboard.slug, open]
  );

  const toggleTag = (id) =>
    setPicked((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  // Clicking a tag on an open post: show everything with that tag
  const onlyTag = (id) => {
    setPicked(new Set([id]));
    setKind("all");
    setQuery("");
    if (pictures || !inWideWindow(list.current)) select("");
  };
  const clearAll = () => {
    setPicked(new Set());
    setKind("all");
    setQuery("");
    setOnlyWritten(false);
  };

  const onKeyDown = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const buttons = [...list.current.querySelectorAll("button[data-id]")];
    const next = buttons[buttons.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1)];
    if (!next) return;
    e.preventDefault();
    next.focus();
    if (inWideWindow(list.current)) select(next.dataset.id);
  };

  const importFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const posts = await readImport(file);
      if (!posts.length) throw new Error("No posts found in that file. Use the file Muse makes, or a .json list.");
      setMessage(`Adding ${posts.length} posts…`);
      const added = await api.addItems(dashboard.slug, posts, (pct) => setMessage(`Adding ${posts.length} posts… ${pct}%`));
      setItems((await api.getDashboard(dashboard.slug)).items);
      setMessage(added ? `Added ${added} new ${added === 1 ? "post" : "posts"}.` : "Everything in that file was already here.");
    } catch (err) {
      setMessage(err instanceof SyntaxError ? "That .json file couldn't be read." : err.message);
    }
  };

  const put = (item) => setItems((all) => (all.some((it) => it.id === item.id) ? all.map((it) => (it.id === item.id ? item : it)) : [item, ...all]));
  const askAi = async (id) => {
    setAiAt((now) => ({ ...now, [id]: "busy" }));
    try {
      put(await api.writeRecipe(dashboard.slug, id));
      setAiAt((now) => ({ ...now, [id]: "" }));
    } catch (e) {
      setAiAt((now) => ({ ...now, [id]: e.message }));
    }
  };
  const name = async (id) => {
    const item = await api.nameItem(dashboard.slug, id);
    put(item);
    return item;
  };
  // New posts get a proper name when their video arrives. The ones that missed it get theirs now, a few at a time
  const missed = canEdit ? items.filter((it) => it.guessed && aiAt[it.id] !== "busy").map((it) => it.id).slice(0, 10).join() : "";
  const tried = useRef(new Set());
  const swap = useRef();
  swap.current = (item) => setItems((all) => all.map((it) => (it.id === item.id ? item : it)));
  useEffect(() => {
    let stopped = false;
    (async () => {
      for (const id of missed.split(",").filter((one) => one && !tried.current.has(one))) {
        if (stopped) return;
        tried.current.add(id);
        try {
          swap.current(await api.nameItem(dashboard.slug, id));
        } catch (e) {
          if (e.status === 429 || e.status === 503) return; // no AI right now: they keep the name they have
        }
      }
    })();
    return () => {
      stopped = true;
    };
  }, [missed, api, dashboard.slug]);

  const addLink = async (link) => {
    const { item, already, needsAi } = await api.addLink(dashboard.slug, link);
    put(item);
    clearAll();
    setMessage(already ? "That one was already here." : "");
    select(item.id);
    if (needsAi && !already) askAi(item.id);
  };

  const save = async (change) => {
    const item = await api.editItem(dashboard.slug, current.id, change);
    setItems((all) => all.map((it) => (it.id === item.id ? item : it)));
  };
  const remove = async () => {
    await api.removeItem(dashboard.slug, current.id);
    setItems((all) => all.filter((it) => it.id !== current.id));
    select("");
  };

  const colorOf = (r) => dashboard.kinds.find((k) => k.id === r.kind)?.color;
  const factOf = (r) => (sort === "cal" ? r.cal && `${r.cal} cal` : r.protein ? `${r.protein}g protein` : r.cal && `${r.cal} cal`);
  const empty = !shown.length && (
    <li className="col-span-full grid justify-items-start gap-3 p-6 font-sans text-gray-700">
      {items.length === 0 ? (
        canEdit ? `Nothing here yet. Import the file Muse made from your ${dashboard.folder} folder, or add a link.` : "Nothing here yet."
      ) : (
        <>
          <p>No {many} match all of that.</p>
          <Button onClick={clearAll} className="font-mono">Clear search and filters</Button>
        </>
      )}
    </li>
  );

  const path = [
    { label: "jesal.zip", href: "/" },
    { label: "dashboards", href: HOME },
    { label: dashboard.slug, href: current ? `${HOME}/${dashboard.slug}` : undefined },
    ...(current ? [{ label: current.title, long: true }] : []),
  ];

  return (
    <Window id="dashboards" title={`dashboards/${dashboard.slug}`} tab={`${dashboard.title.toLowerCase()} · jesal.zip`} path={path}
      status={dashboard.recipe ? `${counts.written} of ${counts.all} written out` : `${counts.all} ${many}`}>
      <div className="grid h-full grid-cols-1 grid-rows-[auto_minmax(0,1fr)] @lg/window:grid-cols-[230px_clamp(290px,26cqw,360px)_minmax(0,1fr)] @lg/window:grid-rows-1">
        <aside className={`${current ? "hidden" : "flex"} gap-1 @lg/window:gap-0 overflow-x-auto border-b border-gray-200 bg-gray-100 p-2 @lg/window:flex @lg/window:flex-col @lg/window:overflow-y-auto @lg/window:overflow-x-hidden @lg/window:border-b-0 @lg/window:border-r @lg/window:p-3`} aria-label="Categories">
          <SideButton active={kind === "all"} onClick={() => setKind("all")} label={`All ${many}`} count={counts.all} />
          {dashboard.kinds.map((k, i) => (
            <div key={k.id} className={`shrink-0 ${k.aside && !dashboard.kinds[i - 1]?.aside ? "@lg/window:mt-2 @lg/window:border-t @lg/window:border-gray-300 @lg/window:pt-2" : ""}`}>
              <SideButton active={kind === k.id} onClick={() => setKind(k.id)} color={k.color} label={k.label} count={counts[k.id] || 0} />
            </div>
          ))}
          {groups.length > 0 && (
            <div className="mt-2 hidden border-t border-gray-300 px-1 pb-4 pt-2.5 @lg/window:block">
              <TagFilters groups={groups} picked={picked} counts={perTag} onToggle={toggleTag} />
            </div>
          )}
          {canEdit && (
            <button type="button" onClick={startAdding} className="flex shrink-0 items-center whitespace-nowrap rounded px-2.5 py-2 text-left text-sm text-gray-700 hover:bg-gray-200 @lg/window:mt-auto @lg/window:py-1">Add a link</button>
          )}
          {canEdit && <label className="flex shrink-0 cursor-pointer items-center whitespace-nowrap rounded px-2.5 py-2 text-sm text-gray-700 hover:bg-gray-200 focus-within:ring-2 focus-within:ring-blue-500 @lg/window:py-1">
            Import a file
            <input ref={picker} id="import" type="file" accept=".md,.txt,.json" onChange={importFile} className="sr-only" />
          </label>}
        </aside>

        <section className={`${current ? "hidden" : "flex"} min-h-0 flex-col border-gray-200 ${pictures ? "@lg/window:col-span-2" : "@lg/window:flex @lg/window:border-r"}`} aria-label={`List of ${many}`}>
          {adding && <AddLink one={one} onAdd={addLink} onClose={() => setAdding(false)} />}
          <div className={`grid shrink-0 grid-cols-1 gap-2 border-b border-gray-200 p-3 ${pictures ? "@lg/window:grid-cols-[minmax(0,1fr)_auto] @lg/window:gap-x-5 @lg/window:px-5" : ""}`}>
            <div className="flex gap-2">
              <Input id="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder={dashboard.recipe ? "Search names and ingredients" : `Search ${many}`} aria-label={`Search ${many}`}
                className="min-w-0 flex-1" />
              <div role="group" aria-label="View" className="flex shrink-0 overflow-hidden rounded border border-gray-400">
                <ViewButton on={!pictures} onClick={() => setView("list")} label="List" icon={LIST_ICON} />
                <ViewButton on={pictures} onClick={showPictures} label="Pictures" icon={PICTURES_ICON} />
              </div>
            </div>
            <div className={`flex items-center justify-between text-sm ${pictures ? "gap-5" : "gap-2"}`}>
              {dashboard.recipe && (
                <Check id="written" checked={onlyWritten} onChange={(e) => setOnlyWritten(e.target.checked)}>Written out</Check>
              )}
              <Select id="sort" className="min-w-0 shrink" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
                {Object.entries(SORTS).filter(([id]) => dashboard.recipe || id === "new" || id === "name").map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
              </Select>
            </div>
            {groups.length > 0 && (
              <Button look="second" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} className="text-left @lg/window:hidden">
                {showFilters ? "Hide tags" : "Filter by tag"}
              </Button>
            )}
            {showFilters && (
              <div className="max-h-[45cqh] overflow-y-auto @lg/window:hidden">
                <TagFilters groups={groups} picked={picked} counts={perTag} onToggle={toggleTag} />
              </div>
            )}
            {picked.size > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-small">
                <span className="mr-1">{shown.length} {shown.length === 1 ? one : many}</span>
                {[...picked].map((id) => (
                  <button key={id} type="button" onClick={() => toggleTag(id)} aria-label={`Remove filter ${tagLabel(dashboard, id)}`}
                    className="rounded-full bg-blue-600 px-2.5 py-1 text-white hover:bg-blue-700">
                    {tagLabel(dashboard, id)} ×
                  </button>
                ))}
                <Link onClick={() => setPicked(new Set())} className="px-1.5 py-1">Clear</Link>
              </div>
            )}
            {message && <p role="status" className="text-sm">{message}</p>}
            {making && (
              <p role="status" className="text-sm">
                {making.stuck ? "Some pictures couldn't be made. Open this view again later to finish them." : `Making pictures from your videos: ${making.done} of ${making.total}. Keep this open until it's done. It's only this once.`}
              </p>
            )}
          </div>
          {pictures && <Pictures items={shown} colorOf={colorOf} factOf={factOf} links={links} want={want} see={see} onOpen={select} label={`Pictures of ${many}`} empty={empty} />}
          <ul ref={list} hidden={pictures} onKeyDown={onKeyDown} className="min-h-0 flex-1 overflow-y-auto">
            {shown.map((r) => {
              const active = r.id === current?.id;
              const fact = factOf(r);
              return (
                <li key={r.id} className="[contain-intrinsic-size:auto_60px] [content-visibility:auto]">
                  <button type="button" data-id={r.id} onClick={() => select(r.id)} aria-current={active || undefined}
                    className={`flex w-full items-start gap-3 border-b border-gray-100 px-3 py-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${active ? "bg-blue-600 text-white" : "hover:bg-gray-100"}`}>
                    <Dot color={colorOf(r)} className="mt-1.5" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] leading-snug">{r.title}</span>
                      <span className={`mt-0.5 flex justify-between gap-3 text-small ${active ? "text-white" : "text-gray-600"}`}>
                        <span className="truncate">{r.account ? `@${r.account}` : ""}</span>
                        {fact && <span className="shrink-0 tabular-nums">{fact}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {empty}
          </ul>
        </section>

        <section className={`${current ? "block" : "hidden"} row-span-2 min-h-0 @lg/window:row-span-1 ${pictures ? "@lg/window:col-span-2" : "@lg/window:block"}`}>
          {current ? (
            <Item key={current.id} item={current} dashboard={dashboard} canEdit={canEdit} ai={aiAt[current.id]} onAskAi={() => askAi(current.id)} getVideo={(id) => api.getVideo(dashboard.slug, id)} grams={grams} setGrams={setGrams} groups={groups} onTag={onlyTag} onSave={save} onName={() => name(current.id)} onRemove={remove} onBack={() => select("")} from={pictures ? "pictures" : "list"} />
          ) : (
            <div className="grid h-full place-content-center p-8 text-center">
              <BigTitle className="text-[clamp(2rem,4vw,3.5rem)]">{dashboard.title}</BigTitle>
              <p className="mt-4 font-sans text-gray-700">Pick a {one} from the list.</p>
            </div>
          )}
        </section>
      </div>
    </Window>
  );
};

export default Dashboard;
