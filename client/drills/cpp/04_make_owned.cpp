// Drill C4: Forward arguments: make_owned  (8 min)
//
//   std::unique_ptr<T> make_owned<T>(args...)
//   Pass every argument to T's constructor. Temporaries must be moved, not copied.
//   Do not use std::make_unique.
//
// Hint 1: Take Args&&... args. These are forwarding references.
// Hint 2: new T(std::forward<Args>(args)...), wrapped in std::unique_ptr<T>.
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/04_make_owned.cpp

// ===== WRITE YOUR CODE HERE =====
#include <memory>
#include <utility>

template <typename T, typename... Args>
std::unique_ptr<T> make_owned(Args&&... args) {
    return std::unique_ptr<T>(new T(std::forward<Args>(args)...));
}

// ===== TESTS (do not change) =====
#include <iostream>
#include <memory>
#include <string>
#include <utility>

static int failed = 0;
static void check(bool ok, const char* what) {
    std::cout << (ok ? "PASS  " : "FAIL  ") << what << "\n";
    if (!ok) ++failed;
}

struct Widget {
    std::string name;
    int qty;
    Widget(std::string n, int q) : name(std::move(n)), qty(q) {}
};
struct Probe {
    static inline int copies = 0;
    Probe() = default;
    Probe(const Probe&) { ++copies; }
    Probe(Probe&&) noexcept {}
};
struct Holder {
    Probe p;
    explicit Holder(Probe x) : p(std::move(x)) {}
};

int main() {
    auto w = make_owned<Widget>(std::string("abc"), 5);
    check(w->name == "abc" && w->qty == 5, "two arguments");
    Probe::copies = 0;
    auto a = make_owned<Holder>(Probe{});
    check(Probe::copies == 0, "a temporary is not copied");
    Probe keep;
    auto b = make_owned<Holder>(keep);
    check(Probe::copies == 1, "a named object is copied once, not moved from");
    return failed ? 1 : 0;
}
