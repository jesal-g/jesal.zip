// Drill C7: Fixed queue: RingBuffer  (12 min)
//
//   template <typename T, std::size_t N> class RingBuffer
//   bool push(const T&): false when full.
//   std::optional<T> pop(): oldest first, nullopt when empty.
//   std::size_t size() const
//   Holds N items. One thread. Use std::array.
//
// Hint 1: Keep two numbers: head (oldest item) and size.
// Hint 2: Write position is (head + size) % N. After pop, head is (head + 1) % N.
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/07_ring_buffer.cpp

// ===== WRITE YOUR CODE HERE =====
#include <array>
#include <cstddef>
#include <optional>

template <typename T, std::size_t N>
class RingBuffer {
    std::array<T, N> data_{};
    std::size_t head_ = 0;
    std::size_t size_ = 0;

public:
    bool push(const T& v) {
        if (size_ == N) return false;
        data_[(head_ + size_) % N] = v;
        ++size_;
        return true;
    }
    std::optional<T> pop() {
        if (size_ == 0) return std::nullopt;
        T v = data_[head_];
        head_ = (head_ + 1) % N;
        --size_;
        return v;
    }
    std::size_t size() const { return size_; }
};

// ===== TESTS (do not change) =====
#include <iostream>
#include <string>

static int failed = 0;
static void check(bool ok, const char* what) {
    std::cout << (ok ? "PASS  " : "FAIL  ") << what << "\n";
    if (!ok) ++failed;
}

int main() {
    RingBuffer<int, 3> q;
    check(!q.pop().has_value(), "pop on empty");
    check(q.push(1) && q.push(2) && q.push(3), "fill it");
    check(!q.push(4) && q.size() == 3, "push on full");
    check(q.pop() == 1 && q.pop() == 2, "oldest first");
    check(q.push(4) && q.push(5), "wraps around");
    check(q.pop() == 3 && q.pop() == 4 && q.pop() == 5 && q.size() == 0, "order after wrap");
    RingBuffer<std::string, 2> s;
    s.push(std::string(100, 'x'));
    check(s.pop() == std::string(100, 'x'), "works with std::string");
    return failed ? 1 : 0;
}
