#!/bin/bash
# Builds the web game and puts it where the Xcode project expects it.
set -euo pipefail
cd "$(dirname "$0")/.."
(cd .. && npm ci --no-audit --no-fund && node build.mjs)
rm -rf build/web && mkdir -p build/web
cp -R ../dist build/web/dist
cp ../dist/icon-1024.png App/Assets.xcassets/AppIcon.appiconset/icon.png
