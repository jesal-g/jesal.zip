// Drill C8: Thread-safe queue: BlockingQueue  (20 min)
//
//   void push(T)
//   std::optional<T> pop(): waits until an item is there.
//   void close(): wakes all waiters. After close, pop gives the items left, then nullopt.
//   Safe with many threads. No busy loop.
//
// Hint 1: One std::mutex, one std::condition_variable, one closed flag. pop needs std::unique_lock.
// Hint 2: cv.wait(lock, [this] { return !q.empty() || closed; }); notify_one in push, notify_all in close.
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/08_blocking_queue.cpp

// ===== WRITE YOUR CODE HERE =====
#include <condition_variable>
#include <mutex>
#include <optional>
#include <queue>
#include <utility>

template <typename T>
class BlockingQueue {
    std::queue<T> q_;
    std::mutex m_;
    std::condition_variable cv_;
    bool closed_ = false;

public:
    void push(T v) {
        {
            std::lock_guard<std::mutex> lock(m_);
            q_.push(std::move(v));
        }
        cv_.notify_one();
    }
    std::optional<T> pop() {
        std::unique_lock<std::mutex> lock(m_);
        cv_.wait(lock, [this] { return !q_.empty() || closed_; });
        if (q_.empty()) return std::nullopt;
        T v = std::move(q_.front());
        q_.pop();
        return v;
    }
    void close() {
        {
            std::lock_guard<std::mutex> lock(m_);
            closed_ = true;
        }
        cv_.notify_all();
    }
};

// ===== TESTS (do not change) =====
#include <atomic>
#include <chrono>
#include <iostream>
#include <thread>
#include <unistd.h>
#include <vector>

static int failed = 0;
static void check(bool ok, const char* what) {
    std::cout << (ok ? "PASS  " : "FAIL  ") << what << "\n";
    if (!ok) ++failed;
}

int main() {
    alarm(10);  // a hang means a deadlock or a missed wake-up
    BlockingQueue<int> q;
    q.push(1);
    q.push(2);
    check(q.pop() == 1 && q.pop() == 2, "FIFO order");
    std::atomic<long> total{0};
    std::vector<std::thread> workers;
    for (int i = 0; i < 3; ++i)
        workers.emplace_back([&] { while (auto v = q.pop()) total += *v; });
    for (int i = 1; i <= 10000; ++i) q.push(i);
    q.close();
    for (auto& t : workers) t.join();
    check(total == 50005000, "3 consumers get every item once");
    BlockingQueue<int> r;
    r.push(7);
    r.close();
    check(r.pop() == 7, "items left after close");
    check(!r.pop().has_value(), "then nullopt");

    // The threads below are already waiting when push or close is called
    const auto moment = std::chrono::milliseconds(100);
    BlockingQueue<int> s;
    int got = 0;
    std::thread late([&] { got = s.pop().value_or(-1); });
    std::this_thread::sleep_for(moment);
    s.push(9);
    late.join();
    check(got == 9, "push wakes a waiting pop");
    BlockingQueue<int> c;
    std::atomic<int> woken{0};
    std::vector<std::thread> waiters;
    for (int i = 0; i < 3; ++i)
        waiters.emplace_back([&] { if (!c.pop()) ++woken; });
    std::this_thread::sleep_for(moment);
    c.close();
    for (auto& t : waiters) t.join();
    check(woken == 3, "close wakes every waiting pop");
    return failed ? 1 : 0;
}
