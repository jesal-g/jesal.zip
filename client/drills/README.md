# Drills

One file is one drill. Put it in `cpp/` or `python/` and the site picks it up: no other code to change.
The file holds everything: question, hints, a working answer and the tests. The site shows a blank
editor and hides the answer until the tests pass, the time is up, or the drill is rated Failed.

## Add a drill

1. Copy the closest drill, for example `cpp/01_log_line.cpp` to `cpp/12_scope_guard.cpp`.
2. Change the header, the answer and the tests (format below).
3. Run `npm run test:drills -- cpp/12` in `client/`. It fails if the format is wrong, the answer
   fails its tests, or an empty editor passes them.
4. Break the answer once for each rule in the question and check that a test fails. A rule with no
   test is a rule you can get wrong without noticing.
5. Push. Vercel runs every answer on the site's real code runner before it deploys. A broken drill
   stops the deploy and the live site stays as it was.

## Format

```cpp
// Drill C12: Short title: function_name  (10 min)
//
//   std::string function_name(const std::string& s)
//   One rule per line. A long line is fine, the site wraps it.
//
// Hint 1: a nudge, on one line.
// Hint 2: almost the answer, on one line.
//
// Write your own #includes. The file will not compile until your code is there.
// Run:  ./run.sh cpp/12_function_name.cpp

// ----- given -----
struct Order { int qty; };   // optional: code that is already there

// ===== WRITE YOUR CODE HERE =====
(a working answer, with its own #includes)

// ===== TESTS (do not change) =====
(includes, check(), and main() that returns 0 only if every check passed)
```

Python is the same with a `"""` docstring as the header, `#` comments, and numbers P7, P8, ...
Copy the `_run()` function at the end of any Python drill.

- **Number:** the next free one, C12 or P7. It sets the order on the page.
- **File name:** `12_function_name.cpp`. The part after the number is the drill's id (`cpp-function-name`),
  and saved results use that id. Renumbering is safe. Renaming that part loses the drill's history.
- **Tests:** print one line for each check, starting with `PASS`, `FAIL` or `TODO`. Name the rule it checks.
- **Threads:** start `main()` with `alarm(10)` so a deadlock ends. At most about 8 threads. To test a
  wake-up, sleep about 100 ms first so the other thread is really waiting.
- **Limits:** 64 KB of code, about 20 seconds, 200 MB of memory. No network and no extra libraries.
- C++ is compiled with the flags in `run.sh`: C++17, warnings are errors, address and undefined-behavior checks.

`./run.sh cpp/01_log_line.cpp` runs a file as it is, answer included.
