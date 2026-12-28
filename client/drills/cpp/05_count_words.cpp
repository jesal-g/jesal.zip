// Drill C5: Count and sort: count_words  (12 min)
//
//   std::vector<std::pair<std::string, int>> count_words(const std::string& line)
//   Words are split by spaces. Highest count first. Same count: A to Z.
//
// Hint 1: Read words with std::istringstream and >>. Count in std::unordered_map.
// Hint 2: Copy the map into a vector, then std::sort with a lambda that compares count, then word.
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/05_count_words.cpp

// ===== WRITE YOUR CODE HERE =====
#include <algorithm>
#include <sstream>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

std::vector<std::pair<std::string, int>>
count_words(const std::string& line) {
    std::unordered_map<std::string, int> count;
    std::istringstream in(line);
    for (std::string w; in >> w;) ++count[w];
    std::vector<std::pair<std::string, int>> out(count.begin(), count.end());
    std::sort(out.begin(), out.end(), [](const auto& a, const auto& b) {
        if (a.second != b.second) return a.second > b.second;
        return a.first < b.first;
    });
    return out;
}

// ===== TESTS (do not change) =====
#include <iostream>
#include <string>
#include <utility>
#include <vector>

static int failed = 0;
static void check(bool ok, const char* what) {
    std::cout << (ok ? "PASS  " : "FAIL  ") << what << "\n";
    if (!ok) ++failed;
}

int main() {
    using V = std::vector<std::pair<std::string, int>>;
    check(count_words("") == V{}, "empty line");
    check(count_words("  b  a b ") == V{{"b", 2}, {"a", 1}}, "extra spaces");
    check(count_words("d c d c a") == V{{"c", 2}, {"d", 2}, {"a", 1}}, "ties go A to Z");
    return failed ? 1 : 0;
}
