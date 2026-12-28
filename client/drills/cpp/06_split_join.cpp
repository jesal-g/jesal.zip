// Drill C6: Strings: split and join  (10 min)
//
//   std::vector<std::string> split(const std::string& s, char sep)
//   Keep empty fields: "a,,b," gives a, empty, b, empty. "" gives one empty field.
//   std::string join(const std::vector<std::string>& parts, char sep)
//
// Hint 1: Loop with s.find(sep, start) until it returns std::string::npos.
// Hint 2: s.substr(start, end - start) is one field. After the loop, do not forget the last field.
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/06_split_join.cpp

// ===== WRITE YOUR CODE HERE =====
#include <cstddef>
#include <string>
#include <vector>

std::vector<std::string> split(const std::string& s, char sep) {
    std::vector<std::string> out;
    std::size_t start = 0;
    while (true) {
        std::size_t end = s.find(sep, start);
        if (end == std::string::npos) {
            out.push_back(s.substr(start));
            return out;
        }
        out.push_back(s.substr(start, end - start));
        start = end + 1;
    }
}

std::string join(const std::vector<std::string>& parts, char sep) {
    std::string out;
    for (std::size_t i = 0; i < parts.size(); ++i) {
        if (i) out += sep;
        out += parts[i];
    }
    return out;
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
    using V = std::vector<std::string>;
    check(split("a,b,c", ',') == V{"a", "b", "c"}, "three fields");
    check(split("a,,b,", ',') == V{"a", "", "b", ""}, "empty fields are kept");
    check(split("", ',') == V{""}, "empty string");
    check(join(V{"a", "", "b"}, ',') == "a,,b", "join");
    check(join(split(",x,", ','), ',') == ",x,", "split then join");
    return failed ? 1 : 0;
}
