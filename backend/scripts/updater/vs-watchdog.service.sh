sudo tee /etc/systemd/system/vs-watchdog.service > /dev/null <<'EOF'
[Unit]
Description=VirgoStars Post-Boot Health Watchdog
After=vs-backend.service vs-ui.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/bin/vs-watchdog.sh
RemainAfterExit=yes

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable vs-watchdog.service