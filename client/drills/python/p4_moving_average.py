"""Drill P4: Generator: moving_average  (10 min)

moving_average(values, k) yields the average of the last k values, once k have arrived.
values can be any iterable. Read it once and keep at most k values.

Hint 1: Use yield, and collections.deque for the window.
Hint 2: Keep a running total: add the new value, subtract popleft() when the window is longer than k.

Write your own imports.
Run:  ./run.sh python/p4_moving_average.py
"""

# ===== WRITE YOUR CODE HERE =====
from collections import deque

def moving_average(values, k):
    window = deque()
    total = 0
    for v in values:
        window.append(v)
        total += v
        if len(window) > k:
            total -= window.popleft()
        if len(window) == k:
            yield total / k

# ===== TESTS (do not change) =====
def test_basic():
    assert list(moving_average([1, 2, 3, 4], 2)) == [1.5, 2.5, 3.5]

def test_too_short():
    assert list(moving_average([1], 3)) == []

def test_works_on_a_generator():
    assert list(moving_average((x for x in range(5)), 5)) == [2.0]

def test_is_lazy():
    def endless():
        n = 0
        while True:
            n += 1
            yield n

    assert next(iter(moving_average(endless(), 2))) == 1.5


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
