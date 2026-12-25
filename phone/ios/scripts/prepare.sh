#!/bin/bash
# Puts the web game where the Xcode project expects it. Uses the stub only when phone/dist was not built.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf build/web && mkdir -p build/web
if [ -f ../dist/index.html ] && [ -f ../dist/core.js ]; then src=../dist; else src=stub; fi
cp -R "$src" build/web/dist
echo "web game: $src"
