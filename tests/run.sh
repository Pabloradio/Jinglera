#!/usr/bin/env bash
# Runs every test (or the ones named): ./tests/run.sh [name ...]   — needs Node and Playwright with Chromium
cd "$(dirname "$0")"
[ -f fixtures/Base.wav ] || node fixtures/make.js
list=("$@"); [ ${#list[@]} -eq 0 ] && list=($(ls *.js | sed 's/\.js$//'))
fail=0
for t in "${list[@]}"; do
  out=$(timeout 300 node "$t.js" 2>&1); code=$?
  if [ $code -ne 0 ] || grep -q "^FAIL" <<<"$out" || ! grep -q "ERRORES: ninguno" <<<"$out"; then
    echo "✗ $t"; grep -E "^FAIL|ERRORES|Error|rror:" <<<"$out" | head -8 | sed 's/^/    /'; fail=1
  else echo "✓ $t ($(grep -c '^OK' <<<"$out") checks)"; fi
done
exit $fail
