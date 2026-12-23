"""Cross-check browser calculations against all six workbooks and Python."""

import os
from pathlib import Path
import sys

import numpy as np
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
import analysis as A


def near(x, y, tol=1e-7):
    np.testing.assert_allclose(x, y, rtol=tol, atol=tol)


def check(page, year):
    page.evaluate(f"year={year};go(0)")
    ref = A.load_saved(year)
    ar = A.ardl_analysis(ref["ardl"])
    py = A.portfolio_analysis(ref["prices"])
    table = page.evaluate("ports.map(p=>p.slice(1))")
    near(py["table"].values, np.array(table[:3]), 1e-4)
    near(page.evaluate("bounds.map(r=>r[2])"), ar["bounds"]["F-statistic"].values)
    for i, key in enumerate(A.BANKS):
        page.evaluate(f"bank={i}")
        model = page.evaluate("fitModel(notebookOrder())")
        near(model["aic"], ar["models"].AIC.iloc[i])
        near(model["bic"], ar["models"].BIC.iloc[i])
        near(model["fitted"], ar["fitted"][key].values)
        near(model["beta"], ar["coefs"].query("Bank==@key")["Coefficient"].values)
        near(model["rmse"], ar["diag"].RMSE.iloc[i])
        x = page.evaluate("backtest(ids[bank])")
        for j, stat in enumerate(x["stats"]):
            actual = [
                stat["ann"] * 100,
                stat["vol"] * 100,
                stat["sr"],
                stat["mdd"] * 100,
                stat["total"] * 100,
            ]
            saved = page.evaluate(f'rows("Class Measures")[{3*i+j}].slice(2)')
            near(actual, saved, 5.1e-5)
            near(
                stat["wealth"],
                page.evaluate(f"column(rows(ids[bank]),{[14,19,15][j]})"),
            )
        tl = page.evaluate('rows("Trade Log").filter(r=>r[0]===ids[bank])')
        assert len(tl) == len(x["trades"])
        for row, t in zip(tl, x["trades"]):
            assert row[1:4] == [t["start"], t["end"], t["days"]]
            near(row[4], t["net"] - 1)
        for bp in [1, 10, 100]:
            result = A.backtest(ref["algo"][key], bp / 10000)
            near(page.evaluate(f"backtest(ids[bank],T,{bp}).b"), result.Strategy_Return)
            near(page.evaluate(f"backtest(ids[bank],T,{bp}).a"), result.Baseline_Return)
        print(
            year,
            key,
            "coefficients, fitted series, bounds, strategies, fees and trades passed",
            flush=True,
        )
    for j in range(3):
        page.evaluate(f"weights=ports[{j}].slice(4)")
        c = page.evaluate("customCalc()")
        near([c["mean"] * 252, c["vol"], c["sharpe"]], table[j][:3])
        near(c["wealth"], 1 + py["cum"].iloc[:, j + 4].values, 1e-5)
    for r in [0, 0.035, 0.065, 0.09, 0.13, 0.15]:
        _, mu, S = A.portfolio_inputs(ref["prices"])
        near(page.evaluate(f"tangency({r})"), 100 * A.max_sharpe(mu, S, r), 1e-4)
    print(year, "portfolio scenarios passed")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page()
    page.goto((root / "index.html").as_uri())
    for y in (1, 5):
        check(page, y)
    browser.close()
