sudo tee /usr/local/bin/astrolabio-net > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

BASE_DIR="/usr/local/lib/astrolabio/net"
CONFIG_FILE="/etc/astrolabio/network.conf"
STATE_FILE="/var/lib/astrolabio/network-state.env"
RUNTIME_DIR="/var/lib/astrolabio"
CLIENT_PASSWORD_FILE="$RUNTIME_DIR/client-password"

# shellcheck disable=SC1090
source "$CONFIG_FILE"

usage() {
  cat <<USAGE
Uso:
  astrolabio-net factory-reset
  astrolabio-net ap
  astrolabio-net connect "<ssid>" "<password>"
  astrolabio-net rollback [reason]
  astrolabio-net forget-client
  astrolabio-net test-inet
  astrolabio-net status
  astrolabio-net current-ip
  astrolabio-net current-mode
  astrolabio-net current-ssid
  astrolabio-net current-connection
  astrolabio-net set-pass "<password>"
  astrolabio-net show-pass
  astrolabio-net show-ssid
  astrolabio-net show-mac
  astrolabio-net show-device-id
  astrolabio-net show-credentials
  astrolabio-net scan
  astrolabio-net scan-result
  astrolabio-net wlan-down
  astrolabio-net wlan-up
  astrolabio-net wlan-status
USAGE
}

ensure_runtime_dir() {
  mkdir -p "$RUNTIME_DIR"
  chmod 755 "$RUNTIME_DIR" || true
}

get_mac_clean() {
  cat "/sys/class/net/$INTERFACE/address" | tr -d ':'
}

get_short_id() {
  get_mac_clean | tail -c 5 | tr '[:lower:]' '[:upper:]'
}

show_ssid() {
  echo "${AP_SSID_PREFIX}-$(get_short_id)"
}

default_pass() {
  local short_id hash pass
  short_id="$(get_short_id)"
  hash="$(echo -n "${PASS_SALT}-${short_id}" | sha1sum | awk '{print $1}')"
  pass="$(echo "${hash:0:$PASS_LEN}" | tr '[:lower:]' '[:upper:]')"
  echo "$pass"
}

show_pass() {
  local custom_file="$RUNTIME_DIR/ap-password"
  if [ -f "$custom_file" ]; then
    cat "$custom_file"
  else
    default_pass
  fi
}

show_device_id() {
  local mac_clean
  mac_clean="$(get_mac_clean)"
  echo -n "ASTROLABIO-DEVICE-${mac_clean}" | sha1sum | cut -c1-12 | tr '[:lower:]' '[:upper:]'
}

show_credentials() {
  echo "MAC: $(get_mac_clean)"
  echo "SSID: $(show_ssid)"
  echo "PASSWORD: $(show_pass)"
  echo "DEVICE_ID: $(show_device_id)"
  echo "IP: $(ip -4 addr show "$INTERFACE" | awk '/inet / {print $2}' | cut -d/ -f1 | head -n1)"
}

current_connection() {
  nmcli -t -f NAME,DEVICE connection show --active \
    | awk -F: -v iface="$INTERFACE" '$2 == iface {print $1; exit}'
}

current_mode() {
  local active
  active="$(current_connection || true)"

  if [ "$active" = "$AP_CONNAME" ]; then
    echo "ap"
    return
  fi

  if [ "$active" = "$CLIENT_CONNAME" ]; then
    echo "sta"
    return
  fi

  if [ -f "$STATE_FILE" ]; then
    # shellcheck disable=SC1090
    source "$STATE_FILE" || true
    echo "${MODE:-unknown}"
  else
    echo "unknown"
  fi
}

current_ssid() {
  local mode
  mode="$(current_mode)"
  if [ "$mode" = "ap" ]; then
    show_ssid
  else
    iw dev "$INTERFACE" link 2>/dev/null | awk -F': ' '/SSID/ {print $2; exit}'
  fi
}

wlan_status() {
  local admin_state oper_state rfkill_state

  if ip link show "$INTERFACE" 2>/dev/null | grep -q "UP"; then
    admin_state="up"
  else
    admin_state="down"
  fi

  oper_state="$(cat "/sys/class/net/$INTERFACE/operstate" 2>/dev/null || echo "unknown")"

  if command -v rfkill >/dev/null 2>&1; then
    if rfkill list wifi 2>/dev/null | grep -qi "Soft blocked: yes"; then
      rfkill_state="soft-blocked"
    elif rfkill list wifi 2>/dev/null | grep -qi "Hard blocked: yes"; then
      rfkill_state="hard-blocked"
    else
      rfkill_state="unblocked"
    fi
  else
    rfkill_state="unknown"
  fi

  printf '{'
  printf '"interface":"%s",' "$INTERFACE"
  printf '"admin_state":"%s",' "$admin_state"
  printf '"operstate":"%s",' "$oper_state"
  printf '"rfkill":"%s"' "$rfkill_state"
  printf '}\n'
}

wlan_down() {
  echo "Spengo $INTERFACE..."

  nmcli connection down "$AP_CONNAME" >/dev/null 2>&1 || true
  nmcli connection down "$CLIENT_CONNAME" >/dev/null 2>&1 || true
  nmcli device disconnect "$INTERFACE" >/dev/null 2>&1 || true
  ip link set "$INTERFACE" down >/dev/null 2>&1 || true

  echo "$INTERFACE down"
}

wlan_up() {
  local LOG_FILE="/var/lib/astrolabio/wlan-up.log"
  local saved_mode="unknown"
  local saved_target=""
  local saved_password=""
  local rc=0

  mkdir -p /var/lib/astrolabio
  : > "$LOG_FILE"

  log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "$LOG_FILE"
  }

  log "=== wlan_up start ==="
  log "INTERFACE=$INTERFACE"

  rfkill unblock wifi >>"$LOG_FILE" 2>&1 || true
  ip link set "$INTERFACE" up >>"$LOG_FILE" 2>&1 || true
  nmcli networking on >>"$LOG_FILE" 2>&1 || true
  nmcli radio wifi on >>"$LOG_FILE" 2>&1 || true
  nmcli device set "$INTERFACE" managed yes >>"$LOG_FILE" 2>&1 || true

  sleep 3

  log "--- device status after bring-up ---"
  ip link show "$INTERFACE" >>"$LOG_FILE" 2>&1 || true
  nmcli device status >>"$LOG_FILE" 2>&1 || true
  nmcli connection show --active >>"$LOG_FILE" 2>&1 || true

  if [ -f "$STATE_FILE" ]; then
    # shellcheck disable=SC1090
    source "$STATE_FILE" || true
    saved_mode="${MODE:-unknown}"
    saved_target="${TARGET_SSID:-}"
  fi

  log "saved_mode=$saved_mode"
  log "saved_target=$saved_target"

  if [ "$saved_mode" = "ap" ]; then
    log "Trying AP restore..."
    /usr/local/lib/astrolabio/net/ap-up.sh >>"$LOG_FILE" 2>&1
    rc=$?
    log "ap-up rc=$rc"
    exit $rc
  fi

  if [ "$saved_mode" = "sta" ]; then
    if [ -f "/var/lib/astrolabio/client-password" ] && [ -n "$saved_target" ]; then
      saved_password="$(cat /var/lib/astrolabio/client-password)"
      log "Trying STA restore to SSID=$saved_target"

      /usr/local/lib/astrolabio/net/sta-up.sh "$saved_target" "$saved_password" >>"$LOG_FILE" 2>&1
      rc=$?
      log "sta-up rc=$rc"

      if [ "$rc" -eq 0 ]; then
        log "STA restore OK"
        if systemctl is-active --quiet avahi-daemon; then
          systemctl restart avahi-daemon >/dev/null 2>&1 || true
          log "avahi-daemon restarted"
        fi
        exit 0
      fi

      log "STA restore failed, forcing rollback to AP..."
      /usr/local/lib/astrolabio/net/rollback-ap.sh "wlan_up_sta_failed" >>"$LOG_FILE" 2>&1
      rc=$?
      log "rollback-ap rc=$rc"
      exit $rc
    fi

    log "STA state found but missing credentials, forcing rollback to AP..."
    /usr/local/lib/astrolabio/net/rollback-ap.sh "wlan_up_missing_credentials" >>"$LOG_FILE" 2>&1
    rc=$?
    log "rollback-ap rc=$rc"
    exit $rc
  fi

  log "Unknown saved state, forcing rollback to AP..."
  /usr/local/lib/astrolabio/net/rollback-ap.sh "wlan_up_unknown_state" >>"$LOG_FILE" 2>&1
  rc=$?
  log "rollback-ap rc=$rc"
  exit $rc
}

show_wlan_up_log() {
  local LOG_FILE="/var/lib/astrolabio/wlan-up.log"
  if [ -f "$LOG_FILE" ]; then
    cat "$LOG_FILE"
  else
    echo "Nessun log wlan-up disponibile"
  fi
}

scan_wifi() {
  ensure_runtime_dir

  local scan_file="$RUNTIME_DIR/wifi-scan.json"
  local initial_mode
  initial_mode="$(current_mode)"

  echo '{"status":"running","networks":[]}' > "$scan_file"

  if [ "$initial_mode" = "ap" ]; then
    echo "Stopping AP..."
    nmcli connection down "$AP_CONNAME" >/dev/null 2>&1 || true
    nmcli device disconnect "$INTERFACE" >/dev/null 2>&1 || true
    sleep 2
  else
    echo "Keeping current STA mode during scan..."
  fi

  echo "Scanning..."
  nmcli device wifi rescan ifname "$INTERFACE" >/dev/null 2>&1 || true
  sleep 2

  nmcli -t -f SSID,SIGNAL,SECURITY device wifi list ifname "$INTERFACE" \
    | awk -F: '
      BEGIN { print "{\"status\":\"done\",\"networks\":["; first=1 }
      {
        if ($1 != "") {
          gsub(/"/,"\\\"",$1)
          gsub(/"/,"\\\"",$3)
          if (!first) printf(",")
          printf("{\"ssid\":\"%s\",\"signal\":%s,\"security\":\"%s\"}", $1, ($2=="" ? 0 : $2), $3)
          first=0
        }
      }
      END { print "]}" }
    ' > "$scan_file"

  if [ "$initial_mode" = "ap" ]; then
    echo "Restarting AP..."
    sleep 1
    /usr/local/lib/astrolabio/net/ap-up.sh
  else
    echo "Keeping STA mode..."
  fi
}

scan_result() {
  local scan_file="$RUNTIME_DIR/wifi-scan.json"

  if [ -f "$scan_file" ]; then
    cat "$scan_file"
  else
    echo '{"status":"idle","networks":[]}'
  fi
}

set_ap_pass() {
  ensure_runtime_dir

  local pass_file="$RUNTIME_DIR/ap-password"
  local newpass="${1:-}"

  if [ -z "$newpass" ]; then
    echo "Uso: astrolabio-net set-pass <password>" >&2
    exit 1
  fi

  if [ "${#newpass}" -lt 8 ]; then
    echo "Password troppo corta (min 8)" >&2
    exit 1
  fi

  printf '%s' "$newpass" > "$pass_file"
  chmod 600 "$pass_file"

  echo "Nuova password salvata"

  if [ "$(current_mode)" = "ap" ]; then
    echo "Riavvio AP..."
    /usr/local/lib/astrolabio/net/ap-up.sh
  fi
}

case "${1:-}" in
  factory-reset)
    exec "$BASE_DIR/factory-reset.sh"
    ;;
  ap)
    exec "$BASE_DIR/ap-up.sh"
    ;;
  connect)
    shift
    exec "$BASE_DIR/sta-up.sh" "${1:-}" "${2:-}"
    ;;
  rollback)
    shift
    exec "$BASE_DIR/rollback-ap.sh" "${1:-manual_rollback}"
    ;;
  forget-client)
    exec "$BASE_DIR/forget-client.sh"
    ;;
  test-inet)
    exec "$BASE_DIR/test-inet.sh"
    ;;
  status)
    exec "$BASE_DIR/status.sh"
    ;;
  current-ip)
    ip -4 addr show "$INTERFACE" | awk '/inet / {print $2}' | cut -d/ -f1 | head -n1
    ;;
  current-mode)
    current_mode
    ;;
  current-ssid)
    current_ssid
    ;;
  current-connection)
    current_connection
    ;;
  set-pass)
    shift
    set_ap_pass "${1:-}"
    ;;
  show-pass)
    show_pass
    ;;
  show-ssid)
    show_ssid
    ;;
  show-mac)
    get_mac_clean
    ;;
  show-device-id)
    show_device_id
    ;;
  show-credentials)
    show_credentials
    ;;
  scan)
    scan_wifi
    ;;
  scan-result)
    scan_result
    ;;
  wlan-down)
    wlan_down
    ;;
  wlan-up)
    wlan_up
    ;;
  wlan-up-log)
    show_wlan_up_log
    ;;
  wlan-status)
    wlan_status
    ;;
  *)
    usage
    exit 1
    ;;
esac
EOF

sudo chmod +x /usr/local/bin/astrolabio-net