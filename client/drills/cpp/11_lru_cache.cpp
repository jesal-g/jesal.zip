// Drill C11: LRU cache  (15 min)
//
//   LRUCache(capacity)
//   int get(int key): value, or -1.
//   void put(int key, int value)
//   When full, remove the least recently used key. get and put are O(1).
//   get and put both count as a use.
//
// Hint 1: std::list of {key, value} (front is newest) plus std::unordered_map from key to list iterator.
// Hint 2: items.splice(items.begin(), items, it->second) moves a node to the front and keeps the iterator valid.
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/11_lru_cache.cpp

// ===== WRITE YOUR CODE HERE =====
#include <cstddef>
#include <list>
#include <unordered_map>
#include <utility>

class LRUCache {
    using Item = std::pair<int, int>;
    std::size_t cap_;
    std::list<Item> items_;
    std::unordered_map<int, std::list<Item>::iterator> index_;

public:
    explicit LRUCache(std::size_t cap) : cap_(cap) {}

    int get(int key) {
        auto it = index_.find(key);
        if (it == index_.end()) return -1;
        items_.splice(items_.begin(), items_, it->second);
        return it->second->second;
    }

    void put(int key, int value) {
        auto it = index_.find(key);
        if (it != index_.end()) {
            it->second->second = value;
            items_.splice(items_.begin(), items_, it->second);
            return;
        }
        if (items_.size() == cap_) {
            index_.erase(items_.back().first);
            items_.pop_back();
        }
        items_.emplace_front(key, value);
        index_[key] = items_.begin();
    }
};

// ===== TESTS (do not change) =====
#include <iostream>

static int failed = 0;
static void check(bool ok, const char* what) {
    std::cout << (ok ? "PASS  " : "FAIL  ") << what << "\n";
    if (!ok) ++failed;
}

int main() {
    LRUCache c(2);
    c.put(1, 1);
    c.put(2, 2);
    check(c.get(1) == 1, "get");
    c.put(3, 3);
    check(c.get(2) == -1, "2 was least recently used");
    c.put(1, 10);
    c.put(4, 4);
    check(c.get(3) == -1 && c.get(1) == 10, "put counts as a use");
    check(c.get(4) == 4, "newest is there");
    return failed ? 1 : 0;
}
