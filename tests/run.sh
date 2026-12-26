#!/bin/sh
# Prueba todo sin instalar nada (macOS): sintaxis de cada archivo y cálculos.
cd "$(dirname "$0")/.." || exit 1
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
for f in js/*.js; do $J -m "$f" 2>&1 | grep -A1 SyntaxError && { echo "SINTAXIS: $f"; exit 1; }; done
$J -m tests/core.test.js | tail -1 | grep 'TODO BIEN' && $J -m tests/en.test.js | grep -v '^TODO' ; $J -m tests/en.test.js | tail -1 | grep 'TODO BIEN'
