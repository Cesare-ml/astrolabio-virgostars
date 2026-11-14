sudo tee /usr/local/bin/astrolabio-set-time > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

UTC_ISO_INPUT="${1:-}"
HWCLOCK_BIN="$(command -v hwclock || true)"

if [[ -z "$UTC_ISO_INPUT" ]]; then
  echo "Uso: astrolabio-set-time '2026-03-15T14:35:00Z'"
  exit 2
fi

if ! date -u -d "$UTC_ISO_INPUT" '+%Y-%m-%dT%H:%M:%SZ' >/dev/null 2>&1; then
  echo "Formato UTC ISO non valido: $UTC_ISO_INPUT"
  exit 2
fi

NEW_UTC="$(date -u -d "$UTC_ISO_INPUT" '+%Y-%m-%d %H:%M:%S')"

timedatectl set-ntp false
timedatectl set-timezone UTC
timedatectl set-time "$NEW_UTC"

if [[ -e /dev/rtc0 && -n "$HWCLOCK_BIN" ]]; then
  "$HWCLOCK_BIN" --systohc
fi

echo "OK"
echo "system_utc_iso=$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
echo "system_unix_ms=$(($(date -u +%s) * 1000))"

if [[ -e /dev/rtc0 ]]; then
  if [[ -n "$HWCLOCK_BIN" ]]; then
    echo "rtc_raw=$("$HWCLOCK_BIN" -r | head -n1)"
  else
    echo "rtc_raw=hwclock_missing"
  fi
else
  echo "rtc_raw=unavailable"
fi
EOF

sudo chmod 755 /usr/local/bin/astrolabio-set-time