"""Run reviewed Task 2 code in separate folders, with local inputs only."""

from pathlib import Path
import json
import os
import subprocess
import sys
import tempfile
import shutil

ROOT = Path(__file__).resolve().parent


def replay(dest):
    for nb in sorted((ROOT / "notebooks").glob("*.ipynb")):
        name = nb.stem
        y = "1Y" if "1" in name else "5Y"
        raw = ROOT / "data" / y
        folder = dest / name
        folder.mkdir(parents=True, exist_ok=True)
        source = "\n".join(
            "".join(c["source"])
            for c in json.loads(nb.read_text())["cells"]
            if c["cell_type"] == "code"
        )
        print(f"Running {name}", flush=True)
        # The saved indicators include pre-window history absent from the workbooks.
        # Keep the original notebook's position, lag, fee, P&L and reporting code.
        if name.startswith("Algo"):
            for csv in raw.glob("algo_*.csv"):
                shutil.copy(csv, folder / csv.name)
            start = source.index("def load_bank(")
            stop = source.index('    d["Position"]', start)
            source = source[:start] + """def load_bank(bank, start, end):
    return pd.read_csv("algo_" + bank + ".csv", index_col=0, parse_dates=True)


def run_strategy(df, start):
    d = df[df.index > start].copy()
""" + source[stop:]
        else:
            shutil.copy(
                raw / ("ardl_data.csv" if name.startswith("ARDL") else "prices.csv"),
                folder / "daily_prices.csv",
            )
        (folder / "run.py").write_text(source, encoding="utf8")
        with (folder / "console.log").open("w") as log:
            subprocess.run(
                [sys.executable, "run.py"],
                cwd=folder,
                stdout=log,
                check=True,
                env={
                    **os.environ,
                    "OPENBLAS_NUM_THREADS": "1",
                    "MPLBACKEND": "Agg",
                    "PYTHONUTF8": "1",
                },
            )


if __name__ == "__main__":
    target = Path(tempfile.mkdtemp(prefix="banklab-"))
    print("Replay directory", target, flush=True)
    replay(target)
