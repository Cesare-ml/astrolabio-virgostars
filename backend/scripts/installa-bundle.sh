#!/bin/bash
set -euo pipefail

PKG_PATH_INPUT="${1:-}"

BASE="/opt/vs-astrolabio"
WORK="$BASE/manual-update"
SHARED="$BASE/shared"
REQ="$SHARED/update-request.json"
STATUS="$SHARED/update-status.json"
UPDATER_SERVICE="vs-updater.service"

REAL_USER="${SUDO_USER:-$(logname 2>/dev/null || true)}"
REAL_USER="${REAL_USER:-vs}"
EINK_CFG="/home/$REAL_USER/.vs-astrolabio/e-ink.config.json"

POLL_INTERVAL=2
WAIT_TIMEOUT=900

fail() {
  echo "❌ $1" >&2
  echo >&2
  echo "Cartella temporanea lasciata intatta per debug: $WORK" >&2
  exit 1
}

info() { echo "➡️  $1"; }
ok() { echo "✅ $1"; }
warn() { echo "⚠️  $1"; }

run_systemctl() {
  if [[ "$(id -u)" -eq 0 ]]; then
    systemctl "$@"
  else
    sudo systemctl "$@"
  fi
}

cleanup_on_success() {
  echo
  info "Pulizia cartella manual-update..."
  [[ -n "$WORK" && "$WORK" == "$BASE/manual-update" ]] || fail "WORK non sicura: $WORK"
  mkdir -p "$WORK"
  find "$WORK" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
  ok "Pulizia completata"
}

is_valid_semver() {
  [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
}

semver_ge() {
  [[ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n1)" == "$2" ]]
}

normalize_display_model() {
  local raw
  raw="$(printf '%s' "${1:-}" | tr '[:upper:]' '[:lower:]' | tr -d '[:space:]' | tr ',' '.' | tr '_' '.')"

  case "$raw" in
    6|6p) echo "6p" ;;
    7.8|7.8p) echo "7.8p" ;;
    13.3|13.3p|13p3) echo "13.3p" ;;
    *) echo "$raw" ;;
  esac
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || fail "$1 non disponibile"
}

[[ -n "$PKG_PATH_INPUT" ]] || fail "Uso: $0 /percorso/pacchetto.tar.gz"
PKG_PATH="$(realpath "$PKG_PATH_INPUT" 2>/dev/null || true)"
[[ -n "$PKG_PATH" ]] || fail "Percorso pacchetto non valido: $PKG_PATH_INPUT"
[[ -f "$PKG_PATH" ]] || fail "Pacchetto non trovato: $PKG_PATH"

require_cmd jq
require_cmd sha256sum
require_cmd tar
require_cmd realpath
require_cmd systemctl
require_cmd python3
require_cmd sort
require_cmd awk
require_cmd curl

mkdir -p "$WORK" "$SHARED"

info "Pulizia area di lavoro precedente..."
[[ -n "$WORK" && "$WORK" == "$BASE/manual-update" ]] || fail "WORK non sicura: $WORK"
find "$WORK" -mindepth 1 -maxdepth 1 -exec rm -rf {} +

info "Verifica archivio esterno..."
tar -tzf "$PKG_PATH" >/dev/null || fail "Archivio esterno non leggibile o corrotto"

info "Estrazione pacchetto esterno..."
tar -xzf "$PKG_PATH" -C "$WORK"

[[ -f "$WORK/update-manifest.json" ]] || fail "update-manifest.json non trovato nel pacchetto"
[[ -f "$WORK/payload.tar.gz" ]] || fail "payload.tar.gz non trovato nel pacchetto"

MANIFEST="$WORK/update-manifest.json"
jq empty "$MANIFEST" >/dev/null 2>&1 || fail "update-manifest.json non valido"

VERSION="$(jq -r '.version // empty' "$MANIFEST")"
MODEL_RAW="$(jq -r '.model // empty' "$MANIFEST")"
MODEL="$(normalize_display_model "$MODEL_RAW")"
SHA256="$(jq -r '.sha256 // empty' "$MANIFEST" | tr '[:upper:]' '[:lower:]')"
PAYLOAD_FILE="$(jq -r '.payloadFile // empty' "$MANIFEST")"
MIN_VERSION="$(jq -r '.minSupportedVersion // empty' "$MANIFEST")"
DECLARED_SIZE="$(jq -r '.sizeBytes // empty' "$MANIFEST")"

[[ -n "$VERSION" ]] || fail "version mancante nel manifest"
[[ -n "$MODEL_RAW" ]] || fail "model mancante nel manifest"
[[ -n "$SHA256" ]] || fail "sha256 mancante nel manifest"
[[ -n "$PAYLOAD_FILE" ]] || fail "payloadFile mancante nel manifest"
[[ "$PAYLOAD_FILE" == "payload.tar.gz" ]] || fail "payloadFile inatteso nel manifest: $PAYLOAD_FILE"
[[ "$SHA256" =~ ^[0-9a-f]{64}$ ]] || fail "sha256 non valido nel manifest"

is_valid_semver "$VERSION" || fail "version non valida nel manifest: $VERSION"
if [[ -n "$MIN_VERSION" ]]; then
  is_valid_semver "$MIN_VERSION" || fail "minSupportedVersion non valida nel manifest: $MIN_VERSION"
fi
if [[ -n "$DECLARED_SIZE" && ! "$DECLARED_SIZE" =~ ^[0-9]+$ ]]; then
  fail "sizeBytes non valido nel manifest: $DECLARED_SIZE"
fi

[[ -f "$WORK/$PAYLOAD_FILE" ]] || fail "Payload indicato dal manifest non trovato: $WORK/$PAYLOAD_FILE"

info "Manifest letto:"
echo "   version: $VERSION"
echo "   model:   $MODEL_RAW -> $MODEL"
echo "   payload: $PAYLOAD_FILE"
echo "   minSupportedVersion: ${MIN_VERSION:-—}"

CURRENT_VERSION=""
if [[ -f "$BASE/current/bundle/package.json" ]]; then
  CURRENT_VERSION="$(jq -r '.version // empty' "$BASE/current/bundle/package.json" 2>/dev/null || true)"
fi

[[ -n "$CURRENT_VERSION" ]] || fail "Impossibile determinare la versione corrente del device"
is_valid_semver "$CURRENT_VERSION" || fail "Versione corrente non valida: $CURRENT_VERSION"

info "Versione attuale device: $CURRENT_VERSION"

if semver_ge "$CURRENT_VERSION" "$VERSION"; then
  fail "Il pacchetto non contiene una versione più recente dell'attuale ($CURRENT_VERSION)"
fi

if [[ -n "$MIN_VERSION" ]]; then
  info "Versione minima richiesta: $MIN_VERSION"
  if ! semver_ge "$CURRENT_VERSION" "$MIN_VERSION"; then
    fail "Questo aggiornamento richiede almeno la versione $MIN_VERSION (attuale: $CURRENT_VERSION)"
  fi
fi

DEVICE_MODEL_RAW=""
DEVICE_MODEL=""
if [[ -f "$EINK_CFG" ]]; then
  DEVICE_MODEL_RAW="$(jq -r '.display // empty' "$EINK_CFG" 2>/dev/null || true)"
  DEVICE_MODEL="$(normalize_display_model "$DEVICE_MODEL_RAW")"
fi

if [[ -n "$DEVICE_MODEL" ]]; then
  info "Modello device rilevato: $DEVICE_MODEL_RAW -> $DEVICE_MODEL"
  [[ "$DEVICE_MODEL" == "$MODEL" ]] || fail "Pacchetto per modello '$MODEL', ma device '$DEVICE_MODEL'"
else
  warn "Modello device non rilevato da $EINK_CFG; continuo solo come percorso legacy/dev"
fi

info "Verifica SHA256 payload..."
echo "$SHA256  $WORK/$PAYLOAD_FILE" | sha256sum -c - >/dev/null || fail "SHA256 del payload non valido"
ok "SHA256 verificato"

if [[ -n "$DECLARED_SIZE" ]]; then
  ACTUAL_SIZE="$(stat -c%s "$WORK/$PAYLOAD_FILE")"
  [[ "$ACTUAL_SIZE" == "$DECLARED_SIZE" ]] || fail "Dimensione payload non corrispondente al manifest"
  ok "Dimensione payload verificata"
fi

PAYLOAD_ABS="$(realpath "$WORK/$PAYLOAD_FILE")"
[[ -n "$PAYLOAD_ABS" ]] || fail "Impossibile risolvere il path assoluto del payload"
[[ "$PAYLOAD_ABS" == "$WORK/"* ]] || fail "Payload fuori dalla directory di lavoro: $PAYLOAD_ABS"

info "Azzeramento stato precedente..."
rm -f "$STATUS" "$REQ" || true

info "Scrittura update-request.json..."
python3 - "$REQ" "$VERSION" "$PAYLOAD_ABS" "$SHA256" "${MIN_VERSION:-}" <<'PY'
import json
import sys

out, version, tar_path, sha256, minv = sys.argv[1:]
data = {
    "version": version,
    "tar_path": tar_path,
    "sha256": sha256,
    "min_supported_version": minv or None,
    "source": "manual-shell"
}

with open(out, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)
    f.write("\n")
PY

[[ -f "$REQ" ]] || fail "update-request.json non creato"
jq empty "$REQ" >/dev/null 2>&1 || fail "update-request.json non valido"
ok "Creato $REQ"

info "Avvio updater via systemd..."
if ! run_systemctl start "$UPDATER_SERVICE"; then
  sleep 1

  if [[ -f "$STATUS" ]]; then
    STATUS_MSG="$(jq -r '.message // ""' "$STATUS" 2>/dev/null || true)"
    STATUS_STATE="$(jq -r '.state // ""' "$STATUS" 2>/dev/null || true)"

    if [[ "$STATUS_STATE" == "running" || "$STATUS_STATE" == "ok" ]]; then
      info "L'aggiornamento è partito; continuo a monitorare lo stato..."
    else
      fail "${STATUS_MSG:-Errore sconosciuto}"
    fi
  else
    fail "Impossibile avviare $UPDATER_SERVICE"
  fi
fi

ok "Updater avviato"
info "Attendo completamento (timeout: ${WAIT_TIMEOUT}s, polling: ${POLL_INTERVAL}s)..."

elapsed=0
last_state=""
last_phase=""
last_message=""

while (( elapsed < WAIT_TIMEOUT )); do
  if [[ -f "$STATUS" ]]; then
    STATE="$(jq -r '.state // empty' "$STATUS" 2>/dev/null || true)"
    PHASE="$(jq -r '.phase // empty' "$STATUS" 2>/dev/null || true)"
    MESSAGE="$(jq -r '.message // empty' "$STATUS" 2>/dev/null || true)"

    if [[ "$STATE|$PHASE|$MESSAGE" != "$last_state|$last_phase|$last_message" ]]; then
      echo "   [$elapsed s] stato=${STATE:-—}  phase=${PHASE:-—}  msg=${MESSAGE:-—}"
      last_state="$STATE"
      last_phase="$PHASE"
      last_message="$MESSAGE"
    fi

    if [[ "$STATE" == "ok" || "$STATE" == "error" ]]; then
      break
    fi
  else
    if [[ "$last_state" != "__missing__" ]]; then
      echo "   [$elapsed s] attendo creazione di update-status.json..."
      last_state="__missing__"
      last_phase=""
      last_message=""
    fi
  fi

  sleep "$POLL_INTERVAL"
  elapsed=$((elapsed + POLL_INTERVAL))
done

echo

if [[ -f "$STATUS" ]]; then
  FINAL_STATE="$(jq -r '.state // empty' "$STATUS" 2>/dev/null || true)"
  FINAL_PHASE="$(jq -r '.phase // empty' "$STATUS" 2>/dev/null || true)"
  FINAL_MESSAGE="$(jq -r '.message // empty' "$STATUS" 2>/dev/null || true)"
else
  FINAL_STATE=""
  FINAL_PHASE=""
  FINAL_MESSAGE=""
fi

if [[ "$FINAL_STATE" == "ok" ]]; then
  ok "Aggiornamento completato"
  echo "   phase: ${FINAL_PHASE:-—}"
  echo "   msg:   ${FINAL_MESSAGE:-—}"
  cleanup_on_success
  exit 0
fi

if [[ "$FINAL_STATE" == "error" ]]; then
  echo "Stato finale: error" >&2
  echo "Phase: ${FINAL_PHASE:-—}" >&2
  echo "Messaggio: ${FINAL_MESSAGE:-—}" >&2
  fail "Aggiornamento fallito"
fi

warn "Timeout raggiunto senza stato finale esplicito"
if [[ -n "$FINAL_STATE" || -n "$FINAL_PHASE" || -n "$FINAL_MESSAGE" ]]; then
  echo "Ultimo stato noto:"
  echo "   state: ${FINAL_STATE:-—}"
  echo "   phase: ${FINAL_PHASE:-—}"
  echo "   msg:   ${FINAL_MESSAGE:-—}"
fi

echo
echo "Verifica manualmente con:"
echo "  sudo systemctl status $UPDATER_SERVICE --no-pager"
echo "  cat $STATUS"
echo "  journalctl -u $UPDATER_SERVICE -n 100 --no-pager"

exit 1
