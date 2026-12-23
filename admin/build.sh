#!/bin/bash
set -e; cd "$(dirname "$0")"
npx esbuild src/app.jsx --bundle --minify --jsx=automatic --jsx-import-source=preact --loader:.css=text --target=safari15,chrome100,firefox100 --charset=utf8 --outfile=dist/admin.js --log-level=warning
printf '/*! Kolton Event · редактор сайта. DGC Interactive, 2026 */\n' | cat - dist/admin.js > dist/a && mv dist/a dist/admin.js
wc -c dist/admin.js
