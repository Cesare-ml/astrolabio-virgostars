sudo tee /usr/local/bin/vs-watchdog.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

BASE="/opt/vs-astrolabio"
CURRENT="$BASE/current"
RELEASES="$BASE/releases"
SHARED="$BASE/shared"

LAST_GOOD_FILE="$SHARED/last_good_version"
PENDING_UPDATE_FILE="$SHARED/pending_update"
BOOT_OK_FILE="$SHARED/boot-ok-version"
STATUS_FILE="$SHARED/update-status.json"

WAIT_SECONDS=45

log() {
  logger -t vs-watchdog "$1" || true
}

write_status() {
  local state="$1"
  local msg="$2"
  local phase="${3:-}"

  if command -v jq >/dev/null 2>&1; then
    jq -n \
      --arg state "$state" \
      --arg message "$msg" \
      --arg ts "$(date -Is)" \
      --arg phase "$phase" \
      '{state:$state,message:$message,ts:$ts,phase:$phase}' > "$STATUS_FILE"
  fi
}

is_valid_release() {
  local rel="$1"
  [[ -n "$rel" ]] || return 1
  [[ -d "$rel" ]] || return 1
  [[ -x "$rel/start.sh" ]] || return 1
  [[ -x "$rel/start-server.sh" ]] || return 1
  [[ -f "$rel/Caddyfile" ]] || return 1
  [[ -d "$rel/ui" ]] || return 1
  [[ -f "$rel/bundle/package.json" ]] || return 1
  return 0
}

read_current_target() {
  if [[ -L "$CURRENT" ]]; then
    readlink -f "$CURRENT" || true
  else
    true
  fi
}

switch_current_to() {
  local target="$1"
  local tmp_link="$BASE/current.new"
  ln -sfn "$target" "$tmp_link"
  mv -Tf "$tmp_link" "$CURRENT"
}

read_last_good_target() {
  if [[ ! -f "$LAST_GOOD_FILE" ]]; then
    return 1
  fi

  local v
  v="$(cat "$LAST_GOOD_FILE" | tr -cd '0-9A-Za-z._-' || true)"
  [[ -n "$v" ]] || return 1

  local rel="$RELEASES/$v"
  is_valid_release "$rel" || return 1
  printf '%s\n' "$rel"
}

rollback_now() {
  local reason="$1"

  log "Rollback watchdog: $reason"
  write_status "running" "Ripristino versione precedente..." "rollback"

  local rollback_target=""
  rollback_target="$(read_last_good_target || true)"

  rm -f "$PENDING_UPDATE_FILE" || true
  rm -f "$BOOT_OK_FILE" || true

  if [[ -n "$rollback_target" ]]; then
    switch_current_to "$rollback_target"
    log "Current ripuntato a last_good: $rollback_target"
  else
    log "Nessun last_good valido disponibile per rollback"
    write_status "error" "Errore aggiornamento: nessuna versione stabile disponibile per il ripristino." "error"
    exit 0
  fi

  systemctl reset-failed vs-backend.service || true
  systemctl reset-failed vs-ui.service || true
  systemctl restart vs-backend.service || true
  systemctl restart vs-ui.service || true
  systemctl restart vs-loop.service || true

  write_status "error" "Aggiornamento annullato: ripristinata la versione precedente." "error"
  exit 0
}

if [[ ! -f "$PENDING_UPDATE_FILE" ]]; then
  log "Nessun pending update, esco"
  exit 0
fi

pending_version="$(cat "$PENDING_UPDATE_FILE" | tr -cd '0-9A-Za-z._-' || true)"
if [[ -z "$pending_version" ]]; then
  log "pending_update vuoto o invalido"
  exit 0
fi

pending_release="$RELEASES/$pending_version"
current_target="$(read_current_target)"

log "Pending update rilevato: $pending_version"
write_status "running" "Verifica stabilità del sistema dopo riavvio..." "post_boot_verifying"

# coerenza minima tra current e pending
if [[ "$current_target" != "$pending_release" ]]; then
  rollback_now "current non punta alla release pending"
fi

if ! is_valid_release "$current_target"; then
  rollback_now "release pending non valida"
fi

sleep "$WAIT_SECONDS"

backend_ok=0
for i in {1..30}; do
  if curl -fsS --max-time 2 http://127.0.0.1:3000/health >/dev/null; then
    backend_ok=1
    break
  fi
  sleep 2
done

if [[ "$backend_ok" -ne 1 ]]; then
  rollback_now "backend non stabile dopo il riavvio"
fi

ui_ok=0
for i in {1..30}; do
  if curl -fsS --max-time 2 http://127.0.0.1/ >/dev/null; then
    ui_ok=1
    break
  fi
  sleep 2
done

if [[ "$ui_ok" -ne 1 ]]; then
  rollback_now "UI non stabile dopo il riavvio"
fi

echo "$pending_version" > "$LAST_GOOD_FILE"
rm -f "$PENDING_UPDATE_FILE" || true
rm -f "$BOOT_OK_FILE" || true

log "Release confermata stabile e committata: $pending_version"
write_status "ok" "Aggiornamento completato con successo." "success"
exit 0
EOF

sudo chmod +x /usr/local/bin/vs-watchdog.sh