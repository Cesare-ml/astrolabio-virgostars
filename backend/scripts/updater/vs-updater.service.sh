sudo tee /etc/systemd/system/vs-updater.service > /dev/null << 'EOF'
[Unit]
Description=VirgoStars Updater (atomic switch)
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
User=root
ExecStart=/usr/local/bin/vs-updater.sh
TimeoutStartSec=1800

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
#service avviato solo on demand