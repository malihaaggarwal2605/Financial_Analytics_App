"""Run a paced demo against a locally deployed copy, including an idle interval.

Run with --paced to check that the session and state survive a full talk.
"""

import os
from pathlib import Path
import socket
import subprocess
import sys
from time import sleep, monotonic
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
paced = "--paced" in sys.argv
started = monotonic()
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
url = f"http://127.0.0.1:{port}"
server = subprocess.Popen(
    [
        os.getenv("APP_PYTHON", sys.executable),
        "-m",
        "streamlit",
        "run",
        "streamlit_app.py",
        "--server.headless=true",
        "--server.address=127.0.0.1",
        f"--server.port={port}",
    ],
    cwd=root,
)
errors = []


def pause(seconds):
    if paced:
        sleep(seconds)


def log(text):
    print(round(monotonic() - started), text, flush=True)


def show(section, index=0):
    frame.locator("nav button").nth(section).click()
    if index:
        frame.locator(".tabs button").nth(index).click()
    assert frame.evaluate("[page,tab]") == [section, index]
    assert not errors, errors
    log(frame.locator("h1").inner_text() + f" / {index}")


try:
    for attempt in range(60):
        try:
            if urlopen(url + "/_stcore/health", timeout=2).status == 200:
                break
        except OSError:
            sleep(0.5)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        t = browser.new_page(viewport={"width": 1366, "height": 768})
        t.on("pageerror", lambda err: errors.append(str(err)))
        t.goto(url)
        t.frame_locator("iframe").locator("canvas").first.wait_for(timeout=60000)
        frame = t.frames[-1]
        t.set_default_timeout(10000)
        show(0)
        pause(25)
        frame.get_by_text("Drawdown", exact=True).click()
        frame.get_by_text("Expand", exact=True).click()
        pause(20)
        frame.locator("dialog button").first.click()
        show(1)
        pause(35)
        show(1, 1)
        for y in [1, 5]:
            frame.get_by_text(str(y) + "Y", exact=True).first.click()
            frame.get_by_text("Max Sharpe", exact=True).click()
            assert abs(frame.evaluate("weights[0]") - (40 if y == 5 else 100)) < 0.01
            pause(24)
        show(1, 2)
        pause(22)
        show(1, 3)
        pause(24)
        show(1, 4)
        frame.get_by_text("Concentration", exact=True).click()
        pause(25)
        show(2)
        pause(32)
        show(2, 1)
        pause(32)
        show(2, 2)
        pause(25)
        show(2, 3)
        pause(25)
        show(2, 4)
        frame.locator("#lag0").select_option("1")
        frame.get_by_text("Fit model", exact=True).click()
        assert frame.evaluate("override[0]") == 1
        pause(28)
        frame.get_by_text("Restore AIC choice", exact=True).click()
        show(3)
        frame.locator("select").select_option("3")
        pause(35)
        frame.locator("#cost").fill("10")
        frame.get_by_text("Run backtest", exact=True).click()
        pause(25)
        show(3, 1)
        pause(32)
        show(3, 2)
        pause(35)
        show(3, 3)
        assert frame.evaluate("fee===10&&bank===3")
        pause(30)
        show(4)
        pause(35)
        show(5)
        with t.expect_download() as info:
            frame.get_by_text("Download Excel", exact=True).first.click()
        item = info.value
        assert (
            item.path().read_bytes()
            == (root / "results" / item.suggested_filename).read_bytes()
        )
        show(5, 1)
        pause(70)
        frame.get_by_text("Next", exact=True).click()
        assert frame.evaluate("chartKey===1&&year===5&&fee===10")
        show(5, 2)
        pause(20)
        frame.get_by_text("Reset workspace", exact=True).click()
        assert frame.evaluate("fee===0&&page===0&&bank===0&&year===5")
        assert not errors, errors
        log("Full walkthrough passed")
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=25)
