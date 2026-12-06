#!/usr/bin/env bash
# Browser smoke tests (Playwright, phone viewport). Builds, serves dist/ on :4173, runs every tests/*.cjs.
# Each script prints its findings and an "errors [...]" line; any page error or non-zero exit fails the run.
# Usage: bash tests/run.sh [screenshot-dir]
set -u
cd "$(dirname "$0")/.."
OUT="${1:-$(mktemp -d)}"
npm run build >/dev/null || { echo "BUILD FAILED"; exit 1; }
npx vite preview --port 4173 --strictPort >/dev/null 2>&1 &
SERVER=$!
# npx starts vite as a child process, so stop the server by name too; a leftover server would answer the next run.
trap 'kill $SERVER 2>/dev/null; pkill -f "vite preview --port 4173" 2>/dev/null' EXIT
sleep 2
fail=0
for t in tests/*.cjs; do
  echo "== $t"
  out=$(node "$t" "$OUT" 2>&1) || fail=1
  echo "$out"
  echo "$out" | grep -q '^errors \[\]' || fail=1
done
echo "screenshots: $OUT"
[ $fail = 0 ] && echo "ALL PASSED" || { echo "SOME TESTS FAILED"; exit 1; }
