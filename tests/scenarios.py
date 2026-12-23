"""Check every lag choice independently and exercise custom moving average windows."""

from itertools import product
import os
from pathlib import Path
import numpy as np
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
orders = list(product(range(1, 5), range(-1, 5), range(-1, 5)))


def verify_fit(page, bank):
    data = np.asarray(page.evaluate("logData.map(r=>[r[bank+1],r[5],r[6]])"))
    y = data[4:, 0]
    n = len(y)
    results = page.evaluate(
        """orders=>orders.map(o=>{
        const m=fitModel(o); return [m.beta,m.rmse,m.aic,m.bic]
    })""",
        orders,
    )
    for order, (beta, rmse, aic, bic) in zip(orders, results):
        design = np.column_stack(
            [np.ones(n)]
            + [
                data[4 - k : 4 - k + n, j]
                for j, lag in enumerate(order)
                for k in range(int(j == 0), lag + 1)
            ]
        )
        ref = np.linalg.lstsq(design, y, rcond=None)[0]
        np.testing.assert_allclose(beta, ref, atol=1e-8)
        mse = np.mean((y - design @ ref) ** 2)
        deviance = n * (np.log(2 * np.pi * mse) + 1)
        count = len(ref) + 1
        np.testing.assert_allclose(
            [rmse, aic, bic],
            [np.sqrt(mse), deviance + 2 * count, deviance + np.log(n) * count],
            atol=1e-8,
            rtol=1e-10,
        )


def verify_sma(page):
    for f, s in [(2, 3), (10, 30), (20, 50), (199, 200)]:
        a = page.evaluate(
            """([f,s])=>{let t=backtest(ids[bank],T,10,f,s);
        return [t.c,t.quick,t.long,t.trades.reduce((v,r)=>v*r.net,1),1+t.stats[2].total]}""",
            [f, s],
        )
        for k, vals in [(f, a[1]), (s, a[2])]:
            assert all(v is None for v in vals[: k - 1])
            np.testing.assert_allclose(
                vals[k - 1 :], np.convolve(a[0], np.ones(k) / k, "valid"), atol=1e-8
            )
        np.testing.assert_allclose(a[3], a[4], atol=1e-8)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(offline=True)
    page.goto((root / "index.html").as_uri())
    for year in [1, 5]:
        page.evaluate(f"year={year};go(0)")
        for bank in range(4):
            page.evaluate(f"bank={bank}")
            verify_fit(page, bank)
            verify_sma(page)
            print(
                year,
                bank,
                len(orders),
                "lag combinations and 4 SMA pairs passed",
                flush=True,
            )
    browser.close()
