"""Drill P6: heapq: BidBook  (12 min)

class BidBook with add(price, order_id) and pop_best().
pop_best returns the order_id with the highest price. Same price: first added first. None when empty.
Use heapq.

Hint 1: heapq is a min-heap, so push -price.
Hint 2: Push (-price, sequence_number, order_id). itertools.count() gives the sequence.

Write your own imports.
Run:  ./run.sh python/p6_bid_book.py
"""

# ===== WRITE YOUR CODE HERE =====
import heapq
import itertools

class BidBook:
    def __init__(self):
        self.heap = []
        self.seq = itertools.count()

    def add(self, price, order_id):
        heapq.heappush(self.heap, (-price, next(self.seq), order_id))

    def pop_best(self):
        if not self.heap:
            return None
        return heapq.heappop(self.heap)[2]

# ===== TESTS (do not change) =====
def test_empty():
    assert BidBook().pop_best() is None

def test_best_price_first():
    b = BidBook()
    b.add(10, "a")
    b.add(12, "b")
    b.add(11, "c")
    assert [b.pop_best(), b.pop_best(), b.pop_best()] == ["b", "c", "a"]

def test_same_price_first_added_first():
    b = BidBook()
    b.add(10, "z")
    b.add(10, "a")
    assert [b.pop_best(), b.pop_best()] == ["z", "a"]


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
