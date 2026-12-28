// Drill C9: Classes: virtual risk checks  (15 min)
//
//   Order is given: int qty; double price.
//   Abstract class Check: ok(const Order&) const, name() const.
//   MaxQty(limit): ok if qty <= limit, name max_qty.
//   PriceBand(ref, pct): ok if price is within ref * pct of ref, name price_band.
//   first_failure(vector of unique_ptr<Check>, order): name of the first failed check, or "".
//
// Hint 1: Pure virtual is = 0. The base needs virtual ~Check() = default.
// Hint 2: Mark overrides with override. Loop with const auto& so you do not copy a unique_ptr.
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/09_virtual_checks.cpp

// ----- given -----
struct Order {
    int qty;
    double price;
};

// ===== WRITE YOUR CODE HERE =====
#include <cmath>
#include <memory>
#include <string>
#include <vector>

class Check {
public:
    virtual ~Check() = default;
    virtual bool ok(const Order& o) const = 0;
    virtual std::string name() const = 0;
};

class MaxQty : public Check {
    int limit_;

public:
    explicit MaxQty(int limit) : limit_(limit) {}
    bool ok(const Order& o) const override { return o.qty <= limit_; }
    std::string name() const override { return "max_qty"; }
};

class PriceBand : public Check {
    double ref_, pct_;

public:
    PriceBand(double ref, double pct) : ref_(ref), pct_(pct) {}
    bool ok(const Order& o) const override {
        return std::abs(o.price - ref_) <= ref_ * pct_;
    }
    std::string name() const override { return "price_band"; }
};

std::string first_failure(const std::vector<std::unique_ptr<Check>>& checks,
                          const Order& o) {
    for (const auto& c : checks)
        if (!c->ok(o)) return c->name();
    return "";
}

// ===== TESTS (do not change) =====
#include <iostream>
#include <memory>
#include <string>
#include <type_traits>
#include <vector>

static int failed = 0;
static void check(bool ok, const char* what) {
    std::cout << (ok ? "PASS  " : "FAIL  ") << what << "\n";
    if (!ok) ++failed;
}

int main() {
    check(std::is_abstract_v<Check>, "Check is abstract");
    check(std::has_virtual_destructor_v<Check>, "Check has a virtual destructor");
    std::vector<std::unique_ptr<Check>> checks;
    checks.push_back(std::make_unique<MaxQty>(100));
    checks.push_back(std::make_unique<PriceBand>(100.0, 0.1));
    check(first_failure(checks, {50, 109}).empty(), "good order");
    check(first_failure(checks, {500, 109}) == "max_qty", "too big");
    check(first_failure(checks, {100, 109}).empty(), "qty equal to the limit is ok");
    check(first_failure(checks, {50, 89}) == "price_band", "price too low");
    check(first_failure(checks, {50, 111}) == "price_band", "price too high");
    check(first_failure(checks, {500, 200}) == "max_qty", "first failure wins");
    return failed ? 1 : 0;
}
