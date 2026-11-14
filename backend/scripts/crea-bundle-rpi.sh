#!/bin/bash
set -euo pipefail

# --------------------------------------------------
# Stop vs-loop per evitare rallentamenti durante build
# --------------------------------------------------

VS_LOOP_SERVICE="vs-loop"
VS_LOOP_WAS_ACTIVE=false

if systemctl list-units --full -all | grep -q "$VS_LOOP_SERVICE.service"; then
  if systemctl is-active --quiet "$VS_LOOP_SERVICE"; then
    echo "⏸ Fermando $VS_LOOP_SERVICE per velocizzare la build..."
    sudo systemctl stop "$VS_LOOP_SERVICE"
    VS_LOOP_WAS_ACTIVE=true
  fi
fi

cleanup() {
  if [[ "$VS_LOOP_WAS_ACTIVE" == true ]]; then
    echo "▶ Riavvio $VS_LOOP_SERVICE..."
    sudo systemctl start "$VS_LOOP_SERVICE"
  fi
}

trap cleanup EXIT

# -----------------------------
# Configurazioni
# -----------------------------
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BUILD_DIR="$APP_DIR/build"
PREBUILD_DIR="$APP_DIR/pre-builds-rpi"
NODE_VERSION="20.19.5"
NODE_DIST="node-v$NODE_VERSION-linux-arm64"
UI_DIST_SRC="$APP_DIR/../../dist/astrolabio-frontend/browser"

UPDATES_OUT_DIR="$BUILD_DIR/release-meta"
FAMILY="eink-small"
ASSET_BASE_URL="https://cdn.virgostars.it/astrolabio/releases"

OBFUSCATE_JS=false
OBFUSCATOR_BIN="$APP_DIR/node_modules/.bin/javascript-obfuscator"
OBF_TARGETS=(
  "controllers"
  "routines"
  "services"
)

UPDATE_TITLE=$(node -p "require('$APP_DIR/package.json').update?.title || 'Aggiornamento Astrolabio'" 2>/dev/null)
NOTES_JSON=$(node -p "JSON.stringify(require('$APP_DIR/package.json').update?.notes || ['Aggiornamento di sistema'])" 2>/dev/null)

UPDATE_MANDATORY=$(node -p "require('$APP_DIR/package.json').update?.mandatory ?? false" 2>/dev/null)
UPDATE_CHANNEL=$(node -p "require('$APP_DIR/package.json').update?.channel || 'stable'" 2>/dev/null)
ESTIMATED_INSTALL_MINUTES=$(node -p "require('$APP_DIR/package.json').update?.estimatedInstallMinutes || 10" 2>/dev/null)

MODELS=("6p" "7_8p")
DEFAULT_MODELS=("6p" "7_8p")
VALID_MODELS=("6p" "7_8p")
EINK_CFG="$HOME/.vs-astrolabio/e-ink.config.json"

resolve_current_model() {
  [[ -f "$EINK_CFG" ]] || {
    echo "❌ File config display non trovato: $EINK_CFG"
    exit 1
  }

  command -v jq >/dev/null 2>&1 || {
    echo "❌ jq non installato"
    exit 1
  }

  local model
  model="$(jq -r '.display // empty' "$EINK_CFG" 2>/dev/null || true)"

  [[ -n "$model" ]] || {
    echo "❌ Impossibile leggere 'display' da $EINK_CFG"
    exit 1
  }

  echo "$model"
}

if [[ $# -eq 0 ]]; then
  MODELS=("${DEFAULT_MODELS[@]}")
elif [[ $# -eq 1 && "$1" == "current" ]]; then
  MODELS=("$(resolve_current_model)")
else
  MODELS=("$@")
fi

for m in "${MODELS[@]}"; do
  if [[ ! " ${VALID_MODELS[*]} " =~ " $m " ]]; then
    echo "❌ Modello non valido: $m"
    echo "Modelli validi: ${VALID_MODELS[*]} oppure 'current'"
    exit 1
  fi
done

echo "📌 Modelli da buildare: ${MODELS[*]}"

# -----------------------------
# Helpers
# -----------------------------
json_escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

ensure_file() {
  local p="$1"
  [[ -e "$p" ]] || { echo "❌ File/cartella mancante: $p"; exit 1; }
}
ensure_cmd() {
  local cmd="$1"
  command -v "$cmd" >/dev/null 2>&1 || {
    echo "❌ Comando non trovato: $cmd"
    exit 1
  }
}

ensure_obfuscator() {
  [[ "$OBFUSCATE_JS" == "true" ]] || return 0

  [[ -x "$OBFUSCATOR_BIN" ]] || {
    echo "❌ javascript-obfuscator non trovato in: $OBFUSCATOR_BIN"
    echo "Installa la dipendenza nel progetto, ad es.:"
    echo "npm i -D javascript-obfuscator"
    exit 1
  }
}

cleanup_obf_tmp() {
  local root="$1"
  [[ -d "$root" ]] || return 0
  find "$root" -type f -name ".obf-*.js" -delete 2>/dev/null || true
}

obfuscate_file() {
  local src="$1"
  local src_dir
  local src_base
  local tmp
  local nested

  src_dir="$(dirname "$src")"
  src_base="$(basename "$src")"
  tmp="$src_dir/.obf-${src_base}-$$.js"

  "$OBFUSCATOR_BIN" "$src" \
    --output "$tmp" \
    --compact true \
    --self-defending false \
    --control-flow-flattening false \
    --dead-code-injection false \
    --string-array false \
    --numbers-to-expressions false \
    --unicode-escape-sequence false \
    --identifier-names-generator mangled \
    --rename-globals false \
    --debug-protection false \
    --seed 2025 \
    --target node \
    --source-map false

  if [[ -f "$tmp" ]]; then
    mv -f "$tmp" "$src"
    return 0
  fi

  if [[ -d "$tmp" ]]; then
    nested="$tmp/$src_base"
    [[ -f "$nested" ]] || {
      echo "❌ Output obfuscator non valido: $tmp"
      exit 1
    }
    mv -f "$nested" "$src"
    rm -rf "$tmp"
    return 0
  fi

  echo "❌ Output obfuscator non trovato per: $src"
  exit 1
}

obfuscate_bundle_js() {
  [[ "$OBFUSCATE_JS" == "true" ]] || {
    echo "ℹ️ Obfuscate JS disabilitato"
    return 0
  }

  ensure_obfuscator
  ensure_cmd find

  local bundle_root="$1"
  local total=0

  echo "🔒 Offusco i JS del bundle..."
  cleanup_obf_tmp "$bundle_root"

  for rel in "${OBF_TARGETS[@]}"; do
    local dir="$bundle_root/$rel"

    if [[ ! -d "$dir" ]]; then
      echo "⚠️ Cartella non trovata, salto: $dir"
      continue
    fi

    while IFS= read -r -d '' file; do
      echo "   → ${file#$bundle_root/}"
      obfuscate_file "$file"
      total=$((total + 1))
    done < <(find "$dir" -type f -name "*.js" -print0)
  done

  echo "✅ Offuscati $total file JS"
}

write_update_manifest() {
  local out_file="$1"
  local version="$2"
  local published_at="$3"
  local model="$4"
  local payload_file="$5"
  local payload_sha256="$6"
  local payload_size="$7"
  local min_supported_version="$8"

  cat > "$out_file" << EOF
{
  "version": "$version",
  "title": "$(json_escape "$UPDATE_TITLE")",
  "publishedAt": "$published_at",
  "notes": $NOTES_JSON,
  "model": "$model",
  "channel": "$UPDATE_CHANNEL",
  "estimatedInstallMinutes": "$ESTIMATED_INSTALL_MINUTES",
  "mandatory": $UPDATE_MANDATORY,
  "minSupportedVersion": "$min_supported_version",
  "payloadFile": "$payload_file",
  "sha256": "$payload_sha256",
  "sizeBytes": $payload_size
}
EOF
}

write_latest_json() {
  local out_file="$1"
  local version="$2"
  local published_at="$3"
  local model="$4"
  local outer_name="$5"
  local outer_url="$6"
  local outer_sha256="$7"
  local outer_size="$8"
  local min_supported_version="$9"

  cat > "$out_file" << EOF
  {
    "channel": "$UPDATE_CHANNEL",
    "model": "$model",
    "family": "$FAMILY",
    "latest": {
      "version": "$version",
      "publishedAt": "$published_at",
      "title": "$(json_escape "$UPDATE_TITLE")",
      "notes": $NOTES_JSON,
      "estimatedInstallMinutes": "$ESTIMATED_INSTALL_MINUTES",
      "mandatory": false,
      "minSupportedVersion": "$min_supported_version",
      "asset": {
        "file": "$outer_name",
        "url": "$outer_url",
        "sha256": "$outer_sha256",
        "sizeBytes": $outer_size
      }
    }
  }
EOF
}

# -----------------------------
# Pulizia
# -----------------------------
mkdir -p "$BUILD_DIR"
rm -rf "$BUILD_DIR"/*
mkdir -p "$UPDATES_OUT_DIR"
mkdir -p "$BUILD_DIR/common"

echo "✅ Pulita cartella build"

# -----------------------------
# Build moduli e-ink
# -----------------------------
EINK_DIR="$APP_DIR/scripts/e-ink-updater/6p-7_8p"
ensure_file "$EINK_DIR"

echo "🛠️ Compilo e-ink in: $EINK_DIR"
pushd "$EINK_DIR" >/dev/null
make clean || true
make
popd >/dev/null
echo "✅ e-ink compilato"

# -----------------------------
# Bundle backend
# -----------------------------
echo "📦 Bundle backend"
mkdir -p "$BUILD_DIR/common/bundle"

cp -r \
  package*.json \
  server.js \
  controllers \
  db \
  db-posizioni \
  helpers \
  node-cache \
  views \
  scripts \
  routines \
  services \
  "$BUILD_DIR/common/bundle"

cp -r node_modules "$BUILD_DIR/common/bundle/node_modules"

echo "📦 Copiati file JS e node_modules"
echo "📦 avvio obfuscate js"

obfuscate_bundle_js "$BUILD_DIR/common/bundle"

# -----------------------------
# Node portatile
# -----------------------------
echo "📦 Node portatile"
if [ ! -d "$PREBUILD_DIR/node-arm64" ]; then
  mkdir -p "$PREBUILD_DIR"
  curl -sSL "https://nodejs.org/dist/v$NODE_VERSION/$NODE_DIST.tar.xz" -o "$PREBUILD_DIR/node.tar.xz"
  tar -xf "$PREBUILD_DIR/node.tar.xz" -C "$PREBUILD_DIR"
  mv "$PREBUILD_DIR/$NODE_DIST" "$PREBUILD_DIR/node-arm64"
  rm "$PREBUILD_DIR/node.tar.xz"
  echo "🔧 Node portatile scaricato e pronto"
fi

cp -r "$PREBUILD_DIR/node-arm64" "$BUILD_DIR/common/"

# -----------------------------
# Firefox Playwright
# -----------------------------
echo "📦 Firefox Playwright"
FIREFOX_SRC="$HOME/.cache/ms-playwright/firefox-1495"
FIREFOX_DEST="$BUILD_DIR/common/bundle/firefox-playwright"
ensure_file "$FIREFOX_SRC"

rm -rf "$FIREFOX_DEST"
cp -r "$FIREFOX_SRC" "$FIREFOX_DEST"
echo "🦊 Firefox Playwright copiato"

# -----------------------------
# start.sh
# -----------------------------
echo "📦 aggiungo i file .sh"
cat > "$BUILD_DIR/common/start.sh" << 'EOF'
#!/bin/bash
set -e
export RPI_MODE=true
export IS_BUNDLE_PROD=true
export WAYLAND_DISPLAY=wayland-0
export XDG_RUNTIME_DIR=/run/user/$(id -u)
export DISPLAY=
DIR="$(cd "$(dirname "$0")" && pwd)"

TMP_FIREFOX_DIR="$DIR/tmp-firefox"
rm -rf "$TMP_FIREFOX_DIR"
mkdir -p "$TMP_FIREFOX_DIR"

BUNDLE_FIREFOX="$DIR/bundle/firefox-playwright/firefox"
cp -r "$BUNDLE_FIREFOX"/* "$TMP_FIREFOX_DIR"/
chmod +x "$TMP_FIREFOX_DIR/firefox"

export PLAYWRIGHT_TEMP="$TMP_FIREFOX_DIR"

"$DIR/node-arm64/bin/node" "$DIR/bundle/routines/astrolabio.js"
EOF
chmod +x "$BUILD_DIR/common/start.sh"

# -----------------------------
# start-server.sh
# -----------------------------
cat > "$BUILD_DIR/common/start-server.sh" << 'EOF'
#!/bin/bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"

export RPI_MODE=true
export IS_BUNDLE_PROD=true

"$DIR/node-arm64/bin/node" "$DIR/bundle/server.js"
EOF
chmod +x "$BUILD_DIR/common/start-server.sh"

# -----------------------------
# UI
# -----------------------------
mkdir -p "$BUILD_DIR/common/ui"
ensure_file "$UI_DIST_SRC"
cp -r "$UI_DIST_SRC"/* "$BUILD_DIR/common/ui"/

# -----------------------------
# Caddyfile
# -----------------------------
HOTSPOT_IP="10.42.0.1"

cat > "$BUILD_DIR/common/Caddyfile" << EOF
:80

# =============================
# CAPTIVE PORTAL DETECTION
# =============================

root * /opt/vs-astrolabio/current/ui

@android path /generate_204 /gen_204
redir @android http://${HOTSPOT_IP}/ 302

@windows path /connecttest.txt /ncsi.txt /redirect /fwlink
redir @windows http://${HOTSPOT_IP}/ 302

@apple path /hotspot-detect.html /library/test/success.html /success.txt
redir @apple http://${HOTSPOT_IP}/ 302

@other path /canonical.html /kindle-wifi/wifistub.html
redir @other http://${HOTSPOT_IP}/ 302

route {
  handle_path /api/* {
    reverse_proxy 127.0.0.1:3000
  }

  @static file
  handle @static {
    file_server
  }

  handle {
    try_files {path} /index.html
    file_server
  }
}
EOF

# -----------------------------
# Versione
# -----------------------------
VERSION=$(node -p "require('$APP_DIR/package.json').version" 2>/dev/null || echo "0.0.0")
MIN_SUPPORTED_VERSION=$(node -p "require('$APP_DIR/package.json').minSupportedVersion || ''" 2>/dev/null || echo "")
[[ -n "$MIN_SUPPORTED_VERSION" ]] || { echo "❌ package.json non contiene minSupportedVersion"; exit 1; }
PUBLISHED_AT=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

echo "📌 Versione: $VERSION"
echo "📌 Min supported version: $MIN_SUPPORTED_VERSION"
echo "📌 Update title: $UPDATE_TITLE"
echo "📌 Update notes: $NOTES_JSON"
echo "📌 Channel: $UPDATE_CHANNEL"
echo "📌 Estimated install minutes: $ESTIMATED_INSTALL_MINUTES"
echo "📌 Mandatory: $UPDATE_MANDATORY"

# -----------------------------
# Crea pacchetti per modello
# -----------------------------
for MODEL in "${MODELS[@]}"; do
  echo
  echo "📦 Creo pacchetto per modello: $MODEL"

  MODEL_DIR="$BUILD_DIR/model-$MODEL"
  PAYLOAD_DIR="$MODEL_DIR/payload-root"
  OUTER_DIR="$MODEL_DIR/outer"
  PAYLOAD_FILE="payload.tar.gz"

  rm -rf "$MODEL_DIR"
  mkdir -p "$PAYLOAD_DIR" "$OUTER_DIR"

  cp -r "$BUILD_DIR/common/bundle" "$PAYLOAD_DIR/"
  cp -r "$BUILD_DIR/common/ui" "$PAYLOAD_DIR/"
  cp -r "$BUILD_DIR/common/node-arm64" "$PAYLOAD_DIR/"
  cp "$BUILD_DIR/common/start.sh" "$PAYLOAD_DIR/"
  cp "$BUILD_DIR/common/start-server.sh" "$PAYLOAD_DIR/"
  cp "$BUILD_DIR/common/Caddyfile" "$PAYLOAD_DIR/"

  PAYLOAD_PATH="$OUTER_DIR/$PAYLOAD_FILE"

  tar -czf "$PAYLOAD_PATH" -C "$PAYLOAD_DIR" \
    bundle \
    ui \
    node-arm64 \
    start.sh \
    start-server.sh \
    Caddyfile

  PAYLOAD_SHA256=$(sha256sum "$PAYLOAD_PATH" | awk '{print $1}')
  PAYLOAD_SIZE=$(stat -c%s "$PAYLOAD_PATH")

  write_update_manifest \
    "$OUTER_DIR/update-manifest.json" \
    "$VERSION" \
    "$PUBLISHED_AT" \
    "$MODEL" \
    "$PAYLOAD_FILE" \
    "$PAYLOAD_SHA256" \
    "$PAYLOAD_SIZE" \
    "$MIN_SUPPORTED_VERSION"

  OUTER_NAME="astrolabio-update-${VERSION}-${MODEL}.tar.gz"
  OUTER_PATH="$BUILD_DIR/$OUTER_NAME"

  tar -czf "$OUTER_PATH" -C "$OUTER_DIR" \
    update-manifest.json \
    "$PAYLOAD_FILE"

  OUTER_SHA256=$(sha256sum "$OUTER_PATH" | awk '{print $1}')
  OUTER_SIZE=$(stat -c%s "$OUTER_PATH")
  OUTER_URL="$ASSET_BASE_URL/$VERSION/$OUTER_NAME"

  echo "$VERSION" > "$UPDATES_OUT_DIR/version-$MODEL.txt"
  echo "$OUTER_SHA256" > "$UPDATES_OUT_DIR/sha256-$MODEL.txt"
  echo "$OUTER_SIZE" > "$UPDATES_OUT_DIR/size-$MODEL.txt"

  write_latest_json \
    "$UPDATES_OUT_DIR/latest-$MODEL.json" \
    "$VERSION" \
    "$PUBLISHED_AT" \
    "$MODEL" \
    "$OUTER_NAME" \
    "$OUTER_URL" \
    "$OUTER_SHA256" \
    "$OUTER_SIZE" \
    "$MIN_SUPPORTED_VERSION"

  echo "✅ Creato: $OUTER_PATH"
  echo "✅ Meta:   $UPDATES_OUT_DIR/latest-$MODEL.json"
done

echo
echo "=============================="
echo "Bundle creati con successo"
echo "Versione: $VERSION"
echo
echo "Pacchetti creati:"
ls -1 "$BUILD_DIR"/*.tar.gz
echo
echo "Meta creati:"
ls -1 "$UPDATES_OUT_DIR"
echo
echo "Comandi di installazione:"
echo
echo "sudo chmod +x $(realpath "$APP_DIR/scripts/installa-bundle.sh")"
echo
for MODEL in "${MODELS[@]}"; do
  OUTER_NAME="astrolabio-update-${VERSION}-${MODEL}.tar.gz"
  OUTER_PATH="$BUILD_DIR/$OUTER_NAME"

  echo "# $MODEL"
  echo "sudo $(realpath "$APP_DIR/scripts/installa-bundle.sh") $(realpath "$OUTER_PATH")"
  echo
done

echo "=============================="