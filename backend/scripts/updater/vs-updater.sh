sudo tee /usr/local/bin/vs-updater.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

BASE="/opt/vs-astrolabio"
REQ="$BASE/shared/update-request.json"
STATUS="$BASE/shared/update-status.json"
LOCK="$BASE/shared/update.lock"
STAGING="$BASE/staging"
RELEASES="$BASE/releases"
CURRENT="$BASE/current"
LAST_GOOD="$BASE/shared/last_good_version"
PENDING_UPDATE="$BASE/shared/pending_update"
BOOT_OK_FILE="$BASE/shared/boot-ok-version"

write_status() {
  local state="$1"
  local msg="$2"
  local phase="${3:-}"

  jq -n \
    --arg state "$state" \
    --arg message "$msg" \
    --arg ts "$(date -Is)" \
    --arg phase "$phase" \
    '{state:$state,message:$message,ts:$ts,phase:$phase}' > "$STATUS"
}

fail() {
  write_status "error" "$1" "error"
  exit 1
}

cleanup_lock() {
  if [[ -n "${LOCK_FD_OPENED:-}" ]]; then
    flock -u 9 || true
    exec 9>&- || true
  fi
}
trap cleanup_lock EXIT

# lock robusto
exec 9>"$LOCK"
LOCK_FD_OPENED=1
if ! flock -n 9; then
  write_status "error" "Aggiornamento già in corso" "error"
  exit 1
fi

semver_ge() {
  [[ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n1)" == "$2" ]]
}

switch_current_to() {
  local target="$1"
  local tmp_link="$BASE/current.new"
  ln -sfn "$target" "$tmp_link"
  mv -Tf "$tmp_link" "$CURRENT"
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

read_last_good_target() {
  if [[ ! -f "$LAST_GOOD" ]]; then
    return 1
  fi

  local v
  v="$(tr -cd '0-9A-Za-z._-' < "$LAST_GOOD" || true)"
  [[ -n "$v" ]] || return 1

  local rel="$RELEASES/$v"
  if ! is_valid_release "$rel"; then
    return 1
  fi

  printf '%s\n' "$rel"
}

cleanup_request_and_payload() {
  local tar_path="$1"

  rm -f "$REQ" || true

  if [[ -n "${tar_path:-}" && "$tar_path" == /opt/vs-astrolabio/uploads/* ]]; then
    rm -f "$tar_path" || true

    local payload_dir
    payload_dir="$(dirname "$tar_path")"

    if [[ "$payload_dir" == /opt/vs-astrolabio/uploads/*_extracted ]]; then
      rm -rf "$payload_dir" || true
    fi
  fi
}

prune_old_releases() {
  local keep_current=""
  local keep_last_good=""

  if [[ -L "$CURRENT" ]]; then
    keep_current="$(readlink -f "$CURRENT" || true)"
  fi

  if [[ -f "$LAST_GOOD" ]]; then
    local lg
    lg="$(cat "$LAST_GOOD" || true)"
    if [[ -n "$lg" && -d "$RELEASES/$lg" ]]; then
      keep_last_good="$RELEASES/$lg"
    fi
  fi

  for dir in "$RELEASES"/*; do
    [[ -d "$dir" ]] || continue

    if [[ -n "$keep_current" && "$dir" == "$keep_current" ]]; then
      continue
    fi

    if [[ -n "$keep_last_good" && "$dir" == "$keep_last_good" ]]; then
      continue
    fi

    rm -rf "$dir" || true
  done
}

rollback_now() {
  local reason="$1"

  write_status "running" "Rollback: $reason" "rollback"
  rm -f "$PENDING_UPDATE" || true
  rm -f "$BOOT_OK_FILE" || true

  local rollback_target=""
  rollback_target="$(read_last_good_target || true)"

  if [[ -z "$rollback_target" && -n "${PREV:-}" && -d "$PREV" ]] && is_valid_release "$PREV"; then
    rollback_target="$PREV"
  fi

  if [[ -n "$rollback_target" ]]; then
    switch_current_to "$rollback_target"
  fi

  systemctl reset-failed vs-backend.service || true
  systemctl reset-failed vs-ui.service || true
  systemctl restart vs-backend.service || true
  systemctl restart vs-ui.service || true
  systemctl restart vs-loop.service || true

  fail "Rollback eseguito: $reason"
}

write_status "running" "Preparazione aggiornamento..." "starting"

[[ -f "$REQ" ]] || fail "update-request.json non trovato"

version="$(jq -r '.version' "$REQ")"
tar_path="$(jq -r '.tar_path' "$REQ")"
sha256_expected="$(jq -r '.sha256' "$REQ")"
min_supported_version="$(jq -r '.min_supported_version // empty' "$REQ")"

[[ -n "$version" && "$version" != "null" ]] || fail "version mancante"
[[ -f "$tar_path" ]] || fail "tar non trovato: $tar_path"
[[ -n "$sha256_expected" && "$sha256_expected" != "null" ]] || fail "sha256 mancante"

current_version="$(jq -r '.version // empty' "$CURRENT/bundle/package.json" 2>/dev/null || true)"
[[ -n "$current_version" ]] || fail "Impossibile determinare la versione corrente"

if [[ -n "$current_version" ]] && semver_ge "$current_version" "$version"; then
  fail "Versione non valida: $version <= $current_version"
fi

if [[ -n "$min_supported_version" && "$min_supported_version" != "null" ]]; then
  if ! semver_ge "$current_version" "$min_supported_version"; then
    fail "Questo aggiornamento richiede almeno la versione $min_supported_version (attuale: $current_version)"
  fi
fi

TARGET="$RELEASES/$version"
STAGE="$STAGING/$version"

write_status "running" "Verifica SHA256..." "starting"
sha256_got="$(sha256sum "$tar_path" | awk '{print $1}')"
[[ "$sha256_got" == "$sha256_expected" ]] || fail "SHA256 mismatch"

mkdir -p "$STAGING" "$RELEASES" "$BASE/logs"
rm -rf "$STAGE"
mkdir -p "$STAGE"

write_status "running" "Estrazione in staging..." "installing"
tar -xzf "$tar_path" -C "$STAGE"

STAGE_ROOT="$STAGE"
entries=("$STAGE"/*)
if [[ ${#entries[@]} -eq 1 && -d "${entries[0]}" && -f "${entries[0]}/start.sh" ]]; then
  STAGE_ROOT="${entries[0]}"
fi

write_status "running" "Validazione release..." "installing"
[[ -x "$STAGE_ROOT/start.sh" ]] || fail "start.sh mancante/non eseguibile"
[[ -x "$STAGE_ROOT/start-server.sh" ]] || fail "start-server.sh mancante/non eseguibile"
[[ -f "$STAGE_ROOT/Caddyfile" ]] || fail "Caddyfile mancante"
[[ -d "$STAGE_ROOT/ui" ]] || fail "ui/ mancante"
[[ -f "$STAGE_ROOT/bundle/package.json" ]] || fail "bundle/package.json mancante"

if command -v caddy >/dev/null 2>&1; then
  caddy validate --config "$STAGE_ROOT/Caddyfile" >/dev/null 2>&1 \
    || fail "Caddyfile non valido"
fi

PREV=""
if [[ -L "$CURRENT" ]]; then
  PREV="$(readlink -f "$CURRENT" || true)"
fi

write_status "running" "Stop servizi..." "installing"
systemctl stop vs-loop.service || true
systemctl stop vs-backend.service || true
systemctl stop vs-ui.service || true

write_status "running" "Installazione release..." "installing"
if [[ -d "$TARGET" ]]; then
  if [[ "$(readlink -f "$CURRENT" || true)" == "$TARGET" ]]; then
    fail "La versione $version è già installata"
  fi

  echo "Release residua trovata per $version, la rimuovo prima di reinstallare..."
  rm -rf "$TARGET"
fi

mv "$STAGE_ROOT" "$TARGET"

write_status "running" "Fix permessi..." "installing"
chown -R vs:vs "$TARGET"

write_status "running" "Switch atomico..." "installing"
switch_current_to "$TARGET"

echo "$version" > "$PENDING_UPDATE"
rm -f "$BOOT_OK_FILE" || true

write_status "running" "Start servizi..." "installing"
systemctl reset-failed vs-backend.service || true
systemctl reset-failed vs-ui.service || true

if ! systemctl start vs-backend.service; then
  rollback_now "vs-backend.service non si avvia"
fi

if ! systemctl start vs-ui.service; then
  rollback_now "vs-ui.service non si avvia"
fi

systemctl start vs-loop.service || true

write_status "running" "Healthcheck backend..." "installing"
ok=0
for i in {1..120}; do
  if curl -fsS --max-time 2 http://127.0.0.1:3000/health >/dev/null; then
    ok=1
    break
  fi
  sleep 1
done

if [[ "$ok" -ne 1 ]]; then
  journalctl -u vs-backend.service -n 60 --no-pager || true
  rollback_now "healthcheck backend fallito"
fi

write_status "running" "Healthcheck UI..." "installing"
ui_ok=0
for i in {1..20}; do
  if curl -fsS --max-time 2 http://127.0.0.1/ >/dev/null; then
    ui_ok=1
    break
  fi
  sleep 1
done

if [[ "$ui_ok" -ne 1 ]]; then
  journalctl -u vs-ui.service -n 60 --no-pager || true
  rollback_now "healthcheck UI fallito"
fi

cleanup_request_and_payload "$tar_path"
prune_old_releases

write_status "running" "Riavvio del dispositivo in corso..." "rebooting"
sleep 2
systemctl reboot
EOF

sudo chmod +x /usr/local/bin/vs-updater.sh