import { useEffect, useMemo, useRef, useState } from "react";
import { hasRecipe, recipeOf } from "./recipe";
import { parseCaption } from "./parse";
import RecipeEditor from "./RecipeEditor";
import { readDraft } from "./drafts";
import { toGrams } from "./grams";
import { tint } from "./colors";
import { Chip } from "./Tags";
import { tagLabel } from "./filters";
import { MAX_TAG } from "./templates";
import { useIsFront } from "../desktop/windows";
import "./insta.css";

const URL_RE = /(https?:\/\/[^\s)]+)/g;
const linked = (text) =>
  text.split(URL_RE).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="break-all text-blue-700 underline">{part}</a>
    ) : (
      part
    )
  );

const Ingredient = ({ line, grams }) => {
  const [done, setDone] = useState(false);
  const converted = grams ? toGrams(line) : null;
  return (
    <li>
      <label className={`flex cursor-pointer gap-3 py-1.5 ${done ? "text-gray-400 line-through" : ""}`}>
        <input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-gray-800" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {converted ? converted.text : line}
          {converted && <span className="text-sm text-gray-600"> ({converted.was})</span>}
        </span>
      </label>
    </li>
  );
};

// Your own copy: plays even if the reel is taken down, and has a real scrub bar
const SavedVideo = ({ item, getVideo }) => {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const video = useRef(null);
  const retried = useRef(false);
  const load = useRef(getVideo);
  const front = useIsFront("insta");

  // Don't keep playing in a window you've left
  useEffect(() => {
    if (!front) video.current?.pause();
  }, [front]);

  useEffect(() => {
    let gone = false;
    load.current(item.id).then((u) => !gone && setUrl(u), (e) => !gone && setError(e.message));
    return () => {
      gone = true;
    };
  }, [item.id]);

  // The link lasts a few hours. If the page was open longer, get a new one and carry on from there
  const onError = async () => {
    if (retried.current) return setError("This video didn't load. Reload the page to try again.");
    retried.current = true;
    const at = video.current?.currentTime || 0;
    try {
      const fresh = await load.current(item.id);
      setUrl(fresh);
      if (video.current) video.current.onloadedmetadata = () => (video.current.currentTime = at);
    } catch (e) {
      setError(e.message);
    }
    return undefined;
  };

  if (error) return <p role="alert" className="rounded bg-gray-100 p-3 font-sans text-sm">{error}</p>;
  // "#t=0.1" makes phones show the first frame instead of an empty box
  return (
    <video ref={video} src={url ? `${url}#t=0.1` : undefined} onError={url ? onError : undefined} controls playsInline preload="metadata"
      aria-label={`Video: ${item.title}`} className="insta-frame block w-full rounded-lg bg-black" />
  );
};

const Player = ({ item, getVideo }) => {
  const front = useIsFront("insta");
  if (!item.link) return <p className="font-sans text-sm text-gray-700">Instagram gave no link for this one, so there&apos;s no video.</p>;
  return (
    <div>
      {item.video ? (
        <SavedVideo item={item} getVideo={getVideo} />
      ) : front ? (
        <iframe
          key={item.id}
          src={`${item.link}embed/`}
          title={`Instagram video: ${item.title}`}
          allow="encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          className="h-[600px] w-full rounded-lg border border-gray-200 bg-gray-100"
        />
      ) : (
        <div className="h-[600px] w-full rounded-lg bg-gray-100" /> // Instagram's player can't be paused from here, only taken away
      )}
      <a href={item.link} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block py-1.5 text-sm text-gray-700 underline hover:text-gray-900">
        Open on Instagram
      </a>
    </div>
  );
};

const EditForm = ({ item, dashboard, groups, onSave, onRemove, onClose }) => {
  const [title, setTitle] = useState(item.title);
  const [kind, setKind] = useState(item.kind);
  const [tags, setTags] = useState(item.tags);
  const [own, setOwn] = useState("");
  const [sure, setSure] = useState(false);
  const [error, setError] = useState("");
  const toggle = (id) => setTags((now) => (now.includes(id) ? now.filter((t) => t !== id) : [...now, id]));
  // "chicken" typed by hand is the Chicken tag, not a second one
  const addOwn = () => {
    const name = own.trim().replace(/\s+/g, " ");
    if (!name) return tags;
    const match = groups.flatMap((g) => g.tags).find((t) => [t.id, t.label].some((x) => x.toLowerCase() === name.toLowerCase()));
    const id = match?.id || tags.find((t) => t.toLowerCase() === name.toLowerCase()) || name;
    const next = tags.includes(id) ? tags : [...tags, id];
    setTags(next);
    setOwn("");
    return next;
  };
  const listed = new Set(groups.flatMap((g) => g.tags).map((t) => t.id));
  const extra = tags.filter((t) => !listed.has(t));
  const run = (fn) => async (e) => {
    e.preventDefault();
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={run(async () => { await onSave({ title, kind, tags: addOwn() }); onClose(); })} className="mt-4 grid max-w-xl gap-3 rounded bg-white p-4 text-sm">
      <label className="grid gap-1">
        Name
        <input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="rounded border border-gray-400 px-2 py-1.5 text-base" />
      </label>
      <label className="grid gap-1">
        Category
        <select id="edit-kind" value={kind} onChange={(e) => setKind(e.target.value)} className="rounded border border-gray-400 bg-white px-2 py-1.5 text-base">
          {dashboard.kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </label>
      <fieldset>
        <legend className="mb-1.5">Tags</legend>
        <div className="flex flex-wrap gap-1.5">
          {groups.flatMap((g) => g.tags).map((t) => <Chip key={t.id} on={tags.includes(t.id)} onClick={() => toggle(t.id)}>{t.label}</Chip>)}
          {extra.map((t) => <Chip key={t} on onClick={() => toggle(t)}>{t}</Chip>)}
        </div>
        <div className="mt-2.5 flex gap-2">
          <input id="own-tag" value={own} onChange={(e) => setOwn(e.target.value)} maxLength={MAX_TAG} placeholder="Your own tag, like date night" aria-label="Your own tag"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOwn(); } }}
            className="w-full rounded border border-gray-400 px-2 py-1.5 text-base placeholder:text-gray-600" />
          <button type="button" onClick={addOwn} disabled={!own.trim()} className="shrink-0 rounded border border-gray-400 px-3 py-1.5 hover:bg-gray-100 disabled:opacity-40">Add tag</button>
        </div>
      </fieldset>
      {error && <p className="text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!title.trim()} className="rounded bg-gray-800 px-3 py-1.5 text-white hover:bg-gray-700 disabled:opacity-40">Save</button>
        <button type="button" onClick={onClose} className="rounded border border-gray-400 px-3 py-1.5 hover:bg-gray-100">Cancel</button>
        <button type="button" onClick={sure ? run(onRemove) : () => setSure(true)} className="ml-auto rounded px-3 py-1.5 text-red-700 hover:bg-gray-100">
          {sure ? "Remove it for good?" : "Remove from dashboard"}
        </button>
      </div>
    </form>
  );
};

// One saved post, opened: name, video, and the recipe when the caption has one
const Item = ({ item, dashboard, groups, getVideo, grams, setGrams, onTag, onSave, onRemove, onBack }) => {
  const [tab, setTab] = useState("recipe"); // narrow windows show one side at a time
  const [editing, setEditing] = useState(false);
  const [writing, setWriting] = useState(() => Boolean(readDraft(dashboard.slug, item.id))); // editing the recipe itself
  const kind = dashboard.kinds.find((k) => k.id === item.kind) || dashboard.kinds[0];
  // On a phone, move the title out of the way so the whole player fits on screen
  const openTab = (id, button) => {
    const pane = button.closest("article");
    setTab(id);
    if (id === "video") requestAnimationFrame(() => pane.scrollTo({ top: pane.querySelector("header").offsetHeight }));
  };
  const canWrite = dashboard.recipe && (!kind.aside || Boolean(item.recipe));
  const recipe = useMemo(() => (canWrite ? recipeOf(item) : { ingredients: [], steps: [] }), [item, canWrite]);
  const written = hasRecipe(recipe);
  const convertible = recipe.ingredients.some((g) => g.items.some((line) => toGrams(line)));
  const facts = [item.cal && `${item.cal} calories`, item.protein && `${item.protein} g protein`].filter(Boolean);

  return (
    <article className="insta-item h-full overflow-y-auto" aria-label={item.title}>
      <header className="px-4 pb-5 pt-3 sm:px-6" style={{ background: tint(kind.color) }}>
        <div className="flex items-center justify-between gap-2 text-sm">
          <button type="button" onClick={onBack} className="-ml-2 rounded px-2 py-2 hover:bg-white/60 lg:hidden">‹ Back to list</button>
          <span className="hidden lg:block">{kind.label}{item.recipe ? ", your version" : ""}</span>
          <button type="button" onClick={() => setEditing(!editing)} aria-expanded={editing} className="-mr-2 rounded px-2 py-2 hover:bg-white/60">Edit</button>
        </div>
        <h2 className="mt-1 font-title uppercase leading-[1.05] [overflow-wrap:break-word] [text-wrap:balance]">{item.title}</h2>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {item.account && (
            <a href={`https://www.instagram.com/${item.account}/`} target="_blank" rel="noopener noreferrer" className="underline">@{item.account}</a>
          )}
          {facts.map((f) => <span key={f}>{f}</span>)}
        </p>
        {!editing && (dashboard.tags?.length > 0 || item.tags.length > 0) && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {item.tags.map((t) => (
              <button key={t} type="button" onClick={() => onTag(t)} title={`Show everything tagged ${tagLabel(dashboard, t)}`}
                className="rounded-full bg-white/70 px-2.5 py-1 text-[13px] leading-5 hover:bg-white">
                {tagLabel(dashboard, t)}
              </button>
            ))}
            <button type="button" onClick={() => setEditing(true)} className="rounded-full border border-dashed border-gray-700 px-2.5 py-1 text-[13px] leading-5 hover:bg-white/60">
              {item.tags.length ? "Change tags" : "Add tags"}
            </button>
          </div>
        )}
        {editing && <EditForm key={item.id} item={item} dashboard={dashboard} groups={groups} onSave={onSave} onRemove={onRemove} onClose={() => setEditing(false)} />}
      </header>

      <div className="insta-tabs sticky top-0 z-10 flex border-b border-gray-200 bg-white text-sm" role="tablist">
        {[["recipe", written || writing ? "Recipe" : "Caption"], ["video", "Video"]].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={(e) => openTab(id, e.currentTarget)}
            className={`flex-1 py-3 ${tab === id ? "border-b-2 border-gray-800 font-bold" : "text-gray-700"}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="insta-cols grid gap-8 p-4 sm:p-6">
        <div className="insta-side min-w-0" data-off={tab === "recipe" ? undefined : ""}>
          {writing && canWrite && (
            <RecipeEditor slug={dashboard.slug} id={item.id} recipe={recipe} onSave={onSave} onClose={() => setWriting(false)}
              canReset={Boolean(item.recipe) && hasRecipe(parseCaption(item.caption))} />
          )}
          {!(writing && canWrite) && (
            <>
              {recipe.ingredients.length > 0 && (
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-bold">Ingredients</h3>
                    {convertible && (
                      <label className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                        <input id="grams" type="checkbox" checked={grams} onChange={(e) => setGrams(e.target.checked)} className="h-4 w-4 accent-gray-800" />
                        Cups and pounds in grams
                      </label>
                    )}
                  </div>
                  <div className="mt-1 font-sans">
                    {recipe.ingredients.map((g, i) => (
                      <div key={i} className="mt-2">
                        {g.group && <h4 className="font-bold">{g.group}</h4>}
                        <ul>{g.items.map((line, n) => <Ingredient key={n} line={line} grams={grams} />)}</ul>
                      </div>
                    ))}
                  </div>
                  {convertible && grams && <p className="mt-2 font-sans text-sm text-gray-600">Grams are estimates from standard cup weights. The original measure is in brackets.</p>}
                </section>
              )}
              {recipe.steps.length > 0 && (
                <section className="mt-7">
                  <h3 className="text-lg font-bold">Steps</h3>
                  <ol className="mt-2 grid max-w-prose gap-3 font-sans leading-relaxed">
                    {recipe.steps.map((s, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="w-6 shrink-0 text-right font-mono font-bold">{i + 1}</span>
                        <span className="min-w-0 [overflow-wrap:anywhere]">{linked(s)}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              {written && !recipe.steps.length && <p className="mt-6 font-sans text-gray-700">No steps yet. The caption doesn&apos;t list any, so they&apos;re in the video.</p>}
              {written && <button type="button" onClick={() => setWriting(true)} className="mt-7 rounded border border-gray-400 px-3 py-1.5 text-sm hover:bg-gray-100">Edit ingredients and steps</button>}
              {canWrite && !written && (
                <div className="grid justify-items-start gap-3 rounded bg-gray-100 p-4 font-sans">
                  <p>This one isn&apos;t written out yet: the caption has no ingredient list.</p>
                  <button type="button" onClick={() => setWriting(true)} className="rounded bg-gray-800 px-4 py-2 font-mono text-sm text-white hover:bg-gray-700">Write the recipe</button>
                </div>
              )}
            </>
          )}
          {written ? (
            <details className="mt-7 border-t border-gray-200 pt-3 font-sans">
              <summary className="cursor-pointer py-1 font-mono text-sm">Original caption</summary>
              <p className="mt-2 max-w-prose whitespace-pre-wrap text-gray-800 [overflow-wrap:anywhere]">{linked(item.caption)}</p>
            </details>
          ) : (
            <p className="mt-4 max-w-prose whitespace-pre-wrap font-sans leading-relaxed [overflow-wrap:anywhere]">{item.caption ? linked(item.caption) : "This post has no caption."}</p>
          )}
        </div>
        <div className="insta-side insta-video" data-off={tab === "video" ? undefined : ""}>
          <Player item={item} getVideo={getVideo} />
        </div>
      </div>
    </article>
  );
};

export default Item;
