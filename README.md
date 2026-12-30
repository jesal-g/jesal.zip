# jesal.zip

Personal site at [jesal.zip](https://jesal.zip), plus a practice tracker for LeetCode problems and
coding drills at [jesal.zip/tracker](https://jesal.zip/tracker). React + Vite + Tailwind, deployed on Vercel.

## Pages

The whole site is one app: every address loads `src/desktop/main.jsx`, and going from one page to another
swaps windows without a page load. The four HTML files are only there to give each address its own tab name and
description.

| URL | HTML | Window |
| --- | --- | --- |
| `jesal.zip` | `client/index.html` | `src/home/`: click the zip and it "unzips" into README, photo and resume. |
| `jesal.zip/resume.pdf` | none | `api/resume.js`: the resume in Google Docs as a PDF, always the latest version. |
| `jesal.zip/tracker` | `client/tracker/index.html` | `src/tracker/`: spaced-repetition tracker for NeetCode problems and coding drills, saved to a database behind a Google Authenticator login. Its sections are `/tracker/drills`, `/patterns`, `/schedule`, `/items` and `/settings`. |
| `jesal.zip/tracker/drill?id=cpp-log-line` | `client/tracker/drill/index.html` | `src/tracker/drill/`: one drill, with the question on the left and a blank editor and tests on the right. |
| `jesal.zip/music` | `client/music/index.html` | `src/music/`: what Jesal listens to, from ListenBrainz: recent songs, and top artists, albums and songs. |
| `jesal.zip/dashboards/recipes` | `client/dashboards/index.html` | `src/dashboards/`: saved posts as a searchable dashboard. Anyone can look at a public one, and signing in is what lets you change it. |

### The desktop

`src/desktop/` is what the pages share.

- **`apps.js`** lists the windows and which address each one belongs to. A new page starts here.
- **`Window.jsx`** is the only window. Everything on the site is inside one. Red closes it, yellow puts it in the dock, green fills the browser.
- **`windows.js`** remembers what each window is doing (open, minimized, expanded, where you put it) in this tab's
  storage. The address decides which app is in front, so the back button and shared links work.
- **`router.js`** handles addresses. Ordinary `<a href="/tracker">` links are enough.
- **`layout.js`** has the usual place of each window, and keeps moved ones on screen.
- **`MenuBar.jsx`** is the bar across the top. `menu.js` lists what it offers for each app, and an app says how to do one
  with `useCommand("tracker", "log", fn)`.
- **`Dock.jsx`** is the dock and the icons on home. `items.js` lists what's in them and where each one opens. A page only for
  you is marked `secret` and shows once you're signed in.
- **`kept.js`** has `useKept`, a `useState` for something you type. It's kept in the browser, because closing a window throws
  away everything else.
- **Home's cards and the numbers on the icons** are in `src/home/`: `news.js` knows what's due and what's new, `Cards.jsx` and
  `Reviews.jsx` draw it, and `usualBox()` in `layout.js` says where. Reviews come from `/api/problems`; the recipe and the number
  of new saves from `/api/dashboards?home=<number>` (`api/_lib/home.js`), so home never loads every post. The
  number goes up each time the site loads, so every visit shows another recipe. "New" means saved since
  you last opened that dashboard in this browser. Visitors get one public recipe, no reviews and no numbers.
- **Search** (Cmd+K on a Mac, Ctrl+K elsewhere, or Search in the menu bar) is `src/search/`. `store.js` opens it and loads its
  lists the first time you do, `pages.js`, `posts.js` and `practice.js` say what can be found and where each one opens, and
  `match.js` decides what comes first. Visitors only get the public pages and public dashboards. In the drill editor the keys
  belong to the editor.
- **`session.js`** knows whether you're signed in, for the whole desktop and every open tab, and **`SignIn.jsx`** is the one
  window that asks. Pages don't handle signing in: a private one isn't started until you're in (`PRIVATE` in `apps.js`), and
  when the server refuses something the window comes up on top of what you have open.
- **`motion.js`** says who asked their device for less motion. They get no animations. `EASE` is the one curve everything uses, and
  `moves()` says whether to animate now: not for what you do from the keyboard.
- **`useWindowMotion.js`** opens, closes, expands and minimizes windows. What a window is doing changes right away and the motion only
  catches up, so a click is never lost.
- **`load.js`** has what each app is made of. Its window is there at once, and it starts loading when the pointer reaches its icon.

A window can be narrow on a wide screen, so what's in it goes by the window's width: `@sm/window:` and `@lg/window:`
instead of Tailwind's `sm:` and `lg:`, and `cqw`/`cqh` instead of `vw`/`vh`.

An app keeps running while another one is in front of it. Use `useIsFront(id)` for anything that should stop
(a timer, a video) or be read again when you come back.

### The design pieces

`src/ui/` has every button, link, box and tag, so a change there shows up on every page. Use these instead of
writing classes on the page.

| Piece | For |
| --- | --- |
| `Button` | Anything you press. `look="main"` is the one thing you're most likely to do, `second` is the rest, `danger` removes something. With `href` it's a link that looks like a button. |
| `Link` | Links in text, dark and underlined. Without `href` it's a button that reads as a link, for small things beside text. |
| `Input`, `TextArea`, `Select`, `Check`, `Field` | Boxes, menus and checkboxes. `Field` puts a name above one. |
| `BigTitle`, `Heading` | The one big name in a window (Mona Sans, capitals, dark), and the heading of a part of it. |
| `Tag`, `Chip`, `Dot` | A small fact, a filter you switch on and off, and a category's color. |
| `RatingButtons`, `History` | Rating an attempt Failed, Struggled or Clean, and the last few as dots. |
| `Message` | Something to know that stays in the page. Saved, added, removed and failed are notices (below). |
| `Loading`, `Trouble`, `Nothing` | What a window says while it loads, when it didn't, and when a list is empty. |
| `Wrong` | What's wrong with what you typed, next to it. |
| `Panes`, `SideButton` | How the tracker and the dashboards are laid out: names on the left, a list, and what's open. One at a time in a narrow window. |
| `List`, `Row`, `Strip` | The list in the middle, one thing in it, and the gray strip that starts a part of it. |
| `Tabs` | Parts of one thing that take turns in a narrow window, like Recipe and Video. |
| `Open`, `OpenHeader`, `NothingOpen` | What's open, its header in the color of its category, and what's there before you've opened anything. |
| `ChipGroups`, `PickedChips` | Filters you can stack. `filters.js` does the counting. |

- **Colors:** categories, tags and ratings come from `src/ui/colors.js`. The grays and blues are Tailwind's own. Text on
  white is `gray-600` or darker, title bars are `gray-800`, and what's selected is `blue-600`.
- **Type:** names, labels and buttons are mono. Anything you read at length is `font-sans`. The smallest size is `text-small`.
- **Window titles:** a file name on home, otherwise the path of what's shown (`dashboards/recipes`). No emoji.

`/leetcode` redirects to `/tracker`, and `/insta-dashboards`, the old address of the dashboards, to `/dashboards` (`client/vercel.json`).
`leet.jesal.zip` serves the same build and sends you to `jesal.zip/tracker` (`src/tracker/host.js`).
It only stays open if that browser still holds problems from before the database, because browser
storage can't be read from another address. The subdomain is a CNAME at Porkbun pointing to Vercel,
plus an entry under the Vercel project's Domains settings. Keep both.

## Resume

The resume window and `jesal.zip/resume.pdf` both come from one Google Doc, so changing the doc is the only step. A change shows
up within a few minutes, with no deploy.

- `api/resume.js` asks Google for the doc as a PDF. Vercel keeps the answer for two minutes. The last good version is also saved in
  the Redis hash `site:resume` and sent when Google doesn't answer.
- **Setup:** share the doc as "Anyone with the link" and "Viewer", and put its id (the long part of its address) in `RESUME_DOC_ID` in
  Vercel. The id isn't in this repo and isn't sent to visitors.
- `src/home/PdfPages.jsx` draws the PDF with pdf.js.

## Dashboards

A dashboard is a list of saved posts. The page draws whatever its template says
(`src/dashboards/templates.js`: name, categories, tags, colors), so a new dashboard needs a template and no new code.

- **Recipes:** ingredients and steps are read out of the caption in the browser (`src/dashboards/parse.js`), and
  cups become grams (`src/dashboards/grams.js`). Improving either one improves every saved post.
- **Public or private:** `access: "public"` in the template lets anyone look. Without it a dashboard is private: it's in no list,
  and its address answers like one that doesn't exist. Recipes is public. Visitors get the recipe, credit and Instagram's
  player, never the caption or your copy of the video (`src/dashboards/visitor.js`).
- **Links to share:** `/dashboards/recipes/<post>` opens one post and has its name in the page (`api/_lib/page.js`), so it shows
  when you send it. **Copy link** gives you that address.
- **Your own recipes:** write or fix ingredients and steps on any post. Your version is stored on the post as `recipe` and
  wins over the caption until you go back to it. Unsaved typing is kept in the browser.
- **Tags:** each template has groups of tags with rules (words, or numbers such as 30 g protein). A post is tagged by the
  rules until you edit its tags. Tags you type yourself show up as a "My tags" group.
- **Where a post came from** belongs to the post, so one dashboard can mix Instagram and YouTube. It's read from the
  post's link (`src/dashboards/source.js`).
- **Data:** Redis hashes `ig:items:<slug>` and `ig:dashboards`. The names are from when every dashboard was an Instagram one;
  renaming them, or the `insta-videos` bucket, would lose the data. Saved posts are never in this repo, which is public.
- **Browsing by picture:** each post shows a still, and plays a few seconds without sound under the mouse or a resting finger.
  The server makes both from your saved copy with ffmpeg the first time (`api/_lib/pictures.js`), about 200 KB a post, and keeps them in the
  same private bucket. YouTube posts use YouTube's own picture and player. On a public dashboard, visitors get the still but not the clip.
- **Filling it:** sign in, then **Import a file** with Muse's export, or a `.json` list of `{link, account, caption, title?, kind?, tags?}`.
- **Videos:** a post with its own copy plays from a private Cloudflare R2 bucket through links that expire after 6 hours;
  the rest use Instagram's player. `POST /api/dashboard-video?d=recipes&id=<id>` with `{from: <video address on Instagram's servers>}`
  saves one. It needs `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in Vercel (an R2 API token
  with Object Read & Write on that one bucket). R2 is free up to 10 GB; 409 reels take about 4.2 GB.
- **Adding one by link:** sign in, then **Add a link** and paste a YouTube or Instagram link (`api/_lib/links.js`).
  - **YouTube:** the recipe is read from the description, and the video plays in YouTube's player. It's never downloaded.
    If the description has no recipe, Google's AI watches the video and writes it, and it stays marked as written by AI until you edit it.
  - **Instagram:** it doesn't let the site read a post, so only the link is saved. An import or the sync fills in the caption later.
  - **Keys** (both free, in Vercel): `YOUTUBE_API_KEY` for descriptions (Google Cloud, "YouTube Data API v3") and `GEMINI_API_KEY` for
    the AI (Google AI Studio). Make the second one in a project without billing: then it stops at the free limit and can't charge you.
- **Names and categories:** a new save starts with a guess from its caption. When its video arrives, Google's AI reads the caption, looks at six
  moments of the video, and gives it a proper name and category (`api/_lib/naming.js`). What you change by hand stays. **Edit** has a button to ask again.
- **New saves:** `POST /api/dashboard-sync?d=recipes` with `Authorization: Bearer <SYNC_KEY>` adds posts that
  aren't there yet. `GET` lists the ids it already has, and the ones still missing a caption or a video. Set `SYNC_KEY` (24+ random characters) in Vercel; it's off until then.

## Music

Built from the same pieces as the tracker and the dashboards (`Panes`, `List`, `Row`, `Open`). Home has a card with what's playing.

- **Setup:** add `LISTENBRAINZ_USER` (your ListenBrainz name, which is public) in Vercel, then redeploy. There's no key. Until then the card
  isn't on home and Music says it isn't set up. In ListenBrainz's settings, connect Spotify so new plays are recorded, and import older ones from Last.fm.
- **Why not Last.fm:** since December 1, 2026 its API needs a paid Last.fm Pro account.
- **Server:** `GET /api/resume?music=now`, `recent&before=<seconds>`, or `artists`, `albums` or `songs` with `&period=week`, `month`, `year` or
  `all` (`api/_lib/music.js`). It shares a function with the resume because the free plan has no room for another. Vercel keeps what's playing
  for 30 seconds and the top lists for 5 minutes.
- **Spotify links** open the song when ListenBrainz knows it, and search Spotify otherwise, so they need no Spotify key.
- **Top lists:** the site counts them itself while a period has fewer than 1,000 songs. After that it takes ListenBrainz's own, which are
  worked out once a day.
- **Pictures** come from Spotify, which tells anyone where a song's, album's or artist's picture is (`?music=cover&of=track/<id>`), then from
  the Cover Art Archive. With neither, its color shows.
- `scripts/fake-listenbrainz.mjs` has made-up music for local pages and the checks.

## Pages, tabs and previews

- A wrong address gets `404.html`, which loads the same desktop with a "file not found" window (`src/desktop/NotFound.jsx`).
- A tab says what's open, then jesal.zip. Its icon is in each page's HTML file, and `src/desktop/tabIcon.js` switches it.
- `public/card.png` is the picture people see when jesal.zip is shared. `python3 scripts/preview_card.py` takes it again.
  The tracker and dashboards only show their name, and a public recipe its own (`api/_lib/page.js`).

## Notices

`notify()` in `src/desktop/notify.js` shows a short message in the top right. Give it `undo` whenever something can be put back.
For something that can't come back once it's gone, like a post with its stored video, use `removeLater()`: it's hidden right away and
only removed when the notice is gone, or when the page closes. Nothing asks "are you sure" any more.

## Tracker

One window with sections, laid out like the dashboards. What's open is after the `#` in the address.

- **`useTracker.js`** has everything it knows and can do: loading, saving, breaks, backups. Nothing else talks to the database.
- **`sections.js`** says what each section lists, and what it can be filtered and sorted by. A new section starts here, and its address
  goes in `src/desktop/apps.js`, `vercel.json`, `vite.config.js` and `scripts/dev-signed-in.mjs`.
- **`SectionView.jsx`** draws any section, and **`ItemPane.jsx`** what you open from it. On Today, rating one opens the next.
- **`SettingsPane.jsx`** has break mode, backup and restore, and signing out.

## Drills

Each file in `client/drills/` is one drill: question, hints, answer and tests. **To add one, add one
file.** [client/drills/README.md](client/drills/README.md) has the steps and the format.

- **Editor:** Monaco (the editor in VS Code) with autocomplete left out on purpose (`src/tracker/drill/Editor.jsx`).
- **Running code:** `POST /api/run` sends your code plus the tests to [Compiler Explorer](https://godbolt.org),
  which is free and needs no key. It needs sign-in, so nobody else can run code through this site.
  `api/_lib/runner.js` is the only file that knows about the service.
- **Results:** saved with the LeetCode problems in the Redis hash `lc:problems`, with `site: "drill"`. Same
  schedule, breaks and backups.
- **Checks:** `npm run test:drills` runs every answer against its tests with your own `g++` and `python3`
  (`-- --site` uses the site's runner). `npm run build` does it on the site's runner before each deploy.

## Backend

`client/api/` holds Vercel serverless functions (12, the most the free plan allows, so add to one rather than making a new one) backed by Upstash
Redis. The Redis keys start with `lc:` from when this tracked only LeetCode; renaming them would lose the data. Only one person can sign in: whoever has the authenticator secret.
Guesses are counted before the code is checked: 5 wrong codes per address in 15 minutes, and 10 a day from everyone together (`api/_lib/auth.js`).

Setup, once:

1. In Vercel, open the project's **Storage** tab, create an **Upstash Redis** database and
   connect it to this project. That adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. Run `node client/scripts/totp-setup.mjs`. Add `TOTP_SECRET` and `SESSION_SECRET` under
   **Settings → Environment Variables** (Production), and add the setup key to Google
   Authenticator.
3. Redeploy. Sign in from the menu bar with a code; the device stays signed in for 60 days.

**NeetCode only:** problems are tracked by their neetcode.io slug (e.g. `duplicate-integer`),
never by LeetCode number. NeetCode's GitHub sync commits each solve to the public
`jesal-g/neetcode-submissions` repo as "Add: <slug> - submission-N". `GET /api/inbox` reads new
commits (at most every 2 minutes, no token needed) into a "to rate" inbox, one entry per
problem. Past problems can be added by name.

**Patterns:** the page lists the NeetCode 150 roadmap and every problem on
[Sean Prashad's LeetCode Patterns](https://seanprashad.com/leetcode-patterns/), each under one NeetCode
roadmap pattern (`client/public/pattern-list.json`), with whether you've attempted it. Problems you add
or move to another pattern are saved in the Redis hash `lc:patterns` via `/api/patterns`.

Data saved before this used LeetCode numbers. The first load after the switch converts it once
(`api/_lib/legacy.js`): each number becomes a NeetCode slug, from the old matches in `lc:ncmap`
(kept, read-only) or the NeetCode catalog. Problems NeetCode doesn't have keep their LeetCode slug
and show as "LeetCode only". Old backups with LeetCode numbers are converted the same way.

Changing `SESSION_SECRET` signs out every device. Changing `TOTP_SECRET` means re-adding it to
your authenticator. `npm run test:api` (in `client/`) tests the functions against a fake Redis.

## Develop

```sh
cd client
npm install
npm run dev            # http://localhost:5173 (no /api)
npm run dev:signed-in  # http://localhost:5199, with /api on a fake database full of made-up data
npx vercel dev         # with the real /api functions
python3 scripts/desktop_checks.py clicks   # clicks through every feature on the made-up data (needs Python's playwright)
python3 scripts/desktop_checks.py shots    # screenshots of every page at five sizes, in /tmp/jesal-zip-shots
npm run lint
npm run test:api
npm run test:drills
npm run build    # outputs client/dist
```

## NeetCode catalog

`client/public/neetcode-catalog.json` holds each NeetCode problem's slug, title, difficulty and
pattern (no problem statements). To refresh it:

```sh
git clone --depth 1 https://github.com/neetcode-gh/leetcode.git neetcode-gh
python3 client/scripts/build_neetcode_catalog.py neetcode-gh client/public/leetcode-catalog.json client/public/neetcode-catalog.json
```

To refresh the pattern list (after the catalog above):

```sh
git clone --depth 1 https://github.com/seanprashad/leetcode-patterns.git leetcode-patterns
python3 client/scripts/build_pattern_list.py neetcode-gh leetcode-patterns client/public/leetcode-catalog.json client/public/neetcode-catalog.json client/public/pattern-list.json
```

The script fails if a new problem on Sean's list has no pattern; add it to `PATTERN` in the script.

`client/public/leetcode-catalog.json` (LeetCode problem metadata) is only read by the server, to
convert old LeetCode-numbered data. `client/scripts/build_leetcode_catalog.py` rebuilds it.
