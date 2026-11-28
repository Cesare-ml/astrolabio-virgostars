sudo tee /usr/local/bin/astrolabio-sync-system-to-rtc > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

HWCLOCK_BIN="/usr/sbin/hwclock"

if [[ ! -x "$HWCLOCK_BIN" ]]; then
  echo "hwclock non trovato in $HWCLOCK_BIN"
  exit 1
fi

if [[ ! -e /dev/rtc0 ]]; then
  echo "RTC non disponibile"
  exit 0
fi

for i in {1..60}; do
  SYNCED="$(timedatectl show -p NTPSynchronized --value 2>/dev/null || true)"
  if [[ "$SYNCED" == "yes" ]]; then
    "$HWCLOCK_BIN" --systohc
    echo "RTC aggiornato da system clock"
    date '+SYSTEM %F %T %Z'
    "$HWCLOCK_BIN" -r | sed 's/^/RTC /'
    exit 0
  fi
  sleep 2
done

echo "NTP non sincronizzato entro il timeout, RTC non aggiornato"
exit 0
EOF

sudo chmod 755 /usr/local/bin/astrolabio-sync-system-to-rtc