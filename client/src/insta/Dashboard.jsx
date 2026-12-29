import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Finder from "./Finder";
import Item from "./Item";
import { dot } from "./colors";
import { parseMacros, parseMuseExport } from "./parse";
import { hasRecipe, ingredientsToText, recipeOf } from "./recipe";
import { autoTags } from "./templates";
import { TagFilters } from "./Tags";
import { fits, tagCounts, tagGroups, tagLabel } from "./filters";

const SORTS = {
  new: ["Newest saved", (a, b) => b.at - a.at],
  protein: ["Most protein", (a, b) => (b.protein || 0) - (a.protein || 0)],
  cal: ["Fewest calories", (a, b) => (a.cal || 1e9) - (b.cal || 1e9)],
  name: ["Name", (a, b) => a.title.localeCompare(b.title)],
};

const readGrams = () => {
  try {
    return localStorage.getItem("insta:grams") !== "off";
  } catch {
    return true;
  }
};

const openId = () => decodeURIComponent(window.location.hash.slice(1));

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
    className={`flex shrink-0 items-center gap-2 rounded px-2.5 py-2 text-left text-sm lg:w-full lg:py-1 ${active ? "bg-blue-600 text-white" : "hover:bg-gray-200"}`}>
    {color && <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/70" style={{ background: dot(color) }} />}
    <span className="flex-1 whitespace-nowrap lg:whitespace-normal">{label}</span>
    <span className={`tabular-nums ${active ? "text-white" : "text-gray-600"}`}>{count}</span>
  </button>
);

// One dashboard: categories, list, open post. Everything specific to it comes from `dashboard`.
const Dashboard = ({ dashboard, items: loaded, api, embed = true, background = true, root = "/", home = "/insta-dashboards" }) => {
  const [items, setItems] = useState(loaded);
  const [kind, setKind] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("new");
  const [onlyWritten, setOnlyWritten] = useState(false);
  const [picked, setPicked] = useState(() => new Set()); // tags being filtered by
  const [showFilters, setShowFilters] = useState(false); // phones: the tags sit behind a button
  const [open, setOpen] = useState(openId);
  const [grams, setGramsState] = useState(readGrams);
  const [message, setMessage] = useState("");
  const list = useRef(null);
  const [one, many] = dashboard.item;

  useEffect(() => {
    const onHash = () => setOpen(openId());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const setGrams = (on) => {
    setGramsState(on);
    try {
      localStorage.setItem("insta:grams", on ? "on" : "off");
    } catch {
      // Private browsing: the choice just isn't remembered
    }
  };

  const rows = useMemo(() => {
    const aside = new Set(dashboard.kinds.filter((k) => k.aside).map((k) => k.id));
    return items.map((it) => {
      const numbers = dashboard.recipe ? parseMacros(it.caption) : {};
      const own = it.recipe ? `${ingredientsToText(it.recipe.ingredients)} ${it.recipe.steps.join(" ")}` : "";
      return {
        ...it,
        ...numbers,
        aside: aside.has(it.kind),
        tags: it.tags || autoTags(dashboard, it, numbers),
        written: dashboard.recipe && !aside.has(it.kind) && hasRecipe(recipeOf(it)),
        haystack: `${it.title} @${it.account} ${own} ${it.caption}`.toLowerCase(),
      };
    });
  }, [items, dashboard]);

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

  const select = useCallback((id) => {
    setOpen(id);
    window.history.replaceState(null, "", id ? `#${id}` : window.location.pathname + window.location.search);
  }, []);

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
    if (!window.matchMedia("(min-width: 1024px)").matches) select("");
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
    if (window.matchMedia("(min-width: 1024px)").matches) select(next.dataset.id);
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

  const save = async (change) => {
    const item = await api.editItem(dashboard.slug, current.id, change);
    setItems((all) => all.map((it) => (it.id === item.id ? item : it)));
  };
  const remove = async () => {
    await api.removeItem(dashboard.slug, current.id);
    setItems((all) => all.filter((it) => it.id !== current.id));
    select("");
  };

  const path = [
    { label: "jesal.zip", href: root },
    { label: "insta-dashboards", href: home },
    { label: dashboard.slug },
    ...(current ? [{ label: current.title }] : []),
  ];

  return (
    <Finder title={`insta-dashboards/${dashboard.slug}`} path={path} background={background}
      status={dashboard.recipe ? `${counts.written} of ${counts.all} written out` : `${counts.all} ${many}`}>
      <div className="grid h-full grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[230px_minmax(300px,360px)_minmax(0,1fr)] lg:grid-rows-1">
        <aside className={`${current ? "hidden" : "flex"} gap-1 lg:gap-0 overflow-x-auto border-b border-gray-200 bg-gray-100 p-2 lg:flex lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:border-b-0 lg:border-r lg:p-3`} aria-label="Categories">
          <SideButton active={kind === "all"} onClick={() => setKind("all")} label={`All ${many}`} count={counts.all} />
          {dashboard.kinds.map((k, i) => (
            <div key={k.id} className={`shrink-0 ${k.aside && !dashboard.kinds[i - 1]?.aside ? "lg:mt-2 lg:border-t lg:border-gray-300 lg:pt-2" : ""}`}>
              <SideButton active={kind === k.id} onClick={() => setKind(k.id)} color={k.color} label={k.label} count={counts[k.id] || 0} />
            </div>
          ))}
          {groups.length > 0 && (
            <div className="mt-2 hidden border-t border-gray-300 px-1 pb-4 pt-2.5 lg:block">
              <TagFilters groups={groups} picked={picked} counts={perTag} onToggle={toggleTag} />
            </div>
          )}
          <label className="flex shrink-0 cursor-pointer items-center whitespace-nowrap rounded px-2.5 py-2 text-sm text-gray-700 hover:bg-gray-200 focus-within:ring-2 focus-within:ring-blue-500 lg:mt-auto">
            Import a file
            <input id="import" type="file" accept=".md,.txt,.json" onChange={importFile} className="sr-only" />
          </label>
        </aside>

        <section className={`${current ? "hidden" : "flex"} min-h-0 flex-col border-gray-200 lg:flex lg:border-r`} aria-label={`List of ${many}`}>
          <div className="grid shrink-0 gap-2 border-b border-gray-200 p-3">
            <input id="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={dashboard.recipe ? "Search names and ingredients" : `Search ${many}`} aria-label={`Search ${many}`}
              className="w-full rounded border border-gray-300 px-3 py-2 text-base placeholder:text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 lg:text-sm" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              {dashboard.recipe && (
                <label className="flex cursor-pointer items-center gap-2 py-1">
                  <input id="written" type="checkbox" checked={onlyWritten} onChange={(e) => setOnlyWritten(e.target.checked)} className="h-4 w-4 accent-gray-800" />
                  Written out
                </label>
              )}
              <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="rounded border border-gray-300 bg-white px-2 py-1.5">
                {Object.entries(SORTS).filter(([id]) => dashboard.recipe || id === "new" || id === "name").map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
            {groups.length > 0 && (
              <button type="button" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}
                className="rounded border border-gray-300 px-3 py-2 text-left text-sm hover:border-gray-800 lg:hidden">
                {showFilters ? "Hide tags" : "Filter by tag"}
              </button>
            )}
            {showFilters && (
              <div className="max-h-[45vh] overflow-y-auto lg:hidden">
                <TagFilters groups={groups} picked={picked} counts={perTag} onToggle={toggleTag} />
              </div>
            )}
            {picked.size > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
                <span className="mr-1">{shown.length} {shown.length === 1 ? one : many}</span>
                {[...picked].map((id) => (
                  <button key={id} type="button" onClick={() => toggleTag(id)} aria-label={`Remove filter ${tagLabel(dashboard, id)}`}
                    className="rounded-full bg-blue-600 px-2.5 py-1 text-white hover:bg-blue-700">
                    {tagLabel(dashboard, id)} ×
                  </button>
                ))}
                <button type="button" onClick={() => setPicked(new Set())} className="px-1.5 py-1 underline">Clear</button>
              </div>
            )}
            {message && <p role="status" className="text-sm">{message}</p>}
          </div>
          <ul ref={list} onKeyDown={onKeyDown} className="min-h-0 flex-1 overflow-y-auto">
            {shown.map((r) => {
              const active = r.id === current?.id;
              const fact = sort === "cal" ? r.cal && `${r.cal} cal` : r.protein ? `${r.protein}g protein` : r.cal && `${r.cal} cal`;
              return (
                <li key={r.id} className="[contain-intrinsic-size:auto_60px] [content-visibility:auto]">
                  <button type="button" data-id={r.id} onClick={() => select(r.id)} aria-current={active || undefined}
                    className={`flex w-full items-start gap-3 border-b border-gray-100 px-3 py-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${active ? "bg-blue-600 text-white" : "hover:bg-gray-100"}`}>
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/70" style={{ background: dot(dashboard.kinds.find((k) => k.id === r.kind)?.color) }} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] leading-snug">{r.title}</span>
                      <span className={`mt-0.5 flex justify-between gap-3 text-[13px] ${active ? "text-white" : "text-gray-600"}`}>
                        <span className="truncate">@{r.account}</span>
                        {fact && <span className="shrink-0 tabular-nums">{fact}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {!shown.length && (
              <li className="grid justify-items-start gap-3 p-6 font-sans text-gray-700">
                {items.length === 0 ? (
                  `Nothing here yet. Import the file Muse made from your ${dashboard.folder} folder to fill this in.`
                ) : (
                  <>
                    <p>No {many} match all of that.</p>
                    <button type="button" onClick={clearAll} className="rounded bg-gray-800 px-3 py-1.5 font-mono text-sm text-white hover:bg-gray-700">Clear search and filters</button>
                  </>
                )}
              </li>
            )}
          </ul>
        </section>

        <section className={`${current ? "block" : "hidden"} row-span-2 min-h-0 lg:row-span-1 lg:block`}>
          {current ? (
            <Item key={current.id} item={current} dashboard={dashboard} embed={embed} getVideo={(id) => api.getVideo(dashboard.slug, id)} grams={grams} setGrams={setGrams} groups={groups} onTag={onlyTag} onSave={save} onRemove={remove} onBack={() => select("")} />
          ) : (
            <div className="grid h-full place-content-center p-8 text-center">
              <p className="font-title text-[clamp(2rem,4vw,3.5rem)] uppercase leading-none">{dashboard.title}</p>
              <p className="mt-4 font-sans text-gray-700">Pick a {one} from the list.</p>
            </div>
          )}
        </section>
      </div>
    </Finder>
  );
};

export default Dashboard;
