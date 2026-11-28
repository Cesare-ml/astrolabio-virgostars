sudo tee /etc/astrolabio/network.conf > /dev/null <<'EOF'
INTERFACE="wlan0"

AP_CONNAME="AstrolabioHotspot"
CLIENT_CONNAME="AstrolabioClient"

AP_SSID_PREFIX="Astrolabio-VirgoStars"

PASS_SALT="ASTROLABIO-VIRGOSTARS"
PASS_LEN="10"

CONNECT_TIMEOUT="40"
INET_TIMEOUT="10"

PING_TARGET="1.1.1.1"
HTTP_TEST_URL="http://connectivitycheck.gstatic.com/generate_204"
EOF