#!/bin/sh
# Run from the project folder after unzipping a new version: sh update.sh "build 42"
set -e
npm install
npx tsc --noEmit
git add -A
git commit -m "${1:-update}" || echo "Nothing new to commit"
git push
echo "Pushed. Now open GitHub: Actions > Build APK > Run workflow."
