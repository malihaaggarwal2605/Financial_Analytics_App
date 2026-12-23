"""Browser checks for static site. Set CHROMIUM if using system Chromium."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import sys

root = Path(__file__).resolve().parents[1]
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(
        viewport={"width": 1440, "height": 950}, accept_downloads=True
    )
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.set_default_timeout(6500)
    page.goto(sys.argv[1] if len(sys.argv) > 1 else (root / "index.html").as_uri())
    page.wait_for_selector(".hero")
    page.locator("nav button").nth(1).click()
    page.wait_for_selector("canvas")
    page.get_by_text("1Y", exact=True).first.click()
    assert page.evaluate("year") == 1
    page.get_by_text("Drawdown", exact=True).click()
    page.get_by_text("Expand", exact=True).first.click()
    page.locator("dialog canvas").wait_for()
    page.keyboard.press("Escape")
    page.locator("nav button").nth(5).click()
    page.get_by_text("Portfolio builder", exact=True).click()
    page.get_by_text("Max Sharpe", exact=True).click()
    assert page.evaluate("weights[0]") > 99.999
    page.locator("#capital").fill("50000")
    page.locator("#capital").press("Tab")
    assert page.evaluate("capital") == 50000
    page.locator("#w1").press("ArrowRight")
    assert page.evaluate("weights[1]") > 0
    page.get_by_text("5Y", exact=True).first.click()
    page.get_by_text("Max Sharpe", exact=True).click()
    assert abs(page.evaluate("weights[2]") - 60) < 0.01
    page.locator("nav button").nth(4).click()
    for label in ["Return", "Risk", "AR", "ARMA", "Moving average", "VAR", "VECM", "ARDL"]:
        page.locator(".chain button", has_text=label).first.click()
    assert page.evaluate("lt") == 7
    page.locator("select").first.select_option("3")
    assert page.evaluate("bank") == 3
    page.locator("nav button").nth(6).click()
    page.locator("#cost").fill("10")
    page.get_by_text("Run backtest", exact=True).click()
    assert page.evaluate("fee") == 10
    page.locator("#fast").fill("30")
    page.get_by_text("Run backtest", exact=True).click()
    assert page.locator("#alert").text_content()
    page.locator("#fast").fill("10")
    page.get_by_text("Run backtest", exact=True).click()
    assert page.evaluate("fast") == 10
    page.get_by_text("Reset", exact=True).click()
    assert page.evaluate("fast===12 && fee===0")
    for y in [1, 5]:
        page.evaluate(f"year={y};go('library')")
        for i in range(3):
            with page.expect_download() as download:
                page.locator("main button", has_text="Download Excel").nth(i).click()
            item = download.value
            assert (
                item.path().read_bytes()
                == (root / "results" / item.suggested_filename).read_bytes()
            )
        with page.expect_download() as download:
            page.get_by_text("CSV", exact=True).first.click()
        assert b"RBL_Bank" in download.value.path().read_bytes()
        page.get_by_text("Original charts", exact=True).click()
        for j in range(23):
            page.locator("select").select_option(str(j))
            assert page.evaluate(
                "async()=>{let img=document.querySelector('.original');await img.decode();return img.naturalWidth>100}"
            )
        with page.expect_download() as download:
            page.get_by_text("WebP", exact=True).click()
        assert download.value.path().read_bytes()[:4] == b"RIFF"
        page.get_by_text("Model summaries", exact=True).click()
        with page.expect_download() as download:
            page.get_by_text("TXT", exact=True).click()
        assert b"UECM" in download.value.path().read_bytes()
        print(y, "downloads and images passed", flush=True)
    page.evaluate("fast=10;slow=50;examples=1;resetAll()")
    assert page.evaluate("fast===12 && slow===26 && examples===0")
    page.locator("nav button", has_text="Demo guide").click()
    page.locator(".steps .step").nth(7).click()
    assert page.evaluate("bank===3&&page===6")
    for width in (1440, 1100, 900, 768, 390, 360):
        page.set_viewport_size({"width": width, "height": 850})
        page.wait_for_timeout(175)
        if width < 1041:
            page.get_by_label("Menu", exact=True).click()
            page.locator("nav button").first.click()
        for y in [1, 5]:
            page.evaluate(f"year={y}")
            views = [(i, j, None) for i, count in enumerate([1, 1, 1, 4]) for j in range(count)]
            views += [(4, 0, k) for k in range(7)] + [(4, j, 7) for j in range(5)]
            views += [(5, j, None) for j in range(5)] + [(6, j, None) for j in range(4)] + [(7, 0, None)]
            for idx, sub, lt in views:
                if True:
                    state = page.evaluate(
                        """([i,j,k])=>{
                    go(i,j,k)
                    const outside=Array.from(document.querySelectorAll("main *")).filter(e=>e.getBoundingClientRect().right>innerWidth+2&&!e.closest(".scroll,.tabs,.chain,pre,.chart")).map(e=>e.outerHTML.slice(0,70))
                    return [document.body.scrollWidth,innerWidth,/NaN|undefined|Infinity/.test(document.querySelector('main').innerText),charts.length,document.querySelectorAll('main canvas').length,outside.slice(0,2)]
                    }""",
                        [idx, sub, lt],
                    )
                    if state[0] > width or state[2] or state[3] > state[4] or state[5]:
                        print("Layout", width, y, idx, sub, state, flush=True)
                        if state[0] > width or state[2] or state[3] > state[4]:
                            errors.append(state)
        print("Screen", width, flush=True)
    print("Errors", len(errors), errors[:5])
    assert not errors
    browser.close()
