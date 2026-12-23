"""Compile a self-contained dashboard from the six Excel exports and Python engine."""

import base64
import zipfile
import json
import os
from pathlib import Path
import datetime as dt

import numpy as np
import openpyxl
from scipy import stats
import analysis as A
import timeseries as TS

ROOT = Path(__file__).resolve().parent
BOOKS = ["Portfolio_Optimisation", "ARDL", "Algo_Trading"]


def b64(path):
    return base64.b64encode(path.read_bytes()).decode()


def scalar(v):
    return v.strftime("%Y-%m-%d") if isinstance(v, dt.date) else v


def load_book(path):
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    tables = {}
    for sheet in wb:
        tables[sheet.title] = [[scalar(x) for x in row] for row in sheet.values]
    wb.close()
    return tables


def pack(y):
    folder = ROOT / "results" / f"{y}Y"
    files = [folder.parent / f"{name}_{y}Y_Results.xlsx" for name in BOOKS]
    tables = {}
    for f in files:
        tables.update(load_book(f))
    saved = A.load_saved(y)
    rets, mu, cov = A.portfolio_inputs(saved["prices"])
    rng = np.random.default_rng(123)

    def cloud(n):
        w = rng.dirichlet(np.ones(len(mu)), n)
        sd = np.sqrt(np.einsum("ij,jk,ik->i", w, cov / 252, w))
        m = w @ (mu / 252)
        return (
            np.column_stack([sd * 100, m * 100, (w * w).sum(axis=1)]).round(7).tolist()
        )

    pairs = [
        [stats.pearsonr(rets[a], rets[b]).pvalue for b in A.BANKS] for a in A.BANKS
    ]
    with zipfile.ZipFile(folder / "charts.zip") as archive:
        charts = {
            Path(k).stem: base64.b64encode(archive.read(k)).decode()
            for k in sorted(archive.namelist())
            if k.endswith(".webp")
        }
    assert len(charts) == 23 and len(tables) == 31
    return dict(
        t=tables,
        charts=charts,
        pairs=pairs,
        cloud=cloud(10000),
        sample=cloud(1500),
        files={p.name: b64(p) for p in files},
        summary=(folder / "ARDL_Model_Summaries.txt").read_text(encoding="utf8"),
        ts=TS.compute(y),
    )


def build():
    os.chdir(ROOT)
    data = {year: pack(year) for year in (1, 5)}
    html = Path("src/template.html").read_text()
    code = "\n".join(p.read_text() for p in sorted(Path("src").glob("*.js")))
    for tag, value in {
        "STYLE": Path("src/style.css").read_text(),
        "FONT": b64(Path("vendor/manrope.woff2")),
        "ENGINE": Path("vendor/echarts.min.js").read_text(),
        "DATA": json.dumps(data, allow_nan=False, separators=(",", ":")).replace(
            "</", "<\\/"
        ),
        "CODE": code,
        "LICENSES": "\n".join(
            Path("vendor", p).read_text() for p in ["ECHARTS-LICENSE", "OFL.txt"]
        ),
    }.items():
        html = html.replace("@@" + tag + "@@", value)
    Path("index.html").write_text(html)
    print(f"Compiled {len(html)/1e6:.1f} MB")


if __name__ == "__main__":
    build()
