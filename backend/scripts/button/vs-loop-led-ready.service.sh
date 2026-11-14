
sudo tee /etc/systemd/system/vs-loop-led-ready.service > /dev/null <<'EOF'
[Unit]
Description=VirgoStars Loop LED Ready Marker
After=vs-loop.service
Requires=vs-loop.service

[Service]
Type=oneshot
ExecStart=/usr/local/bin/vs-loop-led-ready.sh
RemainAfterExit=yes

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable vs-loop-led-ready.service