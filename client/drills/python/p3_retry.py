"""Drill P3: Decorator: retry  (12 min)

@retry(times) passes *args and **kwargs through.
On ValueError try again, at most `times` calls. The last error reaches the caller.
Keep the function's name.

Hint 1: Three levels: retry(times) returns decorator(func), which returns wrapper(*args, **kwargs).
Hint 2: Loop range(times). Re-raise on the last try. Use functools.wraps(func) on wrapper.

Write your own imports.
Run:  ./run.sh python/p3_retry.py
"""

# ===== WRITE YOUR CODE HERE =====
import functools

def retry(times):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except ValueError:
                    if attempt == times:
                        raise
        return wrapper
    return decorator

# ===== TESTS (do not change) =====
def make(fails, error=ValueError):
    calls = []

    def work(x, y=0):
        calls.append(1)
        if len(calls) <= fails:
            raise error("no")
        return x + y

    return work, calls

def test_works_on_third_try():
    work, calls = make(2)
    assert retry(3)(work)(1, y=2) == 3 and len(calls) == 3

def test_last_error_reaches_caller():
    work, calls = make(5)
    wrapped = retry(2)(work)
    try:
        wrapped(1)
    except ValueError:
        assert len(calls) == 2
        return
    assert False

def test_other_errors_are_not_retried():
    work, calls = make(5, TypeError)
    wrapped = retry(3)(work)
    try:
        wrapped(1)
    except TypeError:
        assert len(calls) == 1
        return
    assert False

def test_name_is_kept():
    work, _ = make(0)
    assert retry(1)(work).__name__ == "work"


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
