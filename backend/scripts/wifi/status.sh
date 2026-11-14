sudo tee /usr/local/lib/astrolabio/net/status.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

CONFIG_FILE="/etc/astrolabio/network.conf"
STATE_FILE="/var/lib/astrolabio/network-state.env"

# shellcheck disable=SC1090
source "$CONFIG_FILE"

safe_source_state() {
  if [ -f "$STATE_FILE" ]; then
    # shellcheck disable=SC1090
    source "$STATE_FILE" || true
  fi
}

get_active_connection() {
  nmcli -t -f NAME,DEVICE connection show --active \
    | awk -F: -v iface="$INTERFACE" '$2 == iface {print $1; exit}'
}

get_ip() {
  ip -4 addr show "$INTERFACE" | awk '/inet / {print $2}' | cut -d/ -f1 | head -n1
}

get_sta_ssid() {
  local ssid
  ssid="$(iw dev "$INTERFACE" link 2>/dev/null | awk -F': ' '/SSID/ {print $2; exit}')"
  if [ -n "$ssid" ]; then
    echo "$ssid"
    return
  fi

  nmcli -t -f ACTIVE,SSID dev wifi | awk -F: '$1=="yes"{print $2; exit}'
}

get_short_id() {
  cat "/sys/class/net/$INTERFACE/address" | tr -d ':' | tail -c 5 | tr '[:lower:]' '[:upper:]'
}

get_ap_ssid() {
  echo "${AP_SSID_PREFIX}-$(get_short_id)"
}

get_wlan_operstate() {
  cat "/sys/class/net/$INTERFACE/operstate" 2>/dev/null || echo "unknown"
}

get_wlan_admin_state() {
  if ip link show "$INTERFACE" 2>/dev/null | grep -q "UP"; then
    echo "up"
  else
    echo "down"
  fi
}

get_rfkill_state() {
  if command -v rfkill >/dev/null 2>&1; then
    if rfkill list wifi 2>/dev/null | grep -qi "Soft blocked: yes"; then
      echo "soft-blocked"
      return
    fi
    if rfkill list wifi 2>/dev/null | grep -qi "Hard blocked: yes"; then
      echo "hard-blocked"
      return
    fi
  fi

  echo "unblocked"
}

json_escape() {
  python3 - <<'PY' "$1"
import json, sys
print(json.dumps(sys.argv[1]))
PY
}

safe_source_state

DEVICE_MAC="${DEVICE_MAC:-}"
DEVICE_ID="${DEVICE_ID:-}"
MODE_SAVED="${MODE:-unknown}"
LAST_SSID="${LAST_SSID:-}"
LAST_RESULT="${LAST_RESULT:-}"
LAST_IP="${LAST_IP:-}"
LAST_INET_OK="${LAST_INET_OK:-0}"
FAILED_ATTEMPTS="${FAILED_ATTEMPTS:-0}"
TARGET_SSID="${TARGET_SSID:-}"

ACTIVE_CONNECTION="$(get_active_connection || true)"
CURRENT_IP="$(get_ip || true)"
WLAN_OPERSTATE="$(get_wlan_operstate)"
WLAN_ADMIN_STATE="$(get_wlan_admin_state)"
WLAN_RFKILL="$(get_rfkill_state)"

MODE_REAL="unknown"
CURRENT_SSID=""

if [ "$WLAN_ADMIN_STATE" = "down" ]; then
  MODE_REAL="down"
elif [ "$ACTIVE_CONNECTION" = "$AP_CONNAME" ]; then
  MODE_REAL="ap"
  CURRENT_SSID="$(get_ap_ssid)"
elif [ "$ACTIVE_CONNECTION" = "$CLIENT_CONNAME" ]; then
  MODE_REAL="sta"
  CURRENT_SSID="$(get_sta_ssid || true)"
else
  LINKED_SSID="$(get_sta_ssid || true)"
  if [ -n "$LINKED_SSID" ]; then
    MODE_REAL="sta"
    CURRENT_SSID="$LINKED_SSID"
  elif [ "$MODE_SAVED" = "connecting" ]; then
    MODE_REAL="connecting"
    CURRENT_SSID="$TARGET_SSID"
  elif [ "$MODE_SAVED" = "ap" ] && [ "$WLAN_ADMIN_STATE" = "up" ]; then
    MODE_REAL="ap"
    CURRENT_SSID="$(get_ap_ssid)"
  elif [ "$MODE_SAVED" = "sta" ] && [ "$WLAN_ADMIN_STATE" = "up" ]; then
    MODE_REAL="sta"
    CURRENT_SSID="${LAST_SSID:-$TARGET_SSID}"
  fi
fi

if [ -z "$CURRENT_IP" ]; then
  CURRENT_IP="$LAST_IP"
fi

printf '{\n'
printf '  "mode": %s,\n' "$(json_escape "$MODE_REAL")"
printf '  "interface": %s,\n' "$(json_escape "$INTERFACE")"
printf '  "wlan_admin_state": %s,\n' "$(json_escape "$WLAN_ADMIN_STATE")"
printf '  "wlan_operstate": %s,\n' "$(json_escape "$WLAN_OPERSTATE")"
printf '  "wlan_rfkill": %s,\n' "$(json_escape "$WLAN_RFKILL")"
printf '  "active_connection": %s,\n' "$(json_escape "$ACTIVE_CONNECTION")"
printf '  "ssid": %s,\n' "$(json_escape "$CURRENT_SSID")"
printf '  "ip": %s,\n' "$(json_escape "$CURRENT_IP")"
printf '  "last_result": %s,\n' "$(json_escape "$LAST_RESULT")"
printf '  "last_ip": %s,\n' "$(json_escape "$LAST_IP")"
printf '  "last_inet_ok": %s,\n' "${LAST_INET_OK:-0}"
printf '  "failed_attempts": %s,\n' "${FAILED_ATTEMPTS:-0}"
printf '  "target_ssid": %s,\n' "$(json_escape "$TARGET_SSID")"
printf '  "device_mac": %s,\n' "$(json_escape "$DEVICE_MAC")"
printf '  "device_id": %s\n' "$(json_escape "$DEVICE_ID")"
printf '}\n'
EOF

sudo chmod +x /usr/local/lib/astrolabio/net/status.sh