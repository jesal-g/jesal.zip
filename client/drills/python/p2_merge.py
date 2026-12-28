"""Drill P2: Merge dicts  (5 min)

merge(*dicts, **overrides) returns a new dict.
A later dict wins. Keyword arguments win over all. Inputs do not change.

Hint 1: Start with an empty dict.
Hint 2: out.update(d) for each dict, then out.update(overrides).

Write your own imports.
Run:  ./run.sh python/p2_merge.py
"""

# ===== WRITE YOUR CODE HERE =====
def merge(*dicts, **overrides):
    out = {}
    for d in dicts:
        out.update(d)
    out.update(overrides)
    return out

# ===== TESTS (do not change) =====
def test_empty():
    assert merge() == {}

def test_later_wins():
    assert merge({"a": 1, "b": 1}, {"b": 2}) == {"a": 1, "b": 2}

def test_overrides_win():
    assert merge({"a": 1}, {"a": 2}, a=3, c=4) == {"a": 3, "c": 4}

def test_inputs_do_not_change():
    first, second = {"a": 1}, {"a": 2}
    merge(first, second)
    assert first == {"a": 1} and second == {"a": 2}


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
