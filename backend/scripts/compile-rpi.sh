#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BUILDER="$SCRIPT_DIR/crea-bundle-rpi.sh"
EINK_CFG="${HOME}/.vs-astrolabio/e-ink.config.json"

normalize_for_builder() {
  local raw
  raw="$(printf '%s' "${1:-}" | tr '[:upper:]' '[:lower:]' | tr -d '[:space:]' | tr ',' '.' | tr '_' '.')"

  case "$raw" in
    6|6p) echo "6p" ;;
    7.8|7.8p) echo "7_8p" ;;
    13.3|13.3p|13p3) echo "13p3" ;;
    *) echo "$1" ;;
  esac
}

resolve_current() {
  command -v jq >/dev/null 2>&1 || {
    echo "❌ jq non installato" >&2
    exit 1
  }

  [[ -f "$EINK_CFG" ]] || {
    echo "❌ Config e-ink non trovata: $EINK_CFG" >&2
    exit 1
  }

  local current
  current="$(jq -r '.display // empty' "$EINK_CFG" 2>/dev/null || true)"
  [[ -n "$current" ]] || {
    echo "❌ Campo display mancante in $EINK_CFG" >&2
    exit 1
  }

  normalize_for_builder "$current"
}

[[ -x "$BUILDER" ]] || chmod +x "$BUILDER"

if [[ $# -eq 0 ]]; then
  exec "$BUILDER"
fi

mapped=()
for arg in "$@"; do
  if [[ "$arg" == "current" ]]; then
    mapped+=("$(resolve_current)")
  else
    mapped+=("$(normalize_for_builder "$arg")")
  fi
done

# Il builder storico usa ancora 7_8p come identificatore interno/artifact.
# Questo wrapper è il boundary di compatibilità; feed e runtime normalizzano a 7.8p.
exec "$BUILDER" "${mapped[@]}"
