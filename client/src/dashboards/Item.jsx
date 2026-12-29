import { useEffect, useMemo, useRef, useState } from "react";
import { hasRecipe, recipeOf } from "./recipe";
import { parseCaption } from "./parse";
import RecipeEditor from "./RecipeEditor";
import { readDraft } from "./drafts";
import { toGrams } from "./grams";
import Button from "../ui/Button";
import Link from "../ui/Link";
import Message from "../ui/Message";
import { Chip } from "../ui/Tag";
import { BigTitle, Heading } from "../ui/Title";
import { tint } from "../ui/colors";
import { Check, Field, Input, Select } from "../ui/fields";
import { tagLabel } from "./filters";
import { isWide, isYouTube, sourceOf } from "./source";
import { MAX_TAG } from "./templates";
import { useIsFront } from "../desktop/windows";
import "./post.css";

const URL_RE = /(https?:\/\/[^\s)]+)/g;
const linked = (text) =>
  text.split(URL_RE).map((part, i) =>
    i % 2 ? (
      <Link key={i} href={part} className="break-all">{part}</Link>
    ) : (
      part
    )
  );

const Ingredient = ({ line, grams }) => {
  const [done, setDone] = useState(false);
  const converted = grams ? toGrams(line) : null;
  return (
    <li>
      <label className={`flex cursor-pointer gap-3 py-1.5 ${done ? "text-gray-600 line-through" : ""}`}>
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
  const front = useIsFront("dashboards");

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
      aria-label={`Video: ${item.title}`} className="post-frame block w-full rounded-lg bg-black" />
  );
};

const Player = ({ item, getVideo }) => {
  const front = useIsFront("dashboards");
  const { name, embed } = sourceOf(item);
  // YouTube videos are the shape of the video. Instagram's player has a post around it
  const shape = isWide(item) ? "aspect-video" : isYouTube(item) ? "post-frame" : "h-[600px]";
  if (!item.link) return <p className="font-sans text-sm text-gray-700">{name} gave no link for this one, so there&apos;s no video.</p>;
  return (
    <div>
      {item.video ? (
        <SavedVideo item={item} getVideo={getVideo} />
      ) : front ? (
        <iframe
          key={item.id}
          src={embed(item)}
          title={`${name} video: ${item.title}`}
          allow="encrypted-media; fullscreen; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
          className={`${shape} w-full rounded-lg border border-gray-200 bg-gray-100`}
        />
      ) : (
        <div className={`${shape} w-full rounded-lg bg-gray-100`} /> // Their player can't be paused from here, only taken away
      )}
      <Link href={item.link} className="mt-1 inline-block py-1.5 text-sm">Open on {name}</Link>
    </div>
  );
};

const EditForm = ({ item, dashboard, groups, onSave, onName, onRemove, onClose }) => {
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
  const [naming, setNaming] = useState(false);
  const nameIt = async () => {
    setNaming(true);
    try {
      const named = await onName();
      setTitle(named.title);
      setKind(named.kind);
    } finally {
      setNaming(false);
    }
  };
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
      <Field label="Name">
        <Input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
      </Field>
      <div className="-mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button look="second" onClick={run(nameIt)} disabled={naming}>{naming ? "Looking at it…" : "Have AI name it"}</Button>
        <span className="font-sans text-gray-700">Picks a name and category from the {isYouTube(item) ? "description" : "caption and video"}.</span>
      </div>
      <Field label="Category">
        <Select id="edit-kind" value={kind} onChange={(e) => setKind(e.target.value)}>
          {dashboard.kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </Select>
      </Field>
      <fieldset>
        <legend className="mb-1.5">Tags</legend>
        <div className="flex flex-wrap gap-1.5">
          {groups.flatMap((g) => g.tags).map((t) => <Chip key={t.id} on={tags.includes(t.id)} onClick={() => toggle(t.id)}>{t.label}</Chip>)}
          {extra.map((t) => <Chip key={t} on onClick={() => toggle(t)}>{t}</Chip>)}
        </div>
        <div className="mt-2.5 flex gap-2">
          <Input id="own-tag" value={own} onChange={(e) => setOwn(e.target.value)} maxLength={MAX_TAG} placeholder="Your own tag, like date night" aria-label="Your own tag"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOwn(); } }}
            className="w-full" />
          <Button look="second" onClick={addOwn} disabled={!own.trim()} className="shrink-0">Add tag</Button>
        </div>
      </fieldset>
      {error && <p role="alert" className="font-sans text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!title.trim()}>Save</Button>
        <Button look="second" onClick={onClose}>Cancel</Button>
        <Button look="danger" onClick={sure ? run(onRemove) : () => setSure(true)} className="ml-auto">
          {sure ? "Remove it for good?" : "Remove from dashboard"}
        </Button>
      </div>
    </form>
  );
};

const notWritten = (item) => {
  if (item.waiting) return "Instagram doesn't let the site read this post, so only the link is saved. Watch the video and write the recipe, or give it a name with Edit.";
  return `This one isn't written out yet: the ${isYouTube(item) ? "description" : "caption"} has no ingredient list.`;
};

// Copies the address of this post. Whoever opens it sees it right away, and its name shows when you send it
const CopyLink = ({ slug, id }) => {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    const link = `${window.location.origin}/dashboards/${slug}/${id}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      window.prompt("Copy this link:", link); // the browser didn't allow it
    }
  };
  return <button type="button" onClick={copy} aria-live="polite" className="rounded px-2 py-2 hover:bg-white/60">{copied ? "Copied" : "Copy link"}</button>;
};

// One saved post, opened: name, video, and the recipe when the caption has one
// ai: "busy" while AI watches the video, or what went wrong
const Item = ({ item, dashboard, canEdit, ai, onAskAi, onName, groups, getVideo, grams, setGrams, onTag, onSave, onRemove, onBack, from = "list" }) => {
  const [tab, setTab] = useState("recipe"); // narrow windows show one side at a time
  const [editing, setEditing] = useState(false);
  const [writing, setWriting] = useState(() => canEdit && Boolean(readDraft(dashboard.slug, item.id))); // editing the recipe itself
  const kind = dashboard.kinds.find((k) => k.id === item.kind) || dashboard.kinds[0];
  // On a phone, move the title out of the way so the whole player fits on screen
  const openTab = (id, button) => {
    const pane = button.closest("article");
    setTab(id);
    if (id === "video") requestAnimationFrame(() => pane.scrollTo({ top: pane.querySelector("header").offsetHeight }));
  };
  const hasOne = dashboard.recipe && (!kind.aside || Boolean(item.recipe));
  const canWrite = hasOne && canEdit;
  const recipe = useMemo(() => (hasOne ? recipeOf(item) : { ingredients: [], steps: [] }), [item, hasOne]);
  const written = hasRecipe(recipe);
  const convertible = recipe.ingredients.some((g) => g.items.some((line) => toGrams(line)));
  const facts = [item.cal && `${item.cal} calories`, item.protein && `${item.protein} g protein`].filter(Boolean);

  return (
    <article className="post-item h-full overflow-y-auto" aria-label={item.title}>
      <header className="px-4 pb-5 pt-3 @sm/window:px-6" style={{ background: tint(kind.color) }}>
        <div className="flex items-center justify-between gap-2 text-sm">
          <button type="button" onClick={onBack} className={`-ml-2 rounded px-2 py-2 hover:bg-white/60 ${from === "list" ? "@lg/window:hidden" : ""}`}>‹ Back to {from}</button>
          <span className="hidden @lg/window:block">{kind.label}{canEdit && item.recipe && !item.ai ? ", your version" : ""}</span>
          <span className="-mr-2 flex gap-1">
            <CopyLink slug={dashboard.slug} id={item.id} />
            {canEdit && <button type="button" onClick={() => setEditing(!editing)} aria-expanded={editing} className="rounded px-2 py-2 hover:bg-white/60">Edit</button>}
          </span>
        </div>
        <BigTitle className="mt-1">{item.title}</BigTitle>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm empty:hidden">
          {item.account && (
            <Link href={sourceOf(item).creator(item)}>@{item.account}</Link>
          )}
          {facts.map((f) => <span key={f}>{f}</span>)}
        </p>
        {!editing && (item.tags.length > 0 || (canEdit && dashboard.tags?.length > 0)) && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {item.tags.map((t) => (
              <button key={t} type="button" onClick={() => onTag(t)} title={`Show everything tagged ${tagLabel(dashboard, t)}`}
                className="rounded-full bg-white/70 px-2.5 py-1 text-small hover:bg-white">
                {tagLabel(dashboard, t)}
              </button>
            ))}
            {canEdit && (
              <button type="button" onClick={() => setEditing(true)} className="rounded-full border border-dashed border-gray-700 px-2.5 py-1 text-small hover:bg-white/60">
                {item.tags.length ? "Change tags" : "Add tags"}
              </button>
            )}
          </div>
        )}
        {editing && <EditForm key={item.id} item={item} dashboard={dashboard} groups={groups} onSave={onSave} onName={onName} onRemove={onRemove} onClose={() => setEditing(false)} />}
      </header>

      <div className="post-tabs sticky top-0 z-10 flex border-b border-gray-200 bg-white text-sm" role="tablist">
        {[["recipe", written || writing || !canEdit || !item.caption || ai ? "Recipe" : isYouTube(item) ? "Description" : "Caption"], ["video", "Video"]].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={(e) => openTab(id, e.currentTarget)}
            className={`flex-1 py-3 ${tab === id ? "border-b-2 border-gray-800 font-bold" : "text-gray-700"}`}>
            {label}
          </button>
        ))}
      </div>

      <div className={`post-cols grid gap-8 p-4 @sm/window:p-6 ${isWide(item) ? "post-wide" : ""}`}>
        <div className="post-side min-w-0" data-off={tab === "recipe" ? undefined : ""}>
          {writing && canWrite && (
            <RecipeEditor slug={dashboard.slug} id={item.id} recipe={recipe} onSave={onSave} onClose={() => setWriting(false)}
              canReset={Boolean(item.recipe) && hasRecipe(parseCaption(item.caption))} />
          )}
          {!(writing && canWrite) && (
            <>
              {item.ai && (
                <div className="mb-5"><Message>AI wrote this from the video. Check it before you cook, amounts and times above all.</Message></div>
              )}
              {recipe.ingredients.length > 0 && (
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Heading>Ingredients</Heading>
                    {convertible && (
                      <Check id="grams" checked={grams} onChange={(e) => setGrams(e.target.checked)}>Cups and pounds in grams</Check>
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
                  <Heading>Steps</Heading>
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
              {written && !recipe.steps.length && <p className="mt-6 font-sans text-gray-700">No steps yet. They&apos;re in the video.</p>}
              {written && canEdit && <Button look="second" onClick={() => setWriting(true)} className="mt-7">Edit ingredients and steps</Button>}
              {canWrite && !written && (
                <div className="grid justify-items-start gap-3 rounded bg-gray-100 p-4 font-sans">
                  {ai === "busy" ? (
                    <p role="status">Google&apos;s AI is watching the video to write this down. It can take a minute, and you can keep browsing.</p>
                  ) : (
                    <>
                      <p>{notWritten(item)}</p>
                      {ai && <p role="alert" className="text-red-700">{ai}</p>}
                      <div className="flex flex-wrap gap-2 font-mono">
                        <Button onClick={() => setWriting(true)}>Write the recipe</Button>
                        {isYouTube(item) && <Button look="second" onClick={onAskAi}>Have AI write it</Button>}
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
          {!canEdit ? (
            !written && <p className="font-sans text-gray-700">{hasOne ? "This one isn't written out. The recipe is in the video." : "There's no recipe for this one. It's all in the video."}</p>
          ) : written ? (
            <details className="mt-7 border-t border-gray-200 pt-3 font-sans">
              <summary className="cursor-pointer py-1 font-mono text-sm">Original {isYouTube(item) ? "description" : "caption"}</summary>
              <p className="mt-2 max-w-prose whitespace-pre-wrap text-gray-800 [overflow-wrap:anywhere]">{linked(item.caption)}</p>
            </details>
          ) : (
            !item.waiting && <p className="mt-4 max-w-prose whitespace-pre-wrap font-sans leading-relaxed [overflow-wrap:anywhere]">{item.caption ? linked(item.caption) : `This one has no ${isYouTube(item) ? "description" : "caption"}.`}</p>
          )}
        </div>
        <div className="post-side post-video" data-off={tab === "video" ? undefined : ""}>
          <Player item={item} getVideo={getVideo} />
        </div>
      </div>
    </article>
  );
};

export default Item;
