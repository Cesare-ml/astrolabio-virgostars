sudo tee /usr/local/bin/astrolabio-set-time-auto > /dev/null <<'EOF'
#!/bin/bash
set -euo pipefail

timedatectl set-ntp true
echo "OK"
timedatectl status | sed -n '1,8p'
EOF

sudo chmod 755 /usr/local/bin/astrolabio-set-time-auto