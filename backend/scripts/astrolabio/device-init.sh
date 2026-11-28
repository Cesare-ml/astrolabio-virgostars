sudo tee /usr/local/lib/astrolabio/device-init.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

CONFIG_FILE="/etc/astrolabio/network.conf"
STATE_FILE="/var/lib/astrolabio/network-state.env"
RUNTIME_DIR="/var/lib/astrolabio"
PASSWORD_FILE="$RUNTIME_DIR/client-password"
ASTROLABIO_USER="vs"
EINK_CONFIG_FILE="/home/${ASTROLABIO_USER}/.vs-astrolabio/e-ink.config.json"

# shellcheck disable=SC1090
source "$CONFIG_FILE"

mkdir -p "$RUNTIME_DIR"

get_mac_clean() {
  cat "/sys/class/net/$INTERFACE/address" | tr -d ':'
}

get_device_id() {
  local mac_clean
  mac_clean="$(get_mac_clean)"
  echo -n "ASTROLABIO-DEVICE-${mac_clean}" | sha1sum | cut -c1-12 | tr '[:lower:]' '[:upper:]'
}

write_state_ap() {
  local reason
  local mac_clean
  local device_id

  reason="${1:-init}"
  mac_clean="$(get_mac_clean)"
  device_id="$(get_device_id)"

  cat > "$STATE_FILE" <<STATEEOF
DEVICE_MAC="$mac_clean"
DEVICE_ID="$device_id"
MODE="ap"
LAST_SSID=""
LAST_RESULT="$reason"
LAST_IP=""
LAST_INET_OK="0"
FAILED_ATTEMPTS="0"
TARGET_SSID=""
STATEEOF
}

safe_source_state() {
  if [ -f "$STATE_FILE" ]; then
    # shellcheck disable=SC1090
    source "$STATE_FILE" || true
  fi
}

log() {
  echo "[astrolabio-device-init] $*"
}

# primo avvio assoluto
if [ ! -f "$STATE_FILE" ]; then
  log "STATE_FILE assente: inizializzo stato AP"
  write_state_ap "init"
  exit 0
fi

safe_source_state

CURRENT_MAC="$(get_mac_clean)"
CURRENT_ID="$(get_device_id)"

# clone-safe reset
if [ -n "${DEVICE_MAC:-}" ] && [ "${DEVICE_MAC:-}" != "$CURRENT_MAC" ]; then
  log "Clone rilevato: DEVICE_MAC salvato=$DEVICE_MAC, corrente=$CURRENT_MAC"

  nmcli connection down "$CLIENT_CONNAME" >/dev/null 2>&1 || true
  nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true

  rm -f "$PASSWORD_FILE"
  rm -f "$EINK_CONFIG_FILE"

  write_state_ap "clone_safe_reset"

  log "Reset clone-safe completato. Device ID corrente: $CURRENT_ID"
  exit 0
fi

# eventuale stato corrotto o incompleto: riallinea DEVICE_ID
if [ "${DEVICE_ID:-}" != "$CURRENT_ID" ]; then
  log "DEVICE_ID disallineato: aggiorno state file"
  write_state_ap "device_id_realigned"
  exit 0
fi

log "Nessun clone rilevato, stato device coerente"
exit 0
EOF

sudo chmod +x /usr/local/lib/astrolabio/device-init.sh