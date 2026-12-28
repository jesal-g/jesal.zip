"""Drill P5: Group and sort: top_symbols  (8 min)

top_symbols(fills, n). fills is a list of (symbol, qty).
Return [(symbol, total)] for the n largest totals. Same total: A to Z.

Hint 1: defaultdict(int) adds up totals without a key check.
Hint 2: sorted(total.items(), key=lambda kv: (-kv[1], kv[0]))[:n]

Write your own imports.
Run:  ./run.sh python/p5_top_symbols.py
"""

# ===== WRITE YOUR CODE HERE =====
from collections import defaultdict

def top_symbols(fills, n):
    total = defaultdict(int)
    for symbol, qty in fills:
        total[symbol] += qty
    return sorted(total.items(), key=lambda kv: (-kv[1], kv[0]))[:n]

# ===== TESTS (do not change) =====
def test_totals():
    fills = [("A", 1), ("B", 5), ("A", 7)]
    assert top_symbols(fills, 2) == [("A", 8), ("B", 5)]

def test_ties():
    assert top_symbols([("Z", 1), ("Y", 1)], 1) == [("Y", 1)]

def test_empty():
    assert top_symbols([], 3) == []


def _run():
    bad = 0
    for name, test in list(globals().items()):
        if not name.startswith("test_"):
            continue
        try:
            test()
            print("PASS ", name)
        except NameError as error:
            bad += 1
            print("TODO ", name, "-", error)
        except Exception as error:
            bad += 1
            print("FAIL ", name, "-", type(error).__name__, error)
    raise SystemExit(1 if bad else 0)


_run()
