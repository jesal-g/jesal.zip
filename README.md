# jesal.zip

Personal site at [jesal.zip](https://jesal.zip), plus a practice tracker for LeetCode problems and
coding drills at [jesal.zip/tracker](https://jesal.zip/tracker). React + Vite + Tailwind, deployed on Vercel.

## Pages

| URL | Entry | What it is |
| --- | --- | --- |
| `jesal.zip` | `client/index.html` → `src/main.jsx` | Click the zip, it "unzips" into draggable windows (README, photo, resume) over a p5 noise background. |
| `jesal.zip/tracker` | `client/tracker/index.html` → `src/tracker/main.jsx` | Spaced-repetition tracker for NeetCode problems and coding drills, saved to a database behind a Google Authenticator login. |
| `jesal.zip/insta-dashboards/recipes` | `client/insta-dashboards/index.html` → `src/insta/main.jsx` | Saved Instagram posts as a searchable dashboard, behind the tracker's login. |
| `jesal.zip/tracker/drill?id=cpp-log-line` | `client/tracker/drill/index.html` → `src/tracker/drill/main.jsx` | One drill: question on the left, blank editor and tests on the right. |

`/leetcode` redirects to `/tracker` (`client/vercel.json`).
`leet.jesal.zip` serves the same build and sends you to `jesal.zip/tracker` (`src/tracker/host.js`).
It only stays open if that browser still holds problems from before the database, because browser
storage can't be read from another address. The subdomain is a CNAME at Porkbun pointing to Vercel,
plus an entry under the Vercel project's Domains settings. Keep both.

## Instagram dashboards

Each dashboard mirrors one Instagram saved folder. The page draws whatever its template says
(`src/insta/templates.js`: name, categories, tags, colors), so a new dashboard needs a template and no new code.

- **Recipes:** ingredients and steps are read out of the caption in the browser (`src/insta/parse.js`), and
  cups become grams (`src/insta/grams.js`). Improving either one improves every saved post.
- **Your own recipes:** write or fix ingredients and steps on any post. Your version is stored on the post as `recipe` and
  wins over the caption until you go back to it. Unsaved typing is kept in the browser.
- **Tags:** each template has groups of tags with rules (words, or numbers such as 30 g protein). A post is tagged by the
  rules until you edit its tags. Tags you type yourself show up as a "My tags" group.
- **Data:** Redis hashes `ig:items:<slug>` and `ig:dashboards`. Saved posts are never in this repo, which is public.
- **Filling it:** sign in, then **Import a file** with Muse's export, or a `.json` list of `{link, account, caption, title?, kind?, tags?}`.
- **Videos:** a post with its own copy plays from a private Cloudflare R2 bucket through links that expire after 6 hours;
  the rest use Instagram's player. `POST /api/insta-video?d=recipes&id=<id>` with `{from: <video address on Instagram's servers>}`
  saves one. It needs `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in Vercel (an R2 API token
  with Object Read & Write on that one bucket). R2 is free up to 10 GB; 409 reels take about 4.2 GB.
- **New saves:** `POST /api/insta-sync?d=recipes` with `Authorization: Bearer <INSTA_SYNC_KEY>` adds posts that
  aren't there yet. `GET` lists the ids it already has and the ones still missing a video. Set `INSTA_SYNC_KEY` (24+ random characters) in Vercel; it's off until then.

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

`client/api/` holds Vercel serverless functions (login, session, problems, inbox, settings, patterns, run) backed by Upstash
Redis. The Redis keys start with `lc:` from when this tracked only LeetCode; renaming them would lose the data. Only one person can sign in: whoever has the authenticator secret.

Setup, once:

1. In Vercel, open the project's **Storage** tab, create an **Upstash Redis** database and
   connect it to this project. That adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. Run `node client/scripts/totp-setup.mjs`. Add `TOTP_SECRET` and `SESSION_SECRET` under
   **Settings → Environment Variables** (Production), and add the setup key to Google
   Authenticator.
3. Redeploy. Sign in at `/tracker` with a code; the device stays signed in for 60 days.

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
npm run dev      # http://localhost:5173 and http://localhost:5173/tracker/ (no /api)
npx vercel dev   # same, with the /api functions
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
