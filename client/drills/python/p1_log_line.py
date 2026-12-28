"""Drill P1: *args and **kwargs: log_line  (8 min)

log_line(*args, sep=" ", **kwargs)
args first, then key=value for each keyword argument, keys A to Z, all joined by sep.

Hint 1: args is a tuple and kwargs is a dict. sep is a normal keyword argument after *args.
Hint 2: Build a list of strings with str() and f"{k}={v}", then sep.join(parts).

Write your own imports.
Run:  ./run.sh python/p1_log_line.py
"""

# ===== WRITE YOUR CODE HERE =====
def log_line(*args, sep=" ", **kwargs):
    parts = [str(a) for a in args]
    parts += [f"{k}={kwargs[k]}" for k in sorted(kwargs)]
    return sep.join(parts)

# ===== TESTS (do not change) =====
def test_empty():
    assert log_line() == ""

def test_args():
    assert log_line("BUY", 100) == "BUY 100"

def test_kwargs_sorted():
    assert log_line("BUY", qty=5, px=1.5) == "BUY px=1.5 qty=5"

def test_sep():
    assert log_line("a", "b", sep="|") == "a|b"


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
