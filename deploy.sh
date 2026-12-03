#!/usr/bin/env bash
# Build and publish to the gh-pages branch, which GitHub Pages serves.
# (A GitHub Actions deploy needs a token with the "workflow" scope; this needs only a normal push.)
set -euo pipefail
cd "$(dirname "$0")"
npm run build
cd dist
git init -q
git checkout -q -b gh-pages
git add -A
git commit -q -m "Deploy $(git -C .. rev-parse --short HEAD)"
git push -q -f "$(git -C .. remote get-url origin)" gh-pages
rm -rf .git
echo "Deployed. Live in about a minute: https://jrcauth.github.io/pm-app-mockup/"
