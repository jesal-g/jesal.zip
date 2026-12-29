#!/usr/bin/env python3
"""Takes the picture people see when jesal.zip is shared: public/card.png, 1200 x 630.

    python3 scripts/preview_card.py

It's the real desktop as a visitor sees it, with README and the photo bigger and without the resume. Run it again
when home or the look of windows changes. Needs what desktop_checks.py needs.
"""
import asyncio
import os
import subprocess
import time
import urllib.request

os.environ.setdefault("PORT", "5210")
from desktop_checks import BASE, Session  # noqa: E402

WINDOWS = {
    "readme": {"open": True, "box": {"x": 48, "y": 62, "w": 660, "h": 452}, "z": 3},
    "photo": {"open": True, "box": {"x": 732, "y": 62, "w": 420, "h": 452}, "z": 2},
    "resume": {"open": False, "z": 1},
}


async def main():
    async with Session(1200, 630) as s:
        page = s.page
        await page.context.clear_cookies()
        await page.emulate_media(reduced_motion="reduce")
        await page.evaluate("""(windows) => {
            localStorage.clear();
            sessionStorage.setItem("jesal.zip/unzipped", "yes");
            sessionStorage.setItem("jesal.zip/windows/v1", JSON.stringify(windows));
        }""", WINDOWS)
        for _ in range(200):  # README picks a line at random
            await page.goto(BASE + "/")
            await page.wait_for_timeout(150)
            if "avid jid listener" in await page.inner_text("body"):
                break
        # Sign in, the time and the icons down the side say nothing at this size
        await page.add_style_tag(content="header > div, nav[aria-label=Desktop], [data-widget] { visibility: hidden }")
        await page.wait_for_timeout(1500)
        await page.screenshot(path="public/card.png")


server = subprocess.Popen(["node", "scripts/dev-signed-in.mjs"], stdout=subprocess.DEVNULL)
try:
    for _ in range(60):
        try:
            urllib.request.build_opener(urllib.request.ProxyHandler({})).open(BASE + "/api/session", timeout=1)
            break
        except OSError:
            time.sleep(0.5)
    asyncio.run(main())
finally:
    server.terminate()
