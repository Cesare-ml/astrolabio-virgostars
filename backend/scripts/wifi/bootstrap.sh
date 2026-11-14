sudo tee /usr/local/lib/astrolabio/net/bootstrap.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

CONFIG_FILE="/etc/astrolabio/network.conf"
STATE_FILE="/var/lib/astrolabio/network-state.env"
RUNTIME_DIR="/var/lib/astrolabio"
PASSWORD_FILE="$RUNTIME_DIR/client-password"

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

reset_state_ap() {
  local mac_clean device_id reason
  reason="${1:-bootstrap_ap}"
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

ensure_state_file() {
  if [ ! -f "$STATE_FILE" ]; then
    reset_state_ap "init"
  fi
}

safe_source_state() {
  if [ -f "$STATE_FILE" ]; then
    # shellcheck disable=SC1090
    source "$STATE_FILE" || true
  fi
}

ensure_state_file
safe_source_state

if [ "${MODE:-ap}" = "sta" ] && [ -n "${TARGET_SSID:-}" ] && [ -f "$PASSWORD_FILE" ]; then
  PASSWORD="$(cat "$PASSWORD_FILE")"
  exec /usr/local/lib/astrolabio/net/sta-up.sh "$TARGET_SSID" "$PASSWORD"
fi

exec /usr/local/lib/astrolabio/net/ap-up.sh
EOF

sudo chmod +x /usr/local/lib/astrolabio/net/bootstrap.sh