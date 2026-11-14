sudo tee /usr/local/lib/astrolabio/net/sta-up.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

CONFIG_FILE="/etc/astrolabio/network.conf"
STATE_FILE="/var/lib/astrolabio/network-state.env"
RUNTIME_DIR="/var/lib/astrolabio"
PASSWORD_FILE="$RUNTIME_DIR/client-password"

# shellcheck disable=SC1090
source "$CONFIG_FILE"

SSID="${1:-}"
PASSWORD="${2-}"

if [ -z "$SSID" ]; then
  echo "Uso: sta-up.sh <ssid> [password]" >&2
  exit 1
fi

mkdir -p "$RUNTIME_DIR"

log() {
  logger -t astrolabio-wifi "[sta-up] $*"
}

is_hex64() {
  [[ "$1" =~ ^[0-9A-Fa-f]{64}$ ]]
}

is_valid_wpa_psk() {
  local p="$1"
  local len=${#p}
  if is_hex64 "$p"; then
    return 0
  fi
  [[ $len -ge 8 && $len -le 63 ]]
}

ensure_state_file() {
  if [ ! -f "$STATE_FILE" ]; then
    cat > "$STATE_FILE" <<STATEEOF
DEVICE_MAC=""
DEVICE_ID=""
MODE="ap"
LAST_SSID=""
LAST_RESULT="init"
LAST_IP=""
LAST_INET_OK="0"
FAILED_ATTEMPTS="0"
TARGET_SSID=""
STATEEOF
  fi
}

get_mac_clean() {
  cat "/sys/class/net/$INTERFACE/address" | tr -d ':'
}

get_device_id() {
  local mac_clean
  mac_clean="$(get_mac_clean)"
  echo -n "ASTROLABIO-DEVICE-${mac_clean}" | sha1sum | cut -c1-12 | tr '[:lower:]' '[:upper:]'
}

get_current_ip() {
  ip -4 addr show "$INTERFACE" | awk '/inet / {print $2}' | cut -d/ -f1 | head -n1
}

safe_source_state() {
  if [ -f "$STATE_FILE" ]; then
    # shellcheck disable=SC1090
    source "$STATE_FILE" || true
  fi
}

write_state_connecting() {
  local mac_clean device_id failed_attempts
  mac_clean="$(get_mac_clean)"
  device_id="$(get_device_id)"
  failed_attempts="${FAILED_ATTEMPTS:-0}"

  cat > "$STATE_FILE" <<STATEEOF
DEVICE_MAC="$mac_clean"
DEVICE_ID="$device_id"
MODE="connecting"
LAST_SSID="$SSID"
LAST_RESULT="connecting"
LAST_IP=""
LAST_INET_OK="0"
FAILED_ATTEMPTS="$failed_attempts"
TARGET_SSID="$SSID"
STATEEOF
}

write_state_connected() {
  local mac_clean device_id current_ip
  mac_clean="$(get_mac_clean)"
  device_id="$(get_device_id)"
  current_ip="$(get_current_ip)"

  cat > "$STATE_FILE" <<STATEEOF
DEVICE_MAC="$mac_clean"
DEVICE_ID="$device_id"
MODE="sta"
LAST_SSID="$SSID"
LAST_RESULT="sta_up"
LAST_IP="${current_ip:-}"
LAST_INET_OK="1"
FAILED_ATTEMPTS="0"
TARGET_SSID="$SSID"
STATEEOF
}

wait_for_ip() {
  local max_wait elapsed current_ip
  max_wait="${CONNECT_TIMEOUT:-40}"
  elapsed=0

  while [ "$elapsed" -lt "$max_wait" ]; do
    current_ip="$(get_current_ip)"
    if [ -n "$current_ip" ]; then
      return 0
    fi
    sleep 2
    elapsed=$((elapsed + 2))
  done

  return 1
}

rollback() {
  local reason="${1:-connect_failed}"
  log "rollback: $reason"
  /usr/local/lib/astrolabio/net/rollback-ap.sh "$reason" || true
}

ensure_state_file
safe_source_state

log "Tentativo connessione SSID=$SSID"

if [ -n "$PASSWORD" ] && ! is_valid_wpa_psk "$PASSWORD"; then
  log "Password client non valida per WPA-PSK (lunghezza ${#PASSWORD})"
  exit 2
fi

nmcli networking on >/dev/null 2>&1 || true
nmcli radio wifi on >/dev/null 2>&1 || true
rfkill unblock wifi >/dev/null 2>&1 || true
nmcli device set "$INTERFACE" managed yes >/dev/null 2>&1 || true

nmcli connection down "$CLIENT_CONNAME" >/dev/null 2>&1 || true
nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true

nmcli connection add \
  type wifi \
  ifname "$INTERFACE" \
  con-name "$CLIENT_CONNAME" \
  ssid "$SSID" >/dev/null

if [ -n "$PASSWORD" ]; then
  if ! nmcli connection modify "$CLIENT_CONNAME" \
    connection.autoconnect no \
    wifi-sec.key-mgmt wpa-psk \
    wifi-sec.psk "$PASSWORD" \
    ipv4.method auto \
    ipv6.method ignore >/dev/null 2>&1; then
    nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true
    log "Configurazione profilo client fallita"
    exit 3
  fi
else
  if ! nmcli connection modify "$CLIENT_CONNAME" \
    connection.autoconnect no \
    ipv4.method auto \
    ipv6.method ignore >/dev/null 2>&1; then
    nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true
    log "Configurazione profilo client open fallita"
    exit 3
  fi
fi

nmcli connection down "$AP_CONNAME" >/dev/null 2>&1 || true
nmcli device disconnect "$INTERFACE" >/dev/null 2>&1 || true
sleep 2
ip link set "$INTERFACE" up >/dev/null 2>&1 || true

write_state_connecting

if ! nmcli connection up "$CLIENT_CONNAME" >/dev/null 2>&1; then
  nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true
  rollback "connect_failed"
  exit 1
fi

if ! wait_for_ip; then
  nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true
  rollback "ip_timeout"
  exit 1
fi

if ! /usr/local/lib/astrolabio/net/test-inet.sh >/dev/null 2>&1; then
  nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true
  rollback "inet_failed"
  exit 1
fi

printf '%s' "$PASSWORD" > "$PASSWORD_FILE"
chmod 600 "$PASSWORD_FILE"

nmcli connection modify "$CLIENT_CONNAME" connection.autoconnect yes >/dev/null 2>&1 || true

write_state_connected
log "Connessione client riuscita"
echo "Connessione client riuscita"
EOF

sudo chmod +x /usr/local/lib/astrolabio/net/sta-up.sh