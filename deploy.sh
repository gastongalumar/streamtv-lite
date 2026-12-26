#!/bin/bash
# Compila StreamTV Lite (un solo HTML con JS embebido) y lo copia al frontend de StreamTV.
set -e
cd "$(dirname "$0")"
node build.js
DEST="${1:-../STREAM-TV/frontend/public/tv-lite}"
mkdir -p "$DEST"
rm -f "$DEST/app.js" "$DEST/hls.min.js" "$DEST/index.html"
cp dist/index.html "$DEST/index.html"
echo "Copiado a $DEST/index.html"
