sudo tee /usr/local/bin/astrolabio-save-system-to-rtc > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

HWCLOCK_BIN="$(command -v hwclock || true)"

if [[ ! -e /dev/rtc0 ]]; then
  echo "RTC non disponibile"
  exit 0
fi

if [[ -z "$HWCLOCK_BIN" ]]; then
  echo "hwclock non installato"
  exit 1
fi

"$HWCLOCK_BIN" --systohc
echo "OK"
"$HWCLOCK_BIN" -r
EOF

sudo chmod 755 /usr/local/bin/astrolabio-save-system-to-rtc