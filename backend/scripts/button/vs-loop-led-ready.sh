sudo tee /usr/local/bin/vs-loop-led-ready.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

READY_DIR="/run/astrolabio"
READY_FILE="$READY_DIR/vs-loop-first-frame.ready"
WAIT_SECONDS=200

log() {
  logger -t vs-loop-led-ready "$1" || true
}

mkdir -p "$READY_DIR"
rm -f "$READY_FILE" || true

log "vs-loop attivo, attendo ${WAIT_SECONDS}s prima di spegnere LED boot"
sleep "$WAIT_SECONDS"

touch "$READY_FILE"
log "Creato marker boot-ready: $READY_FILE"

exit 0
EOF

sudo chmod +x /usr/local/bin/vs-loop-led-ready.sh