#!/usr/bin/env python3
"""Clicks through every page of the site and takes screenshots, on made-up data.

    python3 scripts/desktop_checks.py clicks            every feature of the tracker, drills and recipes, and moving windows
    python3 scripts/desktop_checks.py shots             every page at 390, 768, 1280, 1440 and 1920 wide
    python3 scripts/desktop_checks.py shots 1440x900 --dark

Run it from client/. It needs Python's playwright and Chrome (set CHROME to its path if it isn't found). It starts
scripts/dev-signed-in.mjs itself, with fresh data each time, so nothing here touches the real database.
Screenshots go to /tmp/jesal-zip-shots (change it with --out). Don't commit them.
"""
import argparse
import asyncio
import base64
import hmac
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request

from playwright.async_api import Error as PlaywrightError, async_playwright

PORT = int(os.environ.get("PORT", "5199"))
BASE = f"http://localhost:{PORT}"
CHROME = os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")
PAGES = [("tracker", "/tracker"), ("tracker-item", "/tracker#max-water-container"), ("tracker-drills", "/tracker/drills"), ("tracker-patterns", "/tracker/patterns"), ("tracker-schedule", "/tracker/schedule"),
         ("tracker-items", "/tracker/items#anagram-groups"), ("tracker-settings", "/tracker/settings"), ("drill", "/tracker/drill?id=cpp-log-line"), ("recipes", "/dashboards/recipes#Fake0000001"), ("home", "/")]
failed = []


def ok(what, passed, got=""):
    print(("ok    " if passed else "FAIL  ") + what, "" if passed else got)
    if not passed:
        failed.append(what)


async def stay_local(ctx):
    """Nothing outside this computer: Instagram's player and analytics just don't load"""
    async def bucket(r):
        try:
            await r.fulfill(response=await r.fetch(url=BASE + "/made-up-bucket" + urllib.parse.urlparse(r.request.url).path))
        except PlaywrightError:
            pass  # the page closed while its picture was on the way

    await ctx.route("**/*", lambda r: bucket(r) if "r2.cloudflarestorage.com" in r.request.url else r.continue_() if re.match(r"(http://localhost|data:|blob:)", r.request.url) else r.abort())


def code(step):
    """What the made-up authenticator shows now (0), a step ago (-1) or next (1). Each works once, in that order"""
    h = hmac.digest(base64.b32decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"), (int(time.time() // 30) + step).to_bytes(8, "big"), "sha1")
    at = h[-1] & 15
    return f"{(int.from_bytes(h[at:at + 4], 'big') & 0x7fffffff) % 10**6:06d}"


class Session:
    """A browser window of one size, signed in with the made-up account"""

    def __init__(self, w, h, dark=False):
        self.w, self.h, self.dark, self.errors = w, h, dark, []

    async def __aenter__(self):
        self.pw = await async_playwright().start()
        self.browser = await self.pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        ctx = await self.browser.new_context(
            viewport={"width": self.w, "height": self.h}, color_scheme="dark" if self.dark else "light", has_touch=self.w < 640)
        await stay_local(ctx)
        self.page = await ctx.new_page()
        self.page.on("pageerror", lambda e: self.errors.append(str(e)[:300]))
        await self.page.goto(BASE + "/sign-in")
        return self

    async def __aexit__(self, *_):
        await self.browser.close()
        await self.pw.stop()

    def window(self, name):
        return self.page.locator(f'section[aria-label="{name}"]')

    def notices(self):
        """The messages in the top right"""
        return self.page.get_by_role("list", name="Messages")

    def tracker(self):
        """The tracker's window, whichever section it's on"""
        return self.page.locator('section[data-window="tracker"]')

    async def go(self, url, ms=1500):
        await self.page.goto(BASE + url)
        await self.page.wait_for_timeout(ms)
        assert not await self.page.locator("vite-error-overlay").count(), "the page shows a build error"

    async def follow(self, href):
        """What a link does: moves without loading the page again"""
        await self.page.evaluate("h => { const a = document.createElement('a'); a.href = h; document.body.append(a); a.click(); a.remove(); }", href)
        await self.page.wait_for_timeout(900)

    async def unzip(self):
        zipped = self.page.get_by_role("button", name="Open jesal.zip")
        if await zipped.count():
            await zipped.click(force=True)
            await self.window("README.md").wait_for(state="visible", timeout=15000)
            await self.page.wait_for_timeout(800)

    async def box(self, name):
        b = await self.window(name).bounding_box()
        return [round(b[k]) for k in ("x", "y", "width", "height")]

    async def drag(self, x, y, dx, dy):
        m = self.page.mouse
        await m.move(x, y)
        await m.down()
        await m.move(x + dx / 2, y + dy / 2)
        await m.move(x + dx, y + dy)
        await m.up()
        await self.page.wait_for_timeout(150)

    async def api(self, path):
        return await self.page.evaluate("p => fetch(p).then((r) => r.json())", path)


async def clicks():
    async with Session(1440, 900, dark=True) as s:
        pg = s.page
        problems = lambda: s.api("/api/problems")
        T = s.tracker()
        article = T.locator("article")
        title = article.locator("h2")
        N = s.notices()

        async def gone():
            """Closes the messages, which is when something removed is really removed"""
            while await N.locator("li:not([aria-hidden])").count():  # one that's sliding out is closed already
                await N.get_by_role("button", name="Close this message").first.click()
            await s.page.wait_for_timeout(500)
        pick = lambda id: T.locator(f'button[data-id="{id}"]').click()

        # The tracker
        writes = []
        pg.on("request", lambda r: r.method != "GET" and "/api/" in r.url and writes.append(f"{r.method} {r.url}"))
        saved = lambda: s.page.evaluate("Promise.all(['problems', 'inbox', 'patterns', 'settings'].map((p) => fetch('/api/' + p).then((r) => r.text())))")
        await s.go("/tracker", 2000)
        start = await saved()
        ok("it opens on what's due, with the most overdue one open", await title.inner_text() == "MAX WATER CONTAINER" and pg.url == BASE + "/tracker", pg.url)
        for name, id in (("Drills", "drills"), ("Patterns", "patterns"), ("Schedule", "schedule"), ("All items", "items"), ("Settings", "settings")):
            await T.get_by_role("link", name=re.compile(f"^{name}")).click()
            await pg.wait_for_timeout(300)
            there = pg.url == f"{BASE}/tracker/{id}"
            await pg.reload()
            await pg.wait_for_timeout(900)
            ok(f"{name} has its own address, and a reload stays there", there and await T.locator("aside [aria-current=page]").inner_text() in (name, *[f"{name}\n{n}" for n in range(999)]), pg.url)
        await pg.go_back()
        await pg.wait_for_timeout(600)
        ok("back goes to the section before", pg.url == BASE + "/tracker/items", pg.url)
        await pick("anagram-groups")
        await pg.keyboard.press("ArrowDown")
        await pg.wait_for_timeout(200)
        ok("the arrow keys go through the list", "anagram-groups" not in pg.url and "#" in pg.url, pg.url)
        await pg.go_back()
        ok("and back closes what's open", pg.url == BASE + "/tracker/items" and await title.count() == 0, pg.url)
        ok("looking around changes nothing that's saved", not writes and await saved() == start, writes)

        # Counts, search and filters
        await s.go("/tracker/items")
        side = T.locator("aside")
        shown = T.locator("button[data-id]")
        ok("the numbers on the left are how many there are", [await side.get_by_role("link", name=re.compile(f"^{n}")).inner_text() for n in ("Today", "Drills", "Patterns", "Schedule", "All items")] == ["Today\n7", "Drills\n17", "Patterns\n227", "Schedule\n6", "All items\n12"])
        await side.get_by_role("button", name="Easy").click()
        easy = await shown.count()
        await side.get_by_role("button", name="Arrays & Hashing").click()
        ok("filters stack", 0 < await shown.count() < easy, (easy, await shown.count()))
        await T.get_by_role("button", name="Clear", exact=True).click()
        await T.get_by_label("Search items").fill("two pointers")
        await pg.wait_for_timeout(100)
        ok("search finds a pattern", await shown.count() == 3, await shown.count())
        await T.get_by_label("Search items").fill("nothing like this")
        await T.get_by_role("button", name="Clear search and filters").click()
        ok("and clearing it brings everything back", await shown.count() == 12)
        await T.get_by_label("Sort").select_option("name")
        ok("sorting works", await shown.first.get_attribute("data-id") == "anagram-groups")

        # Rating
        await s.go("/tracker")
        await T.get_by_label("Overdue only").check()
        ok("Overdue only leaves out today's", await shown.count() == 3, await shown.count())
        await T.get_by_label("Overdue only").uncheck()
        await pick("binary-search")
        await pg.wait_for_timeout(500)
        rate = article.get_by_role("button", name="Clean")
        says = (await rate.inner_text()).split("back ")[1]  # "in 30 days"
        await rate.dblclick()
        await pg.wait_for_timeout(300)
        ok("a rating button says when it comes back, and it does", says in await N.inner_text(), (says, await N.inner_text()))
        ok("then the next one opens by itself", await title.inner_text() == "MERGE TWO SORTED LINKED LISTS" and pg.url.endswith("#merge-two-sorted-linked-lists"), pg.url)
        await pg.wait_for_timeout(500)
        now = (await problems())["problems"]
        ok("rating a due problem saves", now["binary-search"]["stage"] == 4 and now["binary-search"]["attempts"][-1]["result"] == "ok", now["binary-search"])
        ok("a double click doesn't rate the next one too", len(now["merge-two-sorted-linked-lists"]["attempts"]) == 3 and len(now["binary-search"]["attempts"]) == 4)
        await article.get_by_role("button", name="Show my note").click()
        ok("your note stays hidden until you ask", "Dummy head" in await article.inner_text())
        await pg.route("**/api/problems", lambda r: r.fulfill(status=500, json={"error": "made-up trouble"}) if r.request.method == "PUT" else r.fallback())
        await article.get_by_role("button", name="Failed").click()
        await pg.wait_for_timeout(700)
        ok("a rating that didn't save says so, and stays open to try again", "Not saved: made-up trouble" in await N.inner_text() and await title.inner_text() == "MERGE TWO SORTED LINKED LISTS")
        await pg.unroute("**/api/problems")
        await pg.wait_for_timeout(300)
        await article.get_by_role("button", name="Clean").click()
        await pg.wait_for_timeout(500)
        await N.get_by_role("button", name="Undo").first.click()
        await pg.wait_for_timeout(500)
        ok("Undo takes a rating back, and opens it again", len((await problems())["problems"]["merge-two-sorted-linked-lists"]["attempts"]) == 3 and await title.inner_text() == "MERGE TWO SORTED LINKED LISTS")
        await pick("new:nc-top-k-elements-in-list")
        await article.get_by_role("button", name="Failed").click(delay=500)
        await pg.wait_for_timeout(400)
        await N.get_by_role("button", name="Undo").first.click()
        await pg.wait_for_timeout(500)
        ok("also for a new solve, which goes back under To rate", "top-k-elements-in-list" not in (await problems())["problems"] and await T.locator("button[data-id^='new:']").count() == 1 and len((await s.api("/api/inbox"))["inbox"]) == 1)
        await pick("new:nc-top-k-elements-in-list")
        await article.locator("textarea").first.fill("bucket sort")
        await pg.wait_for_timeout(500)
        await article.get_by_role("button", name="Struggled").click()
        await pg.wait_for_timeout(600)
        ok("rating a new solve saves its note", (await problems())["problems"].get("top-k-elements-in-list", {}).get("note") == "bucket sort")
        await gone()
        ok("and takes it off the list", len((await s.api("/api/inbox"))["inbox"]) == 0 and await T.locator("button[data-id^='new:']").count() == 0)

        # Logging
        log = T.locator("#log-attempt")
        await log.get_by_label("NeetCode problem").fill("valid parenthes")
        await pg.wait_for_timeout(200)
        await pg.keyboard.press("Enter")
        await log.get_by_role("button", name="Failed").click()
        await pg.wait_for_timeout(500)
        ok("logging an attempt saves", any("parenthes" in k for k in (await problems())["problems"]))
        await log.get_by_label("NeetCode problem").fill("reverse a linked")
        await pg.wait_for_timeout(200)
        await pg.keyboard.press("Enter")
        await log.get_by_role("button", name="Rate it later").click()
        await pg.wait_for_timeout(500)
        added = (await s.api("/api/inbox"))["inbox"]
        ok("a problem you did before can wait under To rate", len(added) == 1 and await T.locator("button[data-id^='new:']").count() == 1, added)
        await T.locator("button[data-id^='new:']").click()
        await article.get_by_role("button", name="Remove", exact=True).click()
        await gone()
        ok("and be removed again", len((await s.api("/api/inbox"))["inbox"]) == 0 and added[0]["slug"] not in (await problems())["problems"])

        # Changing what's saved
        await s.follow("/tracker/items#valid-tree")
        await article.get_by_role("button", name="Edit", exact=True).click()
        await article.get_by_label("Key insight", exact=True).fill("union find")
        await article.get_by_role("button", name="Save", exact=True).click()
        await pg.wait_for_timeout(500)
        ok("editing saves", (await problems())["problems"]["valid-tree"]["note"] == "union find")
        await pick("same-binary-tree")
        await article.get_by_role("button", name="Edit", exact=True).click()
        await article.get_by_role("button", name="Remove", exact=True).last.click()
        await pg.wait_for_timeout(400)
        ok("removing can be undone", "same-binary-tree" not in (await problems())["problems"])
        tree = await T.locator("button[data-id=same-binary-tree]").count()
        await N.get_by_role("button", name="Undo").first.click()
        await pg.wait_for_timeout(400)
        ok("with its whole history", tree == 0 and len((await problems())["problems"]["same-binary-tree"]["attempts"]) == 2)
        await pick("same-binary-tree")
        await article.get_by_role("button", name="Edit", exact=True).click()
        await article.get_by_role("button", name="Remove", exact=True).last.click()
        await pg.wait_for_timeout(500)
        ok("removing works", "same-binary-tree" not in (await problems())["problems"] and pg.url == BASE + "/tracker/items", pg.url)
        await s.follow("/tracker/patterns")
        await T.get_by_role("button", name=re.compile("^Stack")).click()
        await pick("minimum-stack")
        await article.get_by_role("button", name="Move").click()
        await article.get_by_label("Pattern", exact=True).select_option("Trees")
        await article.get_by_role("button", name="Save").click()
        await pg.wait_for_timeout(400)
        ok("moving a problem to a pattern saves", len((await s.api("/api/patterns"))["custom"]) == 1 and "Trees" in await article.inner_text())
        await article.get_by_role("button", name="Move").click()
        await article.get_by_role("button", name="Undo move").click()
        await pg.wait_for_timeout(400)
        ok("and can be undone", len((await s.api("/api/patterns"))["custom"]) == 0)
        await T.get_by_role("button", name="Add a problem").click()
        await T.get_by_label("Add a problem to a pattern").fill("binary search")
        await pg.wait_for_timeout(200)
        await pg.keyboard.press("Enter")
        await T.get_by_label("Pattern", exact=True).select_option("__new__")
        await T.get_by_label("New pattern name").fill("Made up")
        await T.get_by_role("button", name="Add", exact=True).click()
        await pg.wait_for_timeout(400)
        ok("a problem can go under a pattern of your own", "Made up" in [c["pattern"] for c in (await s.api("/api/patterns"))["custom"].values()] and await T.get_by_role("button", name=re.compile("Made up")).count() == 1)
        before = len((await problems())["problems"])
        await T.get_by_label("Search patterns").fill("climbing stairs")
        await pick("climbing-stairs")
        await pg.wait_for_timeout(500)
        await article.get_by_role("button", name="Struggled").click()
        await pg.wait_for_timeout(500)
        ok("you can log from the patterns, and it stays open", len((await problems())["problems"]) == before + 1 and await title.inner_text() == "CLIMBING STAIRS" and "Level 0 of 5" in await article.inner_text())

        # Settings
        await s.follow("/tracker/settings")
        await T.get_by_role("button", name="Schedule break").click()
        await pg.wait_for_timeout(400)
        ok("a break can be scheduled", (await s.api("/api/settings"))["break"] is not None)
        await T.get_by_role("button", name="Cancel break").click()
        await pg.wait_for_timeout(400)
        ok("and cancelled", (await s.api("/api/settings"))["break"] is None)
        await T.get_by_label("First day off").fill(time.strftime("%Y-%m-%d"))
        await T.get_by_role("button", name="Schedule break").click()
        await s.follow("/tracker")
        ok("on a break, reviews wait", "Paused for your break" in await T.inner_text() and await shown.count() == 0)
        await T.locator("ul").get_by_role("button", name="I'm back").click()
        await pg.wait_for_timeout(500)
        ok("and come back after it", (await s.api("/api/settings"))["break"] is None and await shown.count() > 2)
        await s.follow("/tracker/settings")
        async with pg.expect_download() as d:
            await T.get_by_role("button", name="Download backup").click()
        backup = await (await d.value).path()
        ok("a backup downloads", "tracker-backup" in (await d.value).suggested_filename)
        await pg.evaluate("fetch('/api/problems?id=is-palindrome', { method: 'DELETE' })")
        await s.go("/tracker/settings")
        await T.locator("input[type=file]").set_input_files(backup)
        await pg.wait_for_timeout(600)
        ok("and restores what's missing", len((await problems())["problems"]["is-palindrome"]["attempts"]) == 3)

        # A drill
        drill = "/tracker/drill?id=py-merge"
        D = s.window("tracker/drills/py-merge")
        await s.follow(drill)
        await pg.wait_for_selector(".monaco-editor textarea, .monaco-editor .native-edit-context", timeout=15000, state="attached")
        await pg.wait_for_timeout(600)
        await pg.keyboard.type("def merge(*d): return {}")
        await s.follow("/tracker")
        before = await D.locator("[data-clock]").inner_text()
        await pg.wait_for_timeout(1800)
        ok("a drill's clock stops while you're away", before == await D.locator("[data-clock]").inner_text())
        await s.follow(drill)
        ok("typed code is still there", "def merge" in (await D.locator(".view-lines").inner_text()).replace("\xa0", " "))
        ok("the question tells code from words", await D.locator("article code").first.inner_text() == "merge(*dicts, **overrides)")
        await D.get_by_role("button", name="Run tests").click()
        await pg.wait_for_timeout(800)
        ok("a run that can't reach the service keeps your code", "safe" in await D.inner_text())
        ok("Clean is locked until the tests pass", await D.get_by_role("button", name="Clean").is_disabled())
        tries = lambda p: len(p["problems"]["py-merge"]["attempts"])
        n = tries(await problems())
        await D.get_by_role("button", name="Failed").click()
        await pg.wait_for_timeout(500)
        ok("rating a drill saves", tries(await problems()) == n + 1)
        await N.get_by_role("button", name="Undo").first.click()
        await pg.wait_for_timeout(500)
        ok("undo puts it back", tries(await problems()) == n)
        await D.get_by_role("button", name="Failed").click()
        await pg.wait_for_timeout(500)
        await D.get_by_role("button", name="Start over").click()
        await pg.wait_for_timeout(300)
        blank = await D.locator(".view-lines").inner_text()
        await pg.keyboard.type("y = 2")
        await D.get_by_role("button", name="Start over").click()
        await pg.wait_for_timeout(300)
        await N.get_by_role("button", name="Undo").first.click()
        await pg.wait_for_timeout(500)
        ok("starting over can be undone too", not blank.strip() and "y = 2" in (await D.locator(".view-lines").inner_text()).replace("\xa0", " "))
        await D.get_by_role("button", name="Failed").click()
        await pg.wait_for_timeout(500)
        await D.get_by_role("link", name="Next:").click()
        await pg.wait_for_timeout(700)
        ok("Next opens another drill", "drill?id=" in pg.url and "py-merge" not in pg.url, pg.url)
        await s.go("/tracker/drill?id=nope", 800)
        ok("an unknown drill has a way back", await pg.get_by_role("link", name="Back to the drills").count() == 1)

        # Recipes
        name = "dashboards/recipes"
        R = s.window(name)

        async def source(post):
            await s.go(f"/dashboards/recipes#{post}")
            await pg.reload()
            await pg.wait_for_timeout(1200)
            return f'{await R.get_by_role("link", name="Open on").inner_text()} {await R.locator("header a").get_attribute("href")}'

        await s.go("/dashboards/recipes")
        ok("a post from YouTube links to YouTube", await source("yt-Fake0000039") == "Open on YouTube https://www.youtube.com/@not.a.real.chef")
        ok("and one from Instagram to Instagram", await source("Fake0000001") == "Open on Instagram https://www.instagram.com/sample.cook/")
        await s.go("/insta-dashboards/recipes#Fake0000001")
        ok("an old link opens the same recipe", pg.url == BASE + "/dashboards/recipes#Fake0000001" and await R.get_by_role("heading", name="Lemon Orzo with Peas").count() == 1, pg.url)
        await s.go("/dashboards/recipes")
        await R.get_by_role("button", name="High protein").first.click()
        await R.get_by_role("button", name="Chicken").first.click()
        ok("tag filters stack", "4 recipes" in await R.inner_text())
        await R.get_by_role("button", name="Clear", exact=True).click()
        await R.get_by_label("Search recipes").fill("lentil")
        await pg.wait_for_timeout(200)
        ok("search finds an ingredient", await R.locator("button[data-id]").count() == 4)
        await R.locator("button[data-id]").first.click()
        await R.get_by_role("button", name="Edit ingredients and steps").click()
        await R.get_by_label("Ingredients").fill("200 g red lentils")
        await pg.reload()
        await pg.wait_for_timeout(1500)
        draft = R.locator("#edit-ingredients")
        ok("a recipe draft survives a reload", await draft.input_value() == "200 g red lentils")
        ok("text boxes stay white in dark mode", await draft.evaluate("e => getComputedStyle(e).backgroundColor") == "rgb(255, 255, 255)")
        await R.get_by_role("button", name="Save", exact=True).click()
        await pg.wait_for_timeout(500)
        items = (await s.api("/api/dashboards?d=recipes"))["items"]
        ok("your own recipe saves", any(i.get("recipe", {}).get("ingredients", [{}])[0].get("items") == ["200 g red lentils"] for i in items))
        await R.get_by_role("button", name="Edit", exact=True).click()
        await R.locator("#own-tag").fill("date night")
        await R.get_by_role("button", name="Save", exact=True).click()
        await pg.wait_for_timeout(500)
        ok("your own tag becomes a filter", await R.get_by_text("My tags").count() >= 1)
        await R.get_by_role("button", name="Edit", exact=True).click()
        there = R.locator(f"button[data-id='{pg.url.split('#')[1]}']")
        await R.get_by_role("button", name="Remove", exact=True).click()
        await pg.wait_for_timeout(500)
        on_server = lambda: s.page.evaluate("fetch('/api/dashboards?d=recipes').then((r) => r.json()).then((d) => d.items.length)")
        ok("removing a post hides it, and keeps its video while you can undo", await there.count() == 0 and await on_server() == len(items))
        await N.get_by_role("button", name="Undo").first.click()
        await pg.wait_for_timeout(200)
        ok("Undo brings it back", await there.count() == 1 and await on_server() == len(items))
        await there.click()
        await R.get_by_role("button", name="Edit", exact=True).click()
        await R.get_by_role("button", name="Remove", exact=True).click()
        await pg.reload()
        await pg.wait_for_timeout(1500)
        ok("closing the page first still removes it", await on_server() == len(items) - 1 and await there.count() == 0)

        # Room around an app: some desktop on each side, and it stops before the icons
        around = await s.box("dashboards/recipes")
        ok("an app leaves some desktop on each side", around[0] >= 100 and around[0] + around[2] <= 1440 - 100, around)

        # Browsing by picture
        await R.get_by_role("button", name="Pictures", exact=True).click()
        wall = R.get_by_label("Pictures of recipes")
        await wall.locator("img").nth(4).wait_for(timeout=30000)
        ok("saved videos turn into pictures", await wall.locator("button[data-id]").count() >= 34, await wall.locator("button[data-id]").count())
        ok("a recipe without a video shows its name", "Lemon Orzo" in await wall.locator("button[data-id]").nth(1).inner_text())
        third = wall.locator("button[data-id]").nth(2)
        await third.hover()
        await wall.locator("video").wait_for(timeout=5000)
        await pg.wait_for_timeout(900)
        ok("the one under the mouse plays, without sound", await wall.evaluate("e => [...e.querySelectorAll('video')].map(v => [v.muted, v.paused, v.currentTime > 0]).join()") == "true,false,true")
        await wall.locator("button[data-id]").nth(3).hover()
        await pg.wait_for_timeout(700)
        ok("only one plays at a time", await wall.locator("video").count() == 1 and await third.locator("video").count() == 0)
        await wall.evaluate("e => e.scrollTo(0, 700)")
        await pg.wait_for_timeout(400)
        await wall.locator("button[data-id]").nth(12).click()
        await R.get_by_role("button", name="Back to pictures").click()
        ok("coming back from a recipe keeps your place", await wall.evaluate("e => e.scrollTop") > 500)
        await R.get_by_role("button", name=re.compile("^Desserts")).click()
        ok("categories work on pictures too", await wall.locator("button[data-id]").count() == 4)
        await R.get_by_role("button", name=re.compile("^All recipes")).click()
        touch = {"pointerType": "touch", "clientX": 300, "clientY": 300, "bubbles": True}
        fourth = wall.locator("button[data-id]").nth(3)
        await fourth.dispatch_event("pointerdown", touch)
        await pg.wait_for_timeout(1200)
        ok("a resting finger plays it bigger", await R.get_by_role("status").locator("video").count() == 1)
        await fourth.dispatch_event("pointerup", touch)
        await fourth.dispatch_event("click", {"bubbles": True})
        await pg.wait_for_timeout(300)  # it goes back into its place first
        ok("and letting go doesn't open it", await R.get_by_role("status").locator("video").count() == 0 and "#" not in pg.url)
        await s.go("/dashboards/recipes", 1200)
        ok("it opens the way you left it", await wall.is_visible())
        await R.get_by_role("button", name="List", exact=True).click()

        # Names from AI
        await R.locator("button[data-id=Fake0000002]").click()
        await R.get_by_role("button", name="Edit", exact=True).click()
        await R.get_by_role("button", name="Have AI name it").click()
        await pg.wait_for_function("document.querySelector('#edit-title')?.value === 'Corn and Chicken Bowl'", timeout=15000)
        ok("AI can name a post again, and pick its category", await R.locator("#edit-kind").input_value() == "mains" and await R.get_by_role("heading", name="Corn and Chicken Bowl").count() == 1)
        await R.locator("#edit-title").fill("Smashed Turkey Tacos")
        await R.locator("#edit-kind").select_option("wraps")
        await R.get_by_role("button", name="Save", exact=True).click()
        await pg.wait_for_timeout(400)

        # Adding by link
        async def paste(link):
            await pg.locator("header").first.get_by_role("button", name="Add a link").click()
            await R.get_by_label("Add a recipe from YouTube or Instagram").fill(link)
            await pg.keyboard.press("Enter")
            await pg.wait_for_timeout(500)
        await paste("https://example.com/soup")
        ok("a link from somewhere else says so", "isn't a link to a YouTube video" in await R.get_by_role("alert").inner_text())
        await R.get_by_role("button", name="Cancel").click()
        await paste("https://youtu.be/madeupvid01")
        words = await R.inner_text()
        ok("a YouTube link becomes a recipe", "2 salmon fillets" in words and "@madeup-kitchen" in words and "Open on YouTube" in words and "AI wrote" not in words)
        ok("and plays in YouTube's player", await R.locator('iframe[src="https://www.youtube-nocookie.com/embed/madeupvid01"]').count() == 1)
        await paste("https://www.youtube.com/shorts/madeupvid02")
        ok("you can see AI at work", "watching the video" in await R.inner_text())
        await R.get_by_role("heading", name="Grandma's Tomato Pasta").wait_for(timeout=8000)
        ok("and what it wrote is marked", "AI wrote this" in await R.inner_text() and "300 g spaghetti" in await R.inner_text())
        await paste("https://youtu.be/madeupvid05")
        await R.get_by_role("alert").wait_for(timeout=8000)
        ok("a used up free limit says so, and you can still write it", "free limit" in await R.get_by_role("alert").inner_text() and await R.get_by_role("button", name="Write the recipe").count() == 1)
        await paste("https://www.instagram.com/reel/NewSave1/")
        ok("an Instagram link is saved with what's known", "only the link is saved" in await R.inner_text())
        await paste("https://youtu.be/madeupvid01")
        ok("pasting one that's here opens it", "already here" in await N.inner_text() and pg.url.endswith("#yt-madeupvid01"))
        await R.get_by_role("link", name="recipes", exact=True).click()

        # Windows
        a = await s.box(name)
        await s.drag(a[0] + a[2] - 2, a[1] + 400, -500, 0)
        b = await s.box(name)
        ok("dragging the right edge resizes", b[2] == a[2] - 500 and b[0] == a[0], (a, b))
        await s.drag(b[0] + 2, b[1] + b[3] - 2, 120, -200)
        c = await s.box(name)
        ok("so does a corner", abs(c[0] - b[0] - 120) < 2 and abs(c[3] - b[3] + 200) < 2, (b, c))
        await s.drag(c[0] + c[2] - 2, c[1] + 200, -2000, 0)
        c = await s.box(name)
        ok("down to a smallest size", c[2] == 360, c)
        await s.drag(c[0] + 150, c[1] + 10, 3000, 3000)
        d = await s.box(name)
        ok("a window can't be dragged off screen", d[0] <= 1290 and d[1] <= 872, d)
        await pg.set_viewport_size({"width": 800, "height": 600})
        await pg.wait_for_timeout(300)
        e = await s.box(name)
        ok("it follows a smaller browser", e[0] <= 650 and e[1] <= 572, e)
        await pg.set_viewport_size({"width": 1440, "height": 900})
        await pg.wait_for_timeout(300)
        ok("and goes back", await s.box(name) == d)

        # Tabs, and addresses that aren't pages
        icon = lambda: pg.locator("link[rel=icon]").get_attribute("href")
        await s.follow("/tracker")
        icons = [await icon()]
        ok("the tab says where you are", await pg.title() == "tracker · jesal.zip", await pg.title())
        await s.follow("/tracker/items#anagram-groups")
        ok("and what's open", await pg.title() == "Anagram Groups · jesal.zip", await pg.title())
        await s.follow("/tracker/drill?id=py-retry")
        ok("also a drill", await pg.title() == "Decorator: retry · jesal.zip", await pg.title())
        await s.follow("/dashboards/recipes#Fake0000001")
        icons.append(await icon())
        ok("and a recipe", "Lemon Orzo" in await pg.title(), await pg.title())
        await s.follow("/")
        icons.append(await icon())
        ok("each app has its own tab icon", len(set(icons)) == 3 and icons[2] == "/winrar_crop.png", [i[-60:] for i in icons])
        s.errors.append("skip")
        answer = await pg.goto(BASE + "/no/such-file")
        await pg.wait_for_timeout(700)
        while s.errors.pop() != "skip":  # the browser itself reports the 404
            pass
        lost = s.window("File not found")
        ok("a wrong address says so", answer.status == 404 and "jesal.zip/no/such-file" in await lost.inner_text(), answer.status)
        await lost.get_by_role("link", name="Go home").click()
        await pg.wait_for_timeout(300)
        ok("with a way home", pg.url == BASE + "/" and await lost.count() == 0 and await s.window("README.md").is_visible())

        # The zip. It's a new visit in a tab of its own
        async def visit(motion="no-preference"):
            ctx = await s.browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion=motion)
            await stay_local(ctx)
            tab = await ctx.new_page()
            tab.on("pageerror", lambda e: s.errors.append(str(e)[:300]))
            await tab.goto(BASE + "/")
            return tab, tab.get_by_role("button", name="Open jesal.zip"), tab.locator('section[aria-label="README.md"]')
        tab, zipped, readme = await visit()
        await zipped.focus()
        await tab.keyboard.press("Enter")
        await tab.get_by_role("button", name="Cancel").click()
        ok("Cancel goes back to the zip", await zipped.count() == 1 and await readme.count() == 0)
        await tab.wait_for_timeout(1200)
        ok("and it stays there", await zipped.count() == 1)
        start = time.time()
        await zipped.click(force=True)
        await readme.wait_for(state="visible")
        ok("the zip opens in about a second", time.time() - start < 1.3, time.time() - start)
        await tab.reload()
        ok("a reload stays open", await readme.is_visible() and await zipped.count() == 0)
        await tab.context.close()
        tab, zipped, readme = await visit("reduce")
        await zipped.click()
        ok("with less motion it opens right away", await readme.is_visible() and await tab.get_by_text("Expanding").count() == 0)
        a, b = await tab.locator("canvas").first.evaluate("c => c.toDataURL()"), None
        await tab.wait_for_timeout(1200)
        b = await tab.locator("canvas").first.evaluate("c => c.toDataURL()")
        ok("and the background holds still", a == b)
        await tab.context.close()

        # Getting around
        await pg.evaluate("window.__same = 1")
        await s.follow("/tracker")
        await s.follow("/")
        await pg.go_back()
        await pg.wait_for_timeout(300)
        ok("back goes to the tracker, without loading the page again", pg.url.endswith("/tracker") and await pg.evaluate("window.__same") == 1, pg.url)

        # The menu bar
        bar = pg.locator("header").first
        await pg.evaluate("window.__same = 1")
        await s.follow("/dashboards/recipes")
        async with pg.expect_file_chooser(timeout=3000):
            await bar.get_by_role("button", name="Import a file").click()
        ok("the menu can import a file", True)
        await s.follow("/tracker/drill?id=cpp-log-line")
        await bar.get_by_role("button", name="Log an attempt").click()
        await pg.wait_for_timeout(700)
        ok("Log an attempt works from a drill", pg.url.endswith("/tracker#log-attempt") and await pg.evaluate("document.activeElement.placeholder || ''") == "Search NeetCode, e.g. duplicate integer")
        await bar.get_by_role("link", name="jesal.zip").click()
        await s.unzip()
        ok("jesal.zip goes home", pg.url == BASE + "/" and await s.window("README.md").is_visible())
        await bar.get_by_role("button", name="Open resume").click()
        ok("Open resume brings it to the front", await pg.title() == "jesal.zip" and await s.window("resume.pdf").evaluate("e => +e.style.zIndex > Math.max(...[...document.querySelectorAll('section')].filter(x => x !== e).map(x => +x.style.zIndex))"))

        # The dock and the three buttons
        dock = pg.get_by_role("navigation", name="Dock")
        desk = pg.get_by_role("navigation", name="Desktop")
        README = s.window("README.md")
        async def press(what):
            await pg.get_by_role("button", name=what, exact=True).click()
            await pg.wait_for_timeout(300)  # while the window moves
        # The cards on home, and the numbers on the icons
        due = lambda ps: [p for p in ps["problems"].values() if not p["mastered"] and p["next"] <= time.strftime("%Y-%m-%d")]
        waiting = len(due(await problems()))
        cards = pg.locator("[data-widget]")
        reviews, recipe = cards.filter(has_text="reviews due"), cards.filter(has_text="From your recipes")
        ok("home says how many reviews are due", waiting > 1 and await reviews.locator("h2").inner_text() == str(waiting), waiting)
        ok("so does the dock", await dock.get_by_label(f"Tracker, minimized, {waiting} due").count() == 1, [await a.get_attribute("aria-label") for a in await dock.locator("a").all()])
        name = await reviews.locator("li a").first.inner_text()
        await reviews.locator("li a").first.click()
        await pg.wait_for_timeout(600)
        ok("a review on home opens that review", name.split("\n")[0].upper() == await title.inner_text(), (name, await title.inner_text()))
        await article.get_by_role("button", name="Clean").click()
        await pg.wait_for_timeout(500)
        ok("rating it takes one off the dock", await dock.get_by_label(f"Tracker, open, {waiting - 1} due").count() == 1)
        await bar.get_by_role("link", name="jesal.zip").click()
        await pg.wait_for_timeout(300)
        waiting -= 1
        ok("and off home", await reviews.locator("h2").inner_text() == str(waiting))
        await N.get_by_role("button", name="Undo").first.click()
        await pg.wait_for_timeout(700)
        await s.follow("/")
        await pg.wait_for_timeout(300)
        waiting += 1
        ok("Undo puts it back there too", await reviews.locator("h2").inner_text() == str(waiting), await reviews.locator("h2").inner_text())
        seen = []
        for _ in range(5):
            await s.go("/", 900)
            seen.append(await recipe.get_by_role("link").get_attribute("href"))
        ok("every reload shows another recipe", len(set(seen)) == 5, seen)
        await s.follow("/tracker")
        await s.follow("/")
        ok("but coming back to home keeps the one you saw", await recipe.get_by_role("link").get_attribute("href") == seen[-1])
        its = await recipe.get_by_role("link").get_attribute("href")
        await recipe.get_by_role("link").click()
        await pg.wait_for_timeout(500)
        ok("the recipe on home opens that recipe", its.startswith("/dashboards/recipes#") and pg.url == BASE + its, pg.url)
        await pg.evaluate("localStorage.setItem('jesal.zip/seen', JSON.stringify({ recipes: Date.now() - 2.5 * 36e5, workouts: 1 }))")
        await s.go("/", 1500)
        ok("new saves show on the Dashboards icon", await dock.locator("[data-dock=dashboards]").get_attribute("aria-label") in [f"Dashboards, minimized, {n} new" for n in range(1, 9)], await dock.locator("[data-dock=dashboards]").get_attribute("aria-label"))
        await dock.get_by_label("Dashboards").click()
        await pg.wait_for_timeout(900)
        ok("until you've looked", await dock.locator("[data-dock=dashboards]").get_attribute("aria-label") == "Dashboards, open")
        await s.go("/", 1200)
        ok("home has an icon for everything", [await a.inner_text() for a in await desk.locator("a, button").all()] == ["README.md", "me.jpg", "resume.pdf", *([f"{waiting}\nTracker"] if waiting else ["Tracker"]), "Dashboards", "Music"])
        at = await s.box("README.md")
        await press("Close README.md")
        ok("red closes a window", not await README.is_visible() and await dock.get_by_label("README.md", exact=True).count() == 1)
        await desk.get_by_text("README.md").click()
        await pg.wait_for_timeout(200)
        ok("its icon opens it again where it was", await s.box("README.md") == at)
        await press("Minimize README.md")
        await pg.wait_for_timeout(400)
        ok("yellow puts it in the dock", not await README.is_visible() and await dock.get_by_label("README.md, minimized").count() == 1)
        await dock.get_by_label("README.md, minimized").click()
        await pg.wait_for_timeout(400)
        ok("and the dock brings it back", await s.box("README.md") == at)
        await press("Expand README.md")
        await pg.wait_for_timeout(400)
        ok("green fills the browser", await s.box("README.md") == [0, 28, 1440, 872], await s.box("README.md"))
        ok("and the dock gets out of the way", (await dock.bounding_box())["y"] >= 899)
        await pg.mouse.move(700, 899)
        await pg.wait_for_timeout(400)
        ok("until the pointer reaches the bottom", (await dock.bounding_box())["y"] < 850)
        await pg.mouse.move(700, 300)
        await pg.wait_for_timeout(400)
        await README.locator("h1").dblclick()
        await pg.wait_for_timeout(300)
        ok("double-clicking the title bar puts it back", await s.box("README.md") == at)
        kept = lambda: pg.evaluate("JSON.parse(sessionStorage.getItem('jesal.zip/windows/v1')).resume.box")
        x, y, w, _ = await s.box("resume.pdf")
        await s.drag(x + w / 2, y + 12, 2, 0)
        ok("a click on a title bar that slips a little doesn't move the window", await kept() is None, await kept())
        await pg.evaluate("document.querySelector('[data-window=resume] [aria-label^=Minimize]').click()")
        await pg.wait_for_timeout(60)
        await pg.evaluate("document.querySelector('[data-dock=resume]').click()")
        await pg.wait_for_timeout(400)
        ok("the dock brings a window back that's still minimizing", await s.window("resume.pdf").is_visible())
        flashes = await pg.evaluate("""async () => {
            const el = document.querySelector("[data-window=resume]"), full = el.getBoundingClientRect().width;
            let small = false, flashes = 0;
            el.querySelector("[aria-label^=Minimize]").click();
            for (const end = performance.now() + 500; performance.now() < end; ) {
                await new Promise(requestAnimationFrame);
                const w = el.getBoundingClientRect().width;
                if (w && w < full / 2) small = true;
                else if (w && small) flashes++;
            }
            document.querySelector("[data-dock=resume]").click();
            return small ? flashes : "it didn't move";
        }""")
        ok("a window doesn't flash at full size once it's in the dock", flashes == 0, flashes)
        ok("only a mouse gets hover styles", await pg.evaluate("""() => {
            const bare = (rules, mouse) => [...rules].reduce((n, r) => n + (r.media ? bare(r.cssRules, mouse || r.media.mediaText.includes("hover")) : r.selectorText?.includes(":hover") && !mouse ? 1 : 0), 0);
            return [...document.styleSheets].reduce((n, sheet) => n + bare(sheet.cssRules), 0);
        }""") == 0)
        kept_notice = await pg.evaluate("""async () => {
            const { notify } = await import("/src/desktop/notify.js");
            const tab = (hidden) => { Object.defineProperty(document, "hidden", { value: hidden, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); };
            notify("Removed something", { undo() {} });
            tab(true);
            await new Promise((r) => setTimeout(r, 8500));
            const there = document.querySelectorAll("[data-notice]").length;
            tab(false);
            return there;
        }""")
        ok("Undo waits while you're in another tab", kept_notice == 1)
        await gone()
        await dock.get_by_label("Dashboards").click()
        await s.follow("/dashboards/recipes")
        await R.locator("button[data-id]:visible").nth(2).click()
        post = pg.url
        await dock.get_by_label("Tracker").click()
        ok("one click from a recipe to the tracker", "/tracker" in pg.url)
        await dock.get_by_label("Dashboards").click()
        ok("and back to the same recipe", pg.url == post)
        path = R.get_by_role("navigation", name="Path")
        await path.get_by_role("link", name="recipes", exact=True).click()
        ok("the dashboard's own name closes the open post", pg.url == BASE + "/dashboards/recipes" and await path.get_by_role("link").all_inner_texts() == ["jesal.zip", "dashboards"])
        await pg.go_back()
        await pg.wait_for_timeout(200)
        await press("Minimize dashboards/recipes")
        await pg.wait_for_timeout(500)
        ok("minimizing an app goes home", pg.url == BASE + "/" and not await R.is_visible())
        await dock.get_by_label("Dashboards, minimized").click()
        ok("and it comes back as you left it", pg.url == post and await R.is_visible())
        await press("Close dashboards/recipes")
        ok("closing an app goes home", pg.url == BASE + "/" and await R.count() == 0)
        await s.follow("/tracker/drills#py-retry")
        await T.get_by_role("link", name="Open drill").last.click()
        await press("Close tracker/drills/py-retry")
        ok("closing a drill goes back to where you opened it", pg.url == BASE + "/tracker/drills#py-retry", pg.url)

        # Music
        M = pg.locator('section[data-window="music"]')
        await s.follow("/")
        ok("home says what's playing", "Playing now" in await pg.locator("[data-widget][aria-label=Music]").inner_text())
        await pg.locator("[data-widget][aria-label=Music] a").click()
        await M.locator("button[data-id]").nth(1).click()
        ok("Music opens from home, and a song has a Spotify link", "/music#" in pg.url and (await M.get_by_role("link", name="Find on Spotify").get_attribute("href")).startswith("https://open.spotify.com/search/"), pg.url)
        many = await M.locator("button[data-id]").count()
        await M.get_by_role("button", name="Show older").click()
        await pg.wait_for_timeout(500)
        ok("older songs come after the ones there", await M.locator("button[data-id]").count() == many + 40, many)
        await M.get_by_role("link", name="Artists", exact=True).click()
        await M.get_by_role("button", name="All time").click()
        await M.locator("button[data-id]").first.click()
        ok("an artist has the songs played most", pg.url.endswith("/music/artists#The%20Made%20Ups") and "MOST PLAYED SONGS" in (await M.locator("article").inner_text()).upper(), pg.url)
        await s.follow("/tracker/drills#py-retry")

        async def half_typed(text):
            await s.follow("/tracker#log-attempt")
            await log.get_by_label("NeetCode problem").fill("valid sudoku")
            await pg.wait_for_timeout(200)
            await pg.keyboard.press("Enter")
            await log.locator("textarea").fill(text)
        await half_typed("half a thought")
        await press("Close tracker/today")
        await dock.get_by_label("Tracker").click()
        await pg.wait_for_timeout(900)
        ok("closing the tracker keeps what you typed", await log.locator("textarea").input_value() == "half a thought")

        # Signing in
        box = pg.get_by_role("dialog", name="Sign in")

        async def sign_in(step):
            await box.get_by_label("Google Authenticator code").fill(code(step))
            await box.get_by_role("button", name="Sign in", exact=True).click()
            await box.wait_for(state="detached")
            await pg.wait_for_timeout(500)
        await half_typed("typed before it ran out")
        await pick("max-water-container")
        await pg.wait_for_timeout(500)
        await pg.context.clear_cookies()
        await article.get_by_role("button", name="Clean").first.click()
        await box.wait_for()
        ok("when the sign-in runs out it asks on top of what you have open", "ran out" in await box.inner_text() and await T.is_visible())
        await sign_in(-1)
        ok("and you carry on where you were", await title.inner_text() == "MAX WATER CONTAINER" and await log.locator("textarea").input_value() == "typed before it ran out")
        await article.get_by_role("button", name="Clean").first.click()
        await pg.wait_for_timeout(500)
        ok("rating works again", (await problems())["problems"]["max-water-container"]["stage"] == 2)
        other = await pg.context.new_page()
        await other.goto(BASE + "/tracker")
        await other.locator('section[data-window="tracker"]').wait_for()
        # Search, by keyboard alone
        find = pg.get_by_role("dialog", name="Search")
        found = lambda: find.locator("[aria-selected=true]").inner_text()
        await s.go("/", 1200)
        asked = []
        pg.on("request", lambda r: asked.append(r.url.replace(BASE, "")))
        await pg.wait_for_timeout(300)
        ok("search loads nothing until you open it", not [u for u in asked if "pattern-list" in u or "?d=" in u], asked)
        await pg.keyboard.press("Control+k")
        await find.wait_for()
        ok("Ctrl+K opens search, ready to type", await pg.evaluate("document.activeElement.getAttribute('role')") == "combobox")
        ok("and starts with the pages", await find.get_by_role("group").count() == 1 and await find.get_by_role("option", name="Schedule").count() == 1)
        await pg.keyboard.type("search a 2d")
        await find.get_by_role("group", name="Problems").wait_for()
        await pg.keyboard.press("Enter")
        await pg.wait_for_timeout(900)
        ok("Enter opens a problem in the tracker", pg.url.startswith(BASE + "/tracker/") and "SEARCH" in await title.inner_text() and await find.count() == 0, pg.url)
        await pg.keyboard.press("Control+k")
        await pg.keyboard.type("sliding window")
        await pg.wait_for_timeout(300)
        ok("results are grouped, the closest first", [await g.get_attribute("aria-label") for g in await find.get_by_role("group").all()][:2] == ["Patterns", "Problems"])
        first = await found()
        await pg.keyboard.press("ArrowDown")
        second = await found()
        await pg.keyboard.press("ArrowUp")
        ok("the arrows go through them", first != second and await found() == first, (first, second))
        await pg.keyboard.press("Enter")
        try:  # a slow computer can take a second to draw the whole list
            await pg.wait_for_function("document.activeElement.dataset.pattern === 'Sliding Window'", timeout=5000)
        except Exception:
            pass
        ok("a pattern opens in the list", await pg.locator("button[data-pattern='Sliding Window']").get_attribute("aria-expanded") == "true" and await pg.evaluate("document.activeElement.dataset.pattern") == "Sliding Window", pg.url)
        # One NeetCode has that isn't in the pattern list
        lone = await pg.evaluate("""async () => {
          const [c, p] = await Promise.all(["/neetcode-catalog.json", "/pattern-list.json"].map((u) => fetch(u).then((r) => r.json())));
          const listed = new Set(p.rows.map((r) => r[0]));
          return c.rows.find((r) => !listed.has(r[0]) && r[1].length > 20).slice(0, 2);
        }""")
        await pg.keyboard.press("Control+k")
        await pg.keyboard.type(lone[1])
        await pg.wait_for_timeout(1000)
        await pg.keyboard.press("Enter")
        await pg.wait_for_timeout(1500)
        ok("a problem that's in no list opens too, ready to log", (await title.inner_text()).upper() == lone[1].upper() and await article.get_by_role("button", name="Clean").count() == 1, (lone, await title.inner_text()))
        await pg.keyboard.press("Control+k")
        await pg.keyboard.type("gochujang bowl 2")
        await pg.wait_for_timeout(1000)
        await pg.keyboard.press("Enter")
        await pg.wait_for_timeout(1500)
        ok("a recipe opens in its dashboard", pg.url.startswith(BASE + "/dashboards/recipes#") and await R.get_by_role("heading", name="Crispy Gochujang Chicken Bowl 2").count() == 1, pg.url)
        await pg.keyboard.press("Control+k")
        await pg.keyboard.type("resume")
        await pg.keyboard.press("Enter")
        await pg.wait_for_timeout(500)
        ok("a file opens on home", pg.url == BASE + "/" and await pg.evaluate("document.activeElement.dataset.window") == "resume", pg.url)
        await pg.keyboard.press("Control+k")
        await pg.keyboard.type("zzqq")
        await pg.wait_for_timeout(500)
        ok("it says when there's nothing", "Nothing found" in await find.get_by_role("status").inner_text())
        await pg.keyboard.press("Escape")
        ok("Escape closes it and you're back where you were", await find.count() == 0 and await pg.evaluate("document.activeElement.dataset.window") == "resume")
        await pg.keyboard.press("Control+k")
        await pg.keyboard.type("merge dicts")
        await pg.wait_for_timeout(500)
        await find.get_by_role("group", name="Drills").get_by_role("option").first.click()
        await D.locator(".monaco-editor .view-lines").wait_for(timeout=30000)
        ok("a drill opens as a drill", "/tracker/drill?id=" in pg.url, pg.url)
        await D.locator(".view-lines").click()
        await pg.keyboard.press("Control+k")
        await pg.wait_for_timeout(200)
        ok("in the editor those keys are the editor's", await find.count() == 0)
        await bar.get_by_role("button", name="Search").click()
        ok("the menu bar opens it from there", await find.count() == 1)
        await pg.keyboard.press("Escape")
        await s.go("/tracker")
        await T.wait_for()
        await pg.evaluate("window.__same = 1")
        await bar.get_by_role("button", name="Sign out").click()
        await pg.wait_for_timeout(700)
        ok("signing out closes the tracker and goes home", pg.url == BASE + "/" and await T.count() == 0 and await dock.get_by_label("Tracker").count() == 0 and await pg.evaluate("window.__same") == 1)
        ok("in every open tab", other.url == BASE + "/" and await other.locator('section[data-window="tracker"]').count() == 0, other.url)
        await other.close()
        await s.go("/tracker")
        ok("a private page shows nothing but the sign-in", await box.count() == 1 and await T.count() == 0 and "Max Water" not in await pg.inner_text("body"))
        await box.get_by_role("button", name="Close sign in").click()
        ok("closing that goes home", pg.url == BASE + "/" and await box.count() == 0)
        await s.go("/tracker/drill?id=py-merge")
        await box.get_by_label("Google Authenticator code").fill("000000")
        await box.get_by_role("button", name="Sign in", exact=True).click()
        await pg.wait_for_timeout(400)
        ok("a wrong code says so", "didn't work" in await box.inner_text())
        await sign_in(0)
        ok("signing in lands where you were headed", pg.url == BASE + "/tracker/drill?id=py-merge" and await D.is_visible())
        ok("no errors on any page", not s.errors, s.errors)


async def visitor_clicks():
    async with Session(1440, 900) as s:
        pg = s.page
        for n in (2, 3):  # the pictures you'd have made when you browsed
            await pg.evaluate("id => fetch('/api/dashboard-video?d=recipes&id=' + id, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{\"pictures\":true}' })", f"Fake000000{n}")
        await pg.context.clear_cookies()
        await pg.context.grant_permissions(["clipboard-read", "clipboard-write"])
        R = s.window("dashboards/recipes")
        dock = pg.get_by_role("navigation", name="Dock")
        await s.go("/dashboards/recipes/Fake0000000")
        ok("a visitor can open a link to one recipe", await R.get_by_role("heading", name="Crispy Gochujang Chicken Bowl").count() == 1 and "450 g chicken thighs" in await R.inner_text())
        ok("its name is in the page the link opens", 'og:title" content="Crispy Gochujang Chicken Bowl"' in await pg.evaluate("fetch('/dashboards/recipes/Fake0000000').then((r) => r.text())"))
        words = await R.inner_text()
        ok("without anything to change", not any(w in words for w in ("Edit", "Change tags", "Import", "Original caption")), words)
        await R.get_by_role("button", name="Copy link").click()
        ok("Copy link copies its address", await pg.evaluate("navigator.clipboard.readText()") == BASE + "/dashboards/recipes/Fake0000000")
        await R.get_by_role("button", name="High protein").first.click()
        await R.get_by_label("Search recipes").fill("gochujang")
        await pg.wait_for_timeout(200)
        ok("filters and search work", await R.locator("button[data-id]").count() == 4)
        await R.locator("button[data-id]").nth(1).click()
        ok("so does opening another one", pg.url == BASE + "/dashboards/recipes#Fake0000010", pg.url)
        await s.go("/dashboards/recipes", 1200)
        await R.get_by_role("button", name="Pictures", exact=True).click()
        wall = R.get_by_label("Pictures of recipes")
        await wall.locator("img[src*='Fake0000002.jpg']").wait_for(timeout=10000)
        await wall.locator("button[data-id=Fake0000002]").hover()
        await pg.wait_for_timeout(700)
        ok("a visitor can browse by picture, without the clips", await wall.locator("video").count() == 0 and "Making pictures" not in await R.inner_text())
        await wall.locator("button[data-id=Fake0000002]").click()
        ok("and a recipe still plays in its own site's player", await R.locator("iframe[src*='instagram.com/reel/Fake0000002']").count() == 1 and await R.locator("video").count() == 0)
        ok("the dock has what's public", [await a.get_attribute("aria-label") for a in await dock.locator("a, button").all()] == ["README.md", "me.jpg", "resume.pdf", "Dashboards, open", "Music"])
        await s.follow("/dashboards")
        ok("the folder only has public dashboards", await s.window("dashboards").locator("li").count() == 1)
        await s.go("/dashboards/workouts")
        box = pg.get_by_role("dialog", name="Sign in")
        ok("a private dashboard only shows the sign-in", await box.count() == 1 and await pg.locator("section[data-window=dashboards]").count() == 0 and "Workouts" not in await pg.inner_text("body"))
        await box.get_by_label("Google Authenticator code").fill(code(1))
        await box.get_by_role("button", name="Sign in", exact=True).click()
        await s.window("dashboards/workouts").wait_for()
        ok("and opens once you're signed in", True)
        await s.follow("/dashboards/recipes#Fake0000001")
        ok("signed in you can edit again", await R.get_by_role("button", name="Edit", exact=True).count() == 1)
        # Home for a visitor: one public recipe, and nothing about what's due or new
        await pg.context.clear_cookies()
        asked = []
        pg.on("request", lambda r: asked.append(r.url.replace(BASE, "")))
        await pg.evaluate("localStorage.setItem('jesal.zip/signed-in', 'yes')")  # the sign-in ran out since last time
        await s.go("/", 2000)
        cards = pg.locator("[data-widget]")
        ok("a visitor's home has two cards, a recipe and what's playing", await cards.count() == 2 and "From my recipes" in " ".join(await cards.all_inner_texts()), await cards.count())
        ok("and no numbers anywhere", not [x for x in [await a.get_attribute("aria-label") or await a.inner_text() for a in await pg.locator("nav[aria-label=Dock] a, nav[aria-label=Desktop] a").all()] if any(c.isdigit() for c in x)])
        ok("home doesn't ask for anything private, or every saved post", not [u for u in asked if u.startswith(("/api/problems", "/api/settings", "/api/inbox", "/api/dashboards?d="))], [u for u in asked if "/api/" in u])
        ok("and doesn't ask you to sign in", await pg.get_by_role("dialog", name="Sign in").count() == 0)
        find = pg.get_by_role("dialog", name="Search")
        asked.clear()
        await pg.keyboard.press("Control+k")
        await pg.wait_for_timeout(1200)
        names = await find.inner_text()
        ok("a visitor's search has the public pages only", "resume.pdf" in names and "Recipes" in names and not any(x in names for x in ("Tracker", "Schedule", "Workouts", "Settings")), names)
        await pg.keyboard.type("bowl")
        await pg.wait_for_timeout(300)
        ok("and public recipes", [await g.get_attribute("aria-label") for g in await find.get_by_role("group").all()] == ["Recipes"])
        await pg.keyboard.press("Control+a")
        await pg.keyboard.type("two sum")
        await pg.wait_for_timeout(300)
        ok("but no problems, and it never asks for them", "Nothing found" in await find.inner_text() and not [u for u in asked if "problems" in u or "patterns" in u or "catalog" in u or "practice" in u], asked)
        await pg.keyboard.press("Escape")
        ok("no errors for a visitor", not s.errors, s.errors)


async def phone_clicks():
    async with Session(390, 844) as s:
        pg = s.page
        path = pg.get_by_role("navigation", name="Path")
        await s.go("/tracker/drill?id=py-merge")
        ok("on a phone the title bar shows the path", await path.inner_text() == "tracker\n›\ndrills\n›\nMerge dicts", await path.inner_text())
        D = s.window("tracker/drills/py-merge")
        tab = lambda name: D.get_by_role("tab", name=name)
        ok("a drill on a phone starts with the question", await D.get_by_label("Question").is_visible() and not await D.get_by_label("Your code", exact=True).is_visible())
        await tab("Code").tap()
        await pg.wait_for_selector(".monaco-editor textarea, .monaco-editor .native-edit-context", timeout=15000, state="attached")
        await D.locator(".view-lines").tap()
        await pg.keyboard.type("x = 1")
        await D.get_by_role("button", name="Run tests").tap()
        await pg.wait_for_timeout(700)
        ok("running the tests goes to the results", await tab("Results").get_attribute("aria-selected") == "true" and await D.get_by_label("Results", exact=True).is_visible())
        await tab("Code").tap()
        ok("and your code is still under Code", "x = 1" in (await D.locator(".view-lines").inner_text()).replace("\xa0", " "))
        await path.get_by_role("link", name="tracker").click()
        ok("and its parts are links", pg.url == BASE + "/tracker", pg.url)
        await pg.wait_for_timeout(900)
        T = s.tracker()
        rows = T.locator("button[data-id]")
        n = await rows.count()
        first, second = [(await rows.nth(i).locator("span span").first.inner_text()).upper() for i in (0, 1)]
        ok("the tracker starts with the list", n >= 2 and not await T.locator("article").is_visible(), n)
        await rows.first.tap()
        await pg.wait_for_timeout(500)
        ok("one tap opens one, over the list", await T.locator("article h2").inner_text() == first and not await T.locator("aside").is_visible())
        await T.get_by_role("button", name="Clean").tap()
        await pg.wait_for_timeout(500)
        ok("rating it opens the next one", await T.locator("article h2").inner_text() == second)
        await T.get_by_role("button", name="Back to list").tap()
        ok("and the list is one tap back", pg.url == BASE + "/tracker" and await rows.count() == n - 1, pg.url)
        await T.get_by_role("button", name="Log an attempt").tap()
        ok("logging is there on a phone too", await T.get_by_label("NeetCode problem").is_visible())
        await s.go("/tracker/settings")
        name = await T.get_by_role("link", name="Settings").bounding_box()
        ok("the section you're on is in sight", name["x"] >= 0 and name["x"] + name["width"] <= 390, name)
        await pg.get_by_role("button", name="Menu").click()
        await pg.get_by_role("button", name="Search", exact=True).click()
        find = pg.get_by_role("dialog", name="Search")
        await find.get_by_role("combobox").fill("lemon orzo")
        await find.get_by_role("option", name="Lemon Orzo").first.tap()
        await pg.wait_for_timeout(900)
        ok("search works from the menu on a phone", "/dashboards/recipes#" in pg.url and await find.count() == 0, pg.url)
        await s.follow("/tracker/patterns")
        await s.go("/dashboards/recipes#Fake0000001")
        await path.get_by_role("link", name="recipes").click()
        ok("closing a recipe from the path works there too", pg.url == BASE + "/dashboards/recipes")
        ok("nothing is wider than the phone", await pg.evaluate("document.documentElement.scrollWidth") <= 390)
        for at in ("", "/drills", "/patterns", "/schedule", "/items", "/settings", "#valid-tree"):
            await s.go("/tracker" + at, 900)
            wide = await T.evaluate("w => [...w.querySelectorAll('section, article, ul')].filter((e) => e.scrollWidth > 390).length")
            ok(f"nor in /tracker{at}", wide == 0, wide)
        ok("no errors on a phone", not s.errors, s.errors)


async def shots(sizes, dark, out):
    os.makedirs(out, exist_ok=True)
    for w, h in sizes:
        async with Session(w, h, dark) as s:
            for name, url in PAGES:
                await s.go(url, 2600)
                if name == "home":
                    await s.unzip()
                file = f"{out}/{name}-{w}{'-dark' if dark else ''}.png"
                await s.page.screenshot(path=file)
                print(file)
            ok(f"no errors at {w}", not s.errors, s.errors)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("what", choices=["clicks", "shots"])
    p.add_argument("sizes", nargs="*", default=["390x844", "768x1024", "1280x800", "1440x900", "1920x1080"])
    p.add_argument("--dark", action="store_true")
    p.add_argument("--out", default="/tmp/jesal-zip-shots")
    a = p.parse_args()
    server = subprocess.Popen(["node", "scripts/dev-signed-in.mjs"], stdout=subprocess.DEVNULL, env={**os.environ, "PORT": str(PORT)})
    try:
        for _ in range(60):
            try:
                urllib.request.build_opener(urllib.request.ProxyHandler({})).open(BASE + "/api/session", timeout=1)
                break
            except OSError:
                assert server.poll() is None, f"the local server stopped. Is port {PORT} in use?"
                time.sleep(0.5)
        if a.what == "clicks":
            asyncio.run(clicks())
            asyncio.run(phone_clicks())
            asyncio.run(visitor_clicks())
        else:
            asyncio.run(shots([tuple(map(int, x.split("x"))) for x in a.sizes], a.dark, a.out))
    finally:
        server.terminate()
    print(f"\n{len(failed)} failed" if failed else "\nall good")
    sys.exit(bool(failed))


if __name__ == "__main__":
    main()
