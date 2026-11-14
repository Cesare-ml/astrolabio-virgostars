sudo tee /usr/local/lib/astrolabio/net/forget-client.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

CONFIG_FILE="/etc/astrolabio/network.conf"
STATE_FILE="/var/lib/astrolabio/network-state.env"
PASSWORD_FILE="/var/lib/astrolabio/client-password"

source "$CONFIG_FILE"

DEVICE_MAC=""
DEVICE_ID=""
FAILED_ATTEMPTS="0"

if [ -f "$STATE_FILE" ]; then
  # shellcheck disable=SC1090
  source "$STATE_FILE" || true
fi

nmcli connection down "$CLIENT_CONNAME" >/dev/null 2>&1 || true
nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true

rm -f "$PASSWORD_FILE"

cat > "$STATE_FILE" <<STATEEOF
DEVICE_MAC="${DEVICE_MAC:-}"
DEVICE_ID="${DEVICE_ID:-}"
MODE="ap"
LAST_SSID=""
LAST_RESULT="forget_client"
LAST_IP=""
LAST_INET_OK="0"
FAILED_ATTEMPTS="${FAILED_ATTEMPTS:-0}"
TARGET_SSID=""
STATEEOF

exec /usr/local/lib/astrolabio/net/ap-up.sh
EOF

sudo chmod +x /usr/local/lib/astrolabio/net/forget-client.sh