sudo tee /usr/local/lib/astrolabio/net/factory-reset.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

CONFIG_FILE="/etc/astrolabio/network.conf"
STATE_FILE="/var/lib/astrolabio/network-state.env"
RUNTIME_DIR="/var/lib/astrolabio"
CLIENT_PASSWORD_FILE="$RUNTIME_DIR/client-password"
AP_PASSWORD_FILE="$RUNTIME_DIR/ap-password"
SCAN_FILE="$RUNTIME_DIR/wifi-scan.json"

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

CURRENT_MAC="$(get_mac_clean)"
CURRENT_DEVICE_ID="$(get_device_id)"

echo "Factory reset rete Astrolabio..."

nmcli connection down "$CLIENT_CONNAME" >/dev/null 2>&1 || true
nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true

nmcli connection down "$AP_CONNAME" >/dev/null 2>&1 || true
nmcli connection delete "$AP_CONNAME" >/dev/null 2>&1 || true

rm -f "$CLIENT_PASSWORD_FILE"
rm -f "$AP_PASSWORD_FILE"
rm -f "$SCAN_FILE"

cat > "$STATE_FILE" <<STATEEOF
DEVICE_MAC="$CURRENT_MAC"
DEVICE_ID="$CURRENT_DEVICE_ID"
MODE="ap"
LAST_SSID=""
LAST_RESULT="factory_reset"
LAST_IP=""
LAST_INET_OK="0"
FAILED_ATTEMPTS="0"
TARGET_SSID=""
STATEEOF

exec /usr/local/lib/astrolabio/net/ap-up.sh
EOF

sudo chmod +x /usr/local/lib/astrolabio/net/factory-reset.sh