sudo tee /usr/local/lib/astrolabio/net/ap-up.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

CONFIG_FILE="/etc/astrolabio/network.conf"
STATE_FILE="/var/lib/astrolabio/network-state.env"

# shellcheck disable=SC1090
source "$CONFIG_FILE"

log() {
  logger -t astrolabio-wifi "[ap-up] $*"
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

get_short_id() {
  get_mac_clean | tail -c 5 | tr '[:lower:]' '[:upper:]'
}

get_device_id() {
  local mac_clean
  mac_clean="$(get_mac_clean)"
  echo -n "ASTROLABIO-DEVICE-${mac_clean}" | sha1sum | cut -c1-12 | tr '[:lower:]' '[:upper:]'
}

get_ssid() {
  echo "${AP_SSID_PREFIX}-$(get_short_id)"
}

get_password() {
  local PASS_FILE="/var/lib/astrolabio/ap-password"

  if [ -f "$PASS_FILE" ]; then
    cat "$PASS_FILE"
    return
  fi

  local short_id hash
  short_id="$(get_short_id)"
  hash="$(echo -n "${PASS_SALT}-${short_id}" | sha1sum | awk '{print $1}')"
  echo "${hash:0:$PASS_LEN}" | tr '[:lower:]' '[:upper:]'
}

get_current_ip() {
  ip -4 addr show "$INTERFACE" | awk '/inet / {print $2}' | cut -d/ -f1 | head -n1
}

write_state() {
  local ssid mac_clean device_id current_ip failed_attempts target_ssid
  ssid="$(get_ssid)"
  mac_clean="$(get_mac_clean)"
  device_id="$(get_device_id)"
  current_ip="$(get_current_ip)"

  if [ -f "$STATE_FILE" ]; then
    # shellcheck disable=SC1090
    source "$STATE_FILE" || true
  fi

  failed_attempts="${FAILED_ATTEMPTS:-0}"
  target_ssid="${TARGET_SSID:-}"

  cat > "$STATE_FILE" <<STATEEOF
DEVICE_MAC="$mac_clean"
DEVICE_ID="$device_id"
MODE="ap"
LAST_SSID="$ssid"
LAST_RESULT="ap_up"
LAST_IP="${current_ip:-}"
LAST_INET_OK="0"
FAILED_ATTEMPTS="$failed_attempts"
TARGET_SSID="$target_ssid"
STATEEOF
}

main() {
  local ssid password
  ssid="$(get_ssid)"
  password="$(get_password)"

  log "Configurazione AP: $ssid"

  rfkill unblock wifi >/dev/null 2>&1 || true
  nmcli networking on >/dev/null 2>&1 || true
  nmcli radio wifi off >/dev/null 2>&1 || true
  sleep 2
  nmcli radio wifi on >/dev/null 2>&1 || true
  sleep 3

  nmcli device set "$INTERFACE" managed yes >/dev/null 2>&1 || true
  nmcli device disconnect "$INTERFACE" >/dev/null 2>&1 || true
  ip link set "$INTERFACE" down >/dev/null 2>&1 || true
  sleep 1
  ip link set "$INTERFACE" up >/dev/null 2>&1 || true
  sleep 2

  nmcli connection down "$CLIENT_CONNAME" >/dev/null 2>&1 || true
  nmcli connection delete "$CLIENT_CONNAME" >/dev/null 2>&1 || true
  nmcli connection down "$AP_CONNAME" >/dev/null 2>&1 || true
  nmcli connection delete "$AP_CONNAME" >/dev/null 2>&1 || true
  sleep 1

  nmcli connection add \
    type wifi \
    ifname "$INTERFACE" \
    con-name "$AP_CONNAME" \
    autoconnect yes \
    ssid "$ssid" >/dev/null

  nmcli connection modify "$AP_CONNAME" \
    connection.autoconnect yes \
    connection.autoconnect-priority 100 \
    802-11-wireless.mode ap \
    802-11-wireless.band bg \
    wifi-sec.key-mgmt wpa-psk \
    wifi-sec.psk "$password" \
    ipv4.method shared \
    ipv6.method ignore >/dev/null

  if ! nmcli connection up "$AP_CONNAME" >/dev/null 2>&1; then
    log "Primo tentativo AP fallito, restart NetworkManager"
    systemctl restart NetworkManager >/dev/null 2>&1 || true
    sleep 5
    rfkill unblock wifi >/dev/null 2>&1 || true
    nmcli networking on >/dev/null 2>&1 || true
    nmcli radio wifi on >/dev/null 2>&1 || true
    nmcli device set "$INTERFACE" managed yes >/dev/null 2>&1 || true
    ip link set "$INTERFACE" up >/dev/null 2>&1 || true
    sleep 3
    nmcli connection up "$AP_CONNAME" >/dev/null
  fi

  sleep 3

  ensure_state_file
  write_state

  log "AP attivo ssid=$ssid ip=$(get_current_ip)"
}

main "$@"
EOF

sudo chmod +x /usr/local/lib/astrolabio/net/ap-up.sh