sudo tee /usr/local/bin/astrolabio-time-status > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

HWCLOCK_BIN="$(command -v hwclock || true)"

echo "system_utc_iso=$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
echo "system_unix_ms=$(($(date -u +%s) * 1000))"
echo "timezone=UTC"
echo "ntp=$(timedatectl show -p NTP --value 2>/dev/null || true)"
echo "ntp_synced=$(timedatectl show -p NTPSynchronized --value 2>/dev/null || true)"

if [[ -e /dev/rtc0 ]]; then
  echo "rtc_device=/dev/rtc0"
  if [[ -n "$HWCLOCK_BIN" ]]; then
    RTC_RAW="$("$HWCLOCK_BIN" -r 2>/dev/null | head -n1 || true)"
    echo "rtc_raw=$RTC_RAW"
  else
    echo "rtc_raw=hwclock_missing"
  fi
else
  echo "rtc_device=missing"
  echo "rtc_raw=unavailable"
fi
EOF

sudo chmod 755 /usr/local/bin/astrolabio-time-status