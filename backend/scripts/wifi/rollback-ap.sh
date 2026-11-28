sudo tee /usr/local/lib/astrolabio/net/rollback-ap.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

CONFIG_FILE="/etc/astrolabio/network.conf"
STATE_FILE="/var/lib/astrolabio/network-state.env"

# shellcheck disable=SC1090
source "$CONFIG_FILE"

log() {
  logger -t astrolabio-wifi "[rollback] $*"
}

REASON="${1:-rollback}"

CURRENT_FAILED_ATTEMPTS=0
PREV_TARGET_SSID=""
PREV_DEVICE_MAC=""
PREV_DEVICE_ID=""

if [ -f "$STATE_FILE" ]; then
  # shellcheck disable=SC1090
  source "$STATE_FILE" || true
  CURRENT_FAILED_ATTEMPTS="${FAILED_ATTEMPTS:-0}"
  PREV_TARGET_SSID="${TARGET_SSID:-}"
  PREV_DEVICE_MAC="${DEVICE_MAC:-}"
  PREV_DEVICE_ID="${DEVICE_ID:-}"
fi

CURRENT_FAILED_ATTEMPTS=$((CURRENT_FAILED_ATTEMPTS + 1))

log "Rollback reason=$REASON"

nmcli connection down "$CLIENT_CONNAME" >/dev/null 2>&1 || true
nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true
nmcli connection down "$AP_CONNAME" >/dev/null 2>&1 || true
nmcli device disconnect "$INTERFACE" >/dev/null 2>&1 || true

rfkill unblock wifi >/dev/null 2>&1 || true
nmcli networking on >/dev/null 2>&1 || true
nmcli radio wifi off >/dev/null 2>&1 || true
sleep 2
nmcli radio wifi on >/dev/null 2>&1 || true
sleep 3
nmcli device set "$INTERFACE" managed yes >/dev/null 2>&1 || true
ip link set "$INTERFACE" down >/dev/null 2>&1 || true
sleep 1
ip link set "$INTERFACE" up >/dev/null 2>&1 || true
sleep 2

if ! /usr/local/lib/astrolabio/net/ap-up.sh >/dev/null 2>&1; then
  log "ap-up fallito dopo rollback, retry con restart NetworkManager"
  systemctl restart NetworkManager >/dev/null 2>&1 || true
  sleep 5
  /usr/local/lib/astrolabio/net/ap-up.sh >/dev/null 2>&1 || true
fi

cat > "$STATE_FILE" <<STATEEOF
DEVICE_MAC="${PREV_DEVICE_MAC:-}"
DEVICE_ID="${PREV_DEVICE_ID:-}"
MODE="ap"
LAST_SSID="$(/usr/local/bin/astrolabio-net show-ssid)"
LAST_RESULT="${REASON}"
LAST_IP="$(ip -4 addr show "$INTERFACE" | awk '/inet / {print $2}' | cut -d/ -f1 | head -n1)"
LAST_INET_OK="0"
FAILED_ATTEMPTS="${CURRENT_FAILED_ATTEMPTS}"
TARGET_SSID="${PREV_TARGET_SSID:-}"
STATEEOF

log "Rollback completato"
EOF

sudo chmod +x /usr/local/lib/astrolabio/net/rollback-ap.sh