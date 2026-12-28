// Drill C2: Three folds: sum, all_positive, push_all  (8 min)
//
//   sum(args...): the total. sum() is 0.
//   all_positive(args...): true if every argument is > 0. True for none.
//   push_all(v, args...): append each argument to vector v, in order.
//
// Hint 1: Use a fold with a start value for sum: (args + ... + 0).
// Hint 2: all_positive folds over &&. push_all folds over the comma: (v.push_back(...), ...).
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/02_folds.cpp

// ===== WRITE YOUR CODE HERE =====
#include <utility>
#include <vector>

template <typename... Args>
auto sum(Args... args) { return (args + ... + 0); }

template <typename... Args>
bool all_positive(Args... args) { return ((args > 0) && ...); }

template <typename T, typename... Args>
void push_all(std::vector<T>& v, Args&&... args) {
    (v.push_back(std::forward<Args>(args)), ...);
}

// ===== TESTS (do not change) =====
#include <iostream>
#include <string>
#include <vector>

static int failed = 0;
static void check(bool ok, const char* what) {
    std::cout << (ok ? "PASS  " : "FAIL  ") << what << "\n";
    if (!ok) ++failed;
}

int main() {
    check(sum() == 0, "sum of nothing");
    check(sum(1, 2, 3) == 6, "sum of ints");
    check(sum(1.5, 2) == 3.5, "sum of double and int");
    check(all_positive(), "all_positive of nothing");
    check(all_positive(1, 2, 3), "all positive");
    check(!all_positive(1, -2, 3), "one negative");
    check(!all_positive(0), "zero is not positive");
    std::vector<std::string> v{"x"};
    push_all(v, "a", std::string("b"));
    check(v == std::vector<std::string>{"x", "a", "b"}, "push_all keeps order");
    return failed ? 1 : 0;
}
