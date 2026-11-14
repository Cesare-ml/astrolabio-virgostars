sudo tee /usr/local/bin/vs-bootguard.sh > /dev/null << 'EOF'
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

log() {
  logger -t vs-bootguard "$1" || true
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

restore_last_good() {
  if [[ ! -f "$LAST_GOOD_FILE" ]]; then
    log "last_good_version non presente"
    return 1
  fi

  local v
  v="$(tr -cd '0-9A-Za-z._-' < "$LAST_GOOD_FILE" || true)"
  if [[ -z "$v" ]]; then
    log "last_good_version vuoto"
    return 1
  fi

  local rel="$RELEASES/$v"
  if ! is_valid_release "$rel"; then
    log "release last_good non valida: $rel"
    return 1
  fi

  switch_current_to "$rel"
  log "Ripristinata release last_good: $v"
  return 0
}

current_target="$(read_current_target)"

# --------------------------------------------------
# Caso 1: c'è un update pending
# --------------------------------------------------
if [[ -f "$PENDING_UPDATE_FILE" ]]; then
  pending_version="$(tr -cd '0-9A-Za-z._-' < "$PENDING_UPDATE_FILE" || true)"
  pending_release="$RELEASES/$pending_version"

  log "Trovato pending update: $pending_version"

  # Se current punta alla pending ed è valida, lascia avviare:
  # il watchdog deciderà se commit o rollback
  if [[ -n "$pending_version" ]] \
    && [[ "$current_target" == "$pending_release" ]] \
    && is_valid_release "$current_target"; then
    log "Pending update in verifica: lascio avviare il sistema"
    exit 0
  fi

  # Stato incoerente: rollback
  log "Pending update incoerente. current='$current_target'"
  rm -f "$PENDING_UPDATE_FILE" || true
  rm -f "$BOOT_OK_FILE" || true

  write_status "running" "Ripristino versione precedente..." "rollback"

  if restore_last_good; then
    write_status "error" "Aggiornamento interrotto o non valido: ripristinata la versione precedente." "rollback"
    exit 0
  fi

  log "Nessun last_good valido disponibile dopo pending incoerente"
  write_status "error" "Aggiornamento interrotto e nessuna versione stabile disponibile per il ripristino." "error"
  exit 0
fi

# --------------------------------------------------
# Caso 2: nessun pending, current già valido
# --------------------------------------------------
if [[ -n "$current_target" ]] && is_valid_release "$current_target"; then
  log "Current valido, nessuna azione"
  exit 0
fi

# --------------------------------------------------
# Caso 3: nessun pending, current invalido
# --------------------------------------------------
log "Current assente o invalido, provo ripristino last_good"
rm -f "$BOOT_OK_FILE" || true

write_status "running" "Ripristino versione precedente..." "rollback"

if restore_last_good; then
  write_status "error" "Avvio ripristinato: caricata la versione precedente stabile." "rollback"
  exit 0
fi

log "Nessun last_good valido disponibile"
write_status "error" "Avvio non valido e nessuna versione stabile disponibile per il ripristino." "error"
exit 0
EOF

sudo chmod +x /usr/local/bin/vs-bootguard.sh
sudo systemctl daemon-reload
sudo systemctl restart vs-bootguard.service
systemctl status vs-bootguard.service --no-pager