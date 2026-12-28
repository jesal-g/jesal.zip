// Drill C3: Print with operator<<  (10 min)
//
//   Order is given: int id; char side; int qty; double price.
//   cout << order prints  #7 B 100 @ 10.50  (price has 2 decimals).
//   cout << vec prints  [1, 2, 3]  for a vector of any type. Empty prints [].
//
// Hint 1: Signature: std::ostream& operator<<(std::ostream& os, const Order& o). Return os.
// Hint 2: Use std::fixed and std::setprecision(2) on a local std::ostringstream, so os keeps its format.
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/03_ostream.cpp

// ----- given -----
struct Order {
    int id;
    char side;
    int qty;
    double price;
};

// ===== WRITE YOUR CODE HERE =====
#include <cstddef>
#include <iomanip>
#include <ostream>
#include <sstream>
#include <vector>

std::ostream& operator<<(std::ostream& os, const Order& o) {
    std::ostringstream price;
    price << std::fixed << std::setprecision(2) << o.price;
    return os << '#' << o.id << ' ' << o.side << ' '
              << o.qty << " @ " << price.str();
}

template <typename T>
std::ostream& operator<<(std::ostream& os, const std::vector<T>& v) {
    os << '[';
    for (std::size_t i = 0; i < v.size(); ++i) {
        if (i) os << ", ";
        os << v[i];
    }
    return os << ']';
}

// ===== TESTS (do not change) =====
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

static int failed = 0;
static void check(bool ok, const char* what) {
    std::cout << (ok ? "PASS  " : "FAIL  ") << what << "\n";
    if (!ok) ++failed;
}

int main() {
    auto str = [](const auto& x) { std::ostringstream o; o << x; return o.str(); };
    check(str(Order{7, 'B', 100, 10.5}) == "#7 B 100 @ 10.50", "one order");
    check(str(std::vector<int>{1, 2, 3}) == "[1, 2, 3]", "vector of int");
    check(str(std::vector<int>{}) == "[]", "empty vector");
    check(str(std::vector<Order>{{1, 'S', 5, 9}}) == "[#1 S 5 @ 9.00]", "vector of orders");
    std::ostringstream o;
    o << Order{1, 'B', 1, 1} << ' ' << 2.5;
    check(o.str() == "#1 B 1 @ 1.00 2.5", "the stream format did not change");
    return failed ? 1 : 0;
}
