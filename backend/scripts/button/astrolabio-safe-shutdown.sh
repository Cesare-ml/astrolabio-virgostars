sudo tee /usr/local/bin/astrolabio-safe-shutdown > /dev/null <<'EOF'
#!/bin/bash
set -u

SAFE_MARKER="/var/lib/astrolabio/eink-safe-last-shutdown"

log() {
  logger -t astrolabio-safe-shutdown "$*" || true
  echo "$*"
}

mkdir -p /var/lib/astrolabio
rm -f "$SAFE_MARKER" || true

log "Stopping vs-loop..."
systemctl stop vs-loop || true
#sleep 2

log "Clear schermo e-ink"
if /usr/local/bin/astrolabio-eink-clear; then
  touch "$SAFE_MARKER"
  sync
  log "Clear completata, marker salvato"
else
  log "Clear fallita, marker non salvato"
fi

log "Poweroff sistema"
systemctl poweroff
EOF

sudo chmod +x /usr/local/bin/astrolabio-safe-shutdown