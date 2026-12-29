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

from playwright.async_api import async_playwright

PORT = int(os.environ.get("PORT", "5199"))
BASE = f"http://localhost:{PORT}"
CHROME = os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")
PAGES = [("tracker", "/tracker"), ("drill", "/tracker/drill?id=cpp-log-line"), ("recipes", "/dashboards/recipes#Fake0000001"), ("home", "/")]
failed = []


def ok(what, passed, got=""):
    print(("ok    " if passed else "FAIL  ") + what, "" if passed else got)
    if not passed:
        failed.append(what)


async def stay_local(ctx):
    """Nothing outside this computer: Instagram's player and analytics just don't load"""
    async def bucket(r):
        await r.fulfill(response=await r.fetch(url=BASE + "/made-up-bucket" + urllib.parse.urlparse(r.request.url).path))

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
        T = s.window("tracker")

        # The tracker
        await s.go("/tracker", 2000)
        rate = T.locator("li", has_text="Binary Search").first.get_by_role("button", name="Clean")
        says = (await rate.inner_text()).split("back ")[1]  # "in 30 days"
        await rate.click()
        await pg.wait_for_timeout(300)
        ok("a rating button says when it comes back, and it does", f"({says})" in await T.inner_text(), says)
        await pg.wait_for_timeout(500)
        r = (await problems())["problems"]["binary-search"]
        ok("rating a due problem saves", r["stage"] == 4 and r["attempts"][-1]["result"] == "ok", r)
        item = T.locator("li", has_text="Top K Elements").first
        await item.locator("textarea").fill("bucket sort")
        await item.get_by_role("button", name="Struggled").click()
        await pg.wait_for_timeout(600)
        ok("rating a new solve saves its note", (await problems())["problems"].get("top-k-elements-in-list", {}).get("note") == "bucket sort")
        ok("and takes it off the list", len((await s.api("/api/inbox"))["inbox"]) == 0)
        await pg.get_by_label("NeetCode problem").first.fill("valid parenthes")
        await pg.wait_for_timeout(200)
        await pg.keyboard.press("Enter")
        await T.locator("#log-attempt").get_by_role("button", name="Failed").click()
        await pg.wait_for_timeout(500)
        ok("logging an attempt saves", any("parenthes" in k for k in (await problems())["problems"]))
        await T.locator("tr", has_text="Valid Tree").get_by_role("button", name="Edit").click()
        await T.get_by_label("Key insight", exact=True).last.fill("union find")
        await T.get_by_role("button", name="Save", exact=True).click()
        await pg.wait_for_timeout(500)
        ok("editing saves", (await problems())["problems"]["valid-tree"]["note"] == "union find")
        row = T.locator("tr", has_text="Same Binary Tree")
        await row.get_by_role("button", name="Remove").click()
        await row.get_by_role("button", name="Remove it for good?").click()
        await pg.wait_for_timeout(500)
        ok("removing works", "same-binary-tree" not in (await problems())["problems"])
        await T.get_by_role("button", name="Stack").first.click()
        li = T.locator("li", has_text="Min").last
        await li.get_by_role("button", name="Move").click()
        await li.get_by_label("Pattern", exact=True).select_option("Trees")
        await li.get_by_role("button", name="Save").click()
        await pg.wait_for_timeout(400)
        ok("moving a problem to a pattern saves", len((await s.api("/api/patterns"))["custom"]) == 1)
        await pg.get_by_text("Going on a break?").click()
        await pg.get_by_role("button", name="Schedule break").click()
        await pg.wait_for_timeout(400)
        ok("a break can be scheduled", (await s.api("/api/settings"))["break"] is not None)
        await pg.get_by_role("button", name="Cancel break").click()
        await pg.wait_for_timeout(400)
        ok("and cancelled", (await s.api("/api/settings"))["break"] is None)
        async with pg.expect_download() as d:
            await pg.get_by_role("button", name="Download backup").click()
        ok("a backup downloads", "tracker-backup" in (await d.value).suggested_filename)

        # A drill
        drill = "/tracker/drill?id=py-merge"
        D = s.window("tracker/drills/py-merge")
        await s.follow(drill)
        await pg.wait_for_selector(".monaco-editor textarea, .monaco-editor .native-edit-context", timeout=15000, state="attached")
        await pg.wait_for_timeout(600)
        await pg.keyboard.type("def merge(*d): return {}")
        await s.follow("/tracker")
        before = await D.locator("header").inner_text()
        await pg.wait_for_timeout(1800)
        ok("a drill's clock stops while you're away", before == await D.locator("header").inner_text())
        await s.follow(drill)
        ok("typed code is still there", "def merge" in (await D.locator(".view-lines").inner_text()).replace("\xa0", " "))
        await D.get_by_role("button", name="Run tests").click()
        await pg.wait_for_timeout(800)
        ok("a run that can't reach the service keeps your code", "safe" in await D.inner_text())
        ok("Clean is locked until the tests pass", await D.get_by_role("button", name="Clean").is_disabled())
        tries = lambda p: len(p["problems"]["py-merge"]["attempts"])
        n = tries(await problems())
        await D.get_by_role("button", name="Failed").click()
        await pg.wait_for_timeout(500)
        ok("rating a drill saves", tries(await problems()) == n + 1)
        await D.get_by_role("button", name="Undo").click()
        await pg.wait_for_timeout(500)
        ok("undo puts it back", tries(await problems()) == n)
        await D.get_by_role("button", name="Failed").click()
        await pg.wait_for_timeout(500)
        await D.get_by_role("link", name="Next:").click()
        await pg.wait_for_timeout(700)
        ok("Next opens another drill", "drill?id=" in pg.url and "py-merge" not in pg.url, pg.url)
        await s.go("/tracker/drill?id=nope", 800)
        ok("an unknown drill has a way back", await pg.get_by_role("link", name="Back to the tracker").count() == 1)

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
        await R.get_by_role("button", name="Remove from dashboard").click()
        await R.get_by_role("button", name="Remove it for good?").click()
        await pg.wait_for_timeout(500)
        ok("removing a post works", len((await s.api("/api/dashboards?d=recipes"))["items"]) == len(items) - 1)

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
        ok("pasting one that's here opens it", "already here" in await R.inner_text() and pg.url.endswith("#yt-madeupvid01"))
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
        ok("Log an attempt works from a drill", pg.url.endswith("/tracker") and await pg.evaluate("document.activeElement.placeholder || ''") == "Search NeetCode, e.g. duplicate integer")
        await bar.get_by_role("link", name="jesal.zip").click()
        await s.unzip()
        ok("jesal.zip goes home", pg.url == BASE + "/" and await s.window("README.md").is_visible())
        await bar.get_by_role("button", name="Open resume").click()
        ok("Open resume brings it to the front", await pg.title() == "jesal.zip" and await s.window("resume.pdf").evaluate("e => +e.style.zIndex > Math.max(...[...document.querySelectorAll('section')].filter(x => x !== e).map(x => +x.style.zIndex))"))

        # The dock and the three buttons
        dock = pg.get_by_role("navigation", name="Dock")
        desk = pg.get_by_role("navigation", name="Desktop")
        README = s.window("README.md")
        press = lambda what: pg.get_by_role("button", name=what, exact=True).click()
        ok("home has an icon for everything", [await a.inner_text() for a in await desk.locator("a, button").all()] == ["README.md", "me.jpg", "resume.pdf", "Tracker", "Dashboards"])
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
        ok("double-clicking the title bar puts it back", await s.box("README.md") == at)
        await dock.get_by_label("Dashboards").click()
        await R.locator("button[data-id]").nth(2).click()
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
        await s.follow("/tracker/drill?id=py-retry")
        await press("Close tracker/drills/py-retry")
        ok("closing a drill goes to the tracker", pg.url == BASE + "/tracker")
        await T.locator("#log-attempt textarea").fill("half a thought")
        await press("Close tracker")
        await dock.get_by_label("Tracker").click()
        ok("closing the tracker keeps what you typed", await T.locator("#log-attempt textarea").input_value() == "half a thought")
        await T.locator("#log-attempt textarea").fill("")

        # Signing in
        box = pg.get_by_role("dialog", name="Sign in")

        async def sign_in(step):
            await box.get_by_label("Google Authenticator code").fill(code(step))
            await box.get_by_role("button", name="Sign in", exact=True).click()
            await box.wait_for(state="detached")
            await pg.wait_for_timeout(500)
        await T.locator("#log-attempt textarea").fill("typed before it ran out")
        await pg.context.clear_cookies()
        await T.locator("li", has_text="Max Water Container").first.get_by_role("button", name="Clean").click()
        await box.wait_for()
        ok("when the sign-in runs out it asks on top of what you have open", "ran out" in await box.inner_text() and await T.is_visible())
        await sign_in(-1)
        ok("and you carry on where you were", await T.locator("#log-attempt textarea").input_value() == "typed before it ran out" and pg.url == BASE + "/tracker")
        await T.locator("li", has_text="Max Water Container").first.get_by_role("button", name="Clean").click()
        await pg.wait_for_timeout(500)
        ok("rating works again", (await problems())["problems"]["max-water-container"]["stage"] == 2)
        await T.locator("#log-attempt textarea").fill("")
        other = await pg.context.new_page()
        await other.goto(BASE + "/tracker")
        await other.locator('section[aria-label="tracker"]').wait_for()
        await bar.get_by_role("button", name="Sign out").click()
        await pg.wait_for_timeout(700)
        ok("signing out closes the tracker and goes home", pg.url == BASE + "/" and await T.count() == 0 and await dock.get_by_label("Tracker").count() == 0 and await pg.evaluate("window.__same") == 1)
        ok("in every open tab", other.url == BASE + "/" and await other.locator('section[aria-label="tracker"]').count() == 0, other.url)
        await other.close()
        await s.go("/tracker")
        ok("a private page shows nothing but the sign-in", await box.count() == 1 and await T.count() == 0 and "Practice" not in await pg.inner_text("body"))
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
        ok("the dock has what's public", [await a.get_attribute("aria-label") for a in await dock.locator("a, button").all()] == ["README.md", "me.jpg", "resume.pdf", "Dashboards, open"])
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
        ok("no errors for a visitor", not s.errors, s.errors)


async def phone_clicks():
    async with Session(390, 844) as s:
        pg = s.page
        path = pg.get_by_role("navigation", name="Path")
        await s.go("/tracker/drill?id=py-merge")
        ok("on a phone the title bar shows the path", await path.inner_text() == "tracker\n›\nMerge dicts", await path.inner_text())
        await path.get_by_role("link", name="tracker").click()
        ok("and its parts are links", pg.url == BASE + "/tracker", pg.url)
        await s.go("/dashboards/recipes#Fake0000001")
        await path.get_by_role("link", name="recipes").click()
        ok("closing a recipe from the path works there too", pg.url == BASE + "/dashboards/recipes")
        ok("nothing is wider than the phone", await pg.evaluate("document.documentElement.scrollWidth") <= 390)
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
