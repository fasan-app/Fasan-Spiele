#!/usr/bin/env bash
# Baut die Prüfseite nach app/web/proben/ (vor flutter build web). Abhängigkeiten fest über package-lock.json.
set -euo pipefail
cd "$(dirname "$0")"
npm ci --silent
mkdir -p ../app/web/proben
npx esbuild proben.js --bundle --format=esm --minify --outfile=../app/web/proben/proben.js --log-level=warning
cp index.html brett.html brett.js ../app/web/proben/
