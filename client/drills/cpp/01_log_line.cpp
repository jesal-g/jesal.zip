// Drill C1: Variadic join: log_line  (10 min)
//
//   std::string log_line(const Args&... args)
//   All arguments with one space between them, none at the end. No arguments gives "".
//
// Hint 1: template <typename... Args>, then write into a std::ostringstream.
// Hint 2: Fold over the comma operator. Keep a separator that starts as "" and becomes " ".
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/01_log_line.cpp

// ===== WRITE YOUR CODE HERE =====
#include <sstream>
#include <string>

template <typename... Args>
std::string log_line(const Args&... args) {
    std::ostringstream out;
    [[maybe_unused]] const char* sep = "";
    ((out << sep << args, sep = " "), ...);
    return out.str();
}

// ===== TESTS (do not change) =====
#include <iostream>
#include <string>

static int failed = 0;
static void check(bool ok, const char* what) {
    std::cout << (ok ? "PASS  " : "FAIL  ") << what << "\n";
    if (!ok) ++failed;
}

int main() {
    check(log_line() == "", "no arguments");
    check(log_line("BUY", 100, 10.5) == "BUY 100 10.5", "mixed types");
    check(log_line(std::string("one")) == "one", "one argument, no space at the end");
    return failed ? 1 : 0;
}
