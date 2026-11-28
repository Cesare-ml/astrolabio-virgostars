sudo tee /etc/systemd/system/vs-loop-prestart.service > /dev/null <<'EOF'
[Unit]
Description=VirgoStars Loop Prestart
After=astrolabio-device-init.service
Requires=astrolabio-device-init.service
Before=vs-loop.service

[Service]
Type=oneshot
ExecStart=/usr/local/bin/vs-loop-prestart.sh
RemainAfterExit=yes

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable vs-loop-prestart.service