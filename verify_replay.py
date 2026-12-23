"""Compare a replay directory with the submitted, immutable workbooks."""

from build import ROOT, load_book
from pathlib import Path
import math
import sys


def same(x, y):
    if x == y:
        return True
    try:
        return math.isclose(float(x), float(y), rel_tol=1e-6, abs_tol=1e-6)
    except (ValueError, TypeError):
        return False


def check(folder):
    books = list(folder.rglob("*.xlsx"))
    assert len(books) == 6
    for path in sorted(books):
        actual = load_book(path)
        expected = load_book(ROOT / "results" / path.name)
        assert actual.keys() == expected.keys()
        for name, table in expected.items():
            calc = actual[name]
            if name == "Efficient Frontier":
                # Different SLSQP builds can converge at different subsets of the 100 targets.
                print(
                    path.name, name, "saved vs replayed", len(table) - 1, len(calc) - 1
                )
                assert len(calc) > 50
                for risk, ret, s in calc[1:]:
                    assert abs((ret - 0.065) / risk - s) < 1e-6
                continue
            assert len(table) == len(calc), name
            for i, (a, b) in enumerate(zip(table, calc)):
                assert len(a) == len(b)
                for j, (x, y) in enumerate(zip(a, b)):
                    assert same(x, y), (name, i, j, x, y)
        print(path.name, "checked")


if __name__ == "__main__":
    check(Path(sys.argv[1]))
