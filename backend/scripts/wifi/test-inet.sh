sudo tee /usr/local/lib/astrolabio/net/test-inet.sh > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

CONFIG_FILE="/etc/astrolabio/network.conf"
source "$CONFIG_FILE"

PING_OK=0
HTTP_OK=0

if ping -c 1 -W "${INET_TIMEOUT}" "${PING_TARGET}" >/dev/null 2>&1; then
  PING_OK=1
fi

if command -v curl >/dev/null 2>&1; then
  if curl -I --max-time "${INET_TIMEOUT}" -s "${HTTP_TEST_URL}" >/dev/null 2>&1; then
    HTTP_OK=1
  fi
fi

if [ "$PING_OK" -eq 1 ] || [ "$HTTP_OK" -eq 1 ]; then
  exit 0
fi

exit 1
EOF

sudo chmod +x /usr/local/lib/astrolabio/net/test-inet.sh