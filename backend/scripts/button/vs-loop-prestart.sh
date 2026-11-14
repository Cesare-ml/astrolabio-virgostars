sudo tee /usr/local/bin/vs-loop-prestart.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

READY_DIR="/run/astrolabio"
READY_FILE="$READY_DIR/vs-loop-first-frame.ready"
SAFE_MARKER="/var/lib/astrolabio/eink-safe-last-shutdown"

mkdir -p "$READY_DIR"
rm -f "$READY_FILE" || true

if [[ -f "$SAFE_MARKER" ]]; then
  logger -t vs-loop-prestart "Marker safe presente: salto clear al boot" || true
  rm -f "$SAFE_MARKER" || true
else
  logger -t vs-loop-prestart "Marker safe assente: clear schermo al boot" || true
  /usr/local/bin/astrolabio-eink-clear || true
fi

exit 0
EOF

sudo chmod +x /usr/local/bin/vs-loop-prestart.sh