#!/usr/bin/env bash
# ./run.sh cpp/01_log_line.cpp     or     ./run.sh python/p1_log_line.py
cd "$(dirname "$0")" || exit 1
case "$1" in
  *.py)  exec python3 "$1" ;;
  *.cpp) bin="$(mktemp "${TMPDIR:-/tmp}/drill.XXXXXX")"
         "${CXX:-g++}" -std=c++17 -Wall -Wextra -Werror -g -fsanitize=address,undefined \
             -pthread "$1" -o "$bin" && "$bin"
         status=$?
         rm -f "$bin"
         exit $status ;;
  *)     echo "usage: ./run.sh <file.cpp | file.py>"; exit 2 ;;
esac
