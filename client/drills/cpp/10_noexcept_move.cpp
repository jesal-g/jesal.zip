// Drill C10: noexcept and vector growth  (8 min)
//
//   Counters copies and moves are given.
//   struct Tracked: default, copy and move constructors.
//   Copy adds 1 to copies, move adds 1 to moves.
//   When a std::vector<Tracked> grows, there must be 0 copies.
//
// Hint 1: The move constructor is Tracked(Tracked&&).
// Hint 2: vector only moves on growth if that constructor is marked noexcept.
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/10_noexcept_move.cpp

// ----- given -----
inline int copies = 0;
inline int moves = 0;

// ===== WRITE YOUR CODE HERE =====
struct Tracked {
    Tracked() = default;
    Tracked(const Tracked&) { ++copies; }
    Tracked(Tracked&&) noexcept { ++moves; }
};

// ===== TESTS (do not change) =====
#include <iostream>
#include <vector>

static int failed = 0;
static void check(bool ok, const char* what) {
    std::cout << (ok ? "PASS  " : "FAIL  ") << what << "\n";
    if (!ok) ++failed;
}

int main() {
    std::vector<Tracked> v;
    for (int i = 0; i < 10; ++i) v.emplace_back();
    check(copies == 0, "growth did not copy");
    check(moves > 0, "growth moved");
    Tracked a;
    [[maybe_unused]] Tracked b = a;
    check(copies == 1, "a named object is copied");
    return failed ? 1 : 0;
}
