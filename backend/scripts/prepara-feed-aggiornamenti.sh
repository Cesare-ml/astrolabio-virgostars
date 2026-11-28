#!/bin/bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BUILD_DIR="$APP_DIR/build"
META_DIR="$BUILD_DIR/release-meta"
PUBLISH_DIR="$BUILD_DIR/update-publish"
CHANNEL="${ASTROLABIO_UPDATE_CHANNEL:-stable}"
CDN_BASE_URL="${ASTROLABIO_UPDATE_CDN_BASE_URL:-https://cdn.virgostars.it/astrolabio/releases}"

command -v jq >/dev/null 2>&1 || {
  echo "❌ jq non installato"
  exit 1
}

canonical_model() {
  case "$1" in
    6p|6) echo "6p" ;;
    7_8p|7.8p|7.8) echo "7.8p" ;;
    13p3|13.3p|13.3) echo "13.3p" ;;
    *) echo "$1" ;;
  esac
}

rm -rf "$PUBLISH_DIR"
mkdir -p "$PUBLISH_DIR/feed" "$PUBLISH_DIR/cdn/releases"

found=0

for meta in "$META_DIR"/latest-*.json; do
  [[ -f "$meta" ]] || continue
  found=1

  build_model="$(basename "$meta")"
  build_model="${build_model#latest-}"
  build_model="${build_model%.json}"
  model="$(canonical_model "$build_model")"

  version="$(jq -r '.latest.version // empty' "$meta")"
  asset_file="$(jq -r '.latest.asset.file // empty' "$meta")"

  [[ -n "$version" ]] || {
    echo "❌ latest.version mancante in $meta"
    exit 1
  }
  [[ -n "$asset_file" ]] || {
    echo "❌ latest.asset.file mancante in $meta"
    exit 1
  }

  asset_src="$BUILD_DIR/$asset_file"
  [[ -f "$asset_src" ]] || {
    echo "❌ Artifact non trovato: $asset_src"
    exit 1
  }

  feed_dir="$PUBLISH_DIR/feed/$CHANNEL/$model"
  release_dir="$PUBLISH_DIR/cdn/releases/$version"
  mkdir -p "$feed_dir" "$release_dir"

  cp "$asset_src" "$release_dir/$asset_file"

  canonical_asset_url="$CDN_BASE_URL/$version/$asset_file"

  jq \
    --arg model "$model" \
    --arg channel "$CHANNEL" \
    --arg assetUrl "$canonical_asset_url" \
    '.model = $model
     | .channel = $channel
     | .latest.asset.url = $assetUrl' \
    "$meta" > "$feed_dir/latest.json"

  echo "✅ Feed $CHANNEL/$model -> $version"
  echo "   artifact: $release_dir/$asset_file"
  echo "   metadata: $feed_dir/latest.json"
done

if [[ "$found" -eq 0 ]]; then
  echo "❌ Nessun latest-*.json trovato in $META_DIR"
  echo "Esegui prima scripts/crea-bundle-rpi.sh"
  exit 1
fi

cat > "$PUBLISH_DIR/README.txt" << EOF
Astrolabio update publishing tree

1. Pubblicare il contenuto di:
   feed/
   sul dominio configurato nei device (default: https://astrolabio-updates.virgostars.it/)

2. Pubblicare il contenuto di:
   cdn/
   sul dominio CDN corrispondente a:
   $CDN_BASE_URL

Esempio feed atteso dal device:
  https://astrolabio-updates.virgostars.it/$CHANNEL/6p/latest.json
  https://astrolabio-updates.virgostars.it/$CHANNEL/7.8p/latest.json

Non pubblicare una release finché artifact e latest.json non sono entrambi disponibili.
EOF

echo
echo "=============================="
echo "Albero publishing pronto:"
echo "$PUBLISH_DIR"
echo "=============================="
