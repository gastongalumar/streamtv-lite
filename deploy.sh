#!/bin/bash
# Copia StreamTV Lite al frontend de StreamTV.
set -e
DEST="${1:-../STREAM-TV/frontend/public/tv-lite}"
mkdir -p "$DEST"
cp index.html app.js hls.min.js "$DEST/"
echo "Copiado a $DEST"
