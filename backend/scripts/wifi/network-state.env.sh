sudo tee /var/lib/astrolabio/network-state.env > /dev/null <<'EOF'
DEVICE_MAC=""
DEVICE_ID=""
MODE="ap"
LAST_SSID=""
LAST_RESULT="init"
LAST_IP=""
LAST_INET_OK="0"
FAILED_ATTEMPTS="0"
TARGET_SSID=""
EOF