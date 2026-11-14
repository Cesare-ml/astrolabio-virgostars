sudo tee /usr/local/bin/astrolabio-eink-clear > /dev/null <<'EOF'
#!/bin/bash
set -u

ASTROLABIO_USER="vs"
CONFIG_FILE="/home/${ASTROLABIO_USER}/.vs-astrolabio/e-ink.config.json"
BASE_DIR="/opt/vs-astrolabio/current/bundle/scripts/e-ink-updater/6p-7_8p"

log() {
  logger -t astrolabio-eink-clear "$*"
  echo "$*"
}

if [[ ! -f "$CONFIG_FILE" ]]; then
  log "Config e-ink non trovata: $CONFIG_FILE"
  exit 0
fi

read_config() {
python3 - "$CONFIG_FILE" <<'PY'
import json, sys
path=sys.argv[1]
with open(path,"r",encoding="utf-8") as f:
    d=json.load(f)
print(d.get("display",""))
print(d.get("VCOM_display",""))
PY
}

mapfile -t CFG < <(read_config)

DISPLAY_TYPE="${CFG[0]:-}"
VCOM_DISPLAY="${CFG[1]:-}"

if [[ -z "$DISPLAY_TYPE" || -z "$VCOM_DISPLAY" ]]; then
  log "display o VCOM_display mancanti"
  exit 0
fi

BIN=""

case "$DISPLAY_TYPE" in
  "6p")
    if [[ -x "$BASE_DIR/epd6" ]]; then
      BIN="$BASE_DIR/epd6"
    elif [[ -x "$BASE_DIR/6p" ]]; then
      BIN="$BASE_DIR/6p"
    fi
  ;;
  "7.8p")
    if [[ -x "$BASE_DIR/epd7_8" ]]; then
      BIN="$BASE_DIR/epd7_8"
    elif [[ -x "$BASE_DIR/7_8p" ]]; then
      BIN="$BASE_DIR/7_8p"
    fi
  ;;
esac

if [[ -n "$BIN" ]]; then
  log "Clean e-ink display=$DISPLAY_TYPE VCOM=$VCOM_DISPLAY bin=$BIN"
  sudo "$BIN" "$VCOM_DISPLAY" 0 clear || log "Clear fallita"
  sleep 1
else
  log "Driver e-ink non trovato per display=$DISPLAY_TYPE"
fi

exit 0
EOF

sudo chmod +x /usr/local/bin/astrolabio-eink-clear