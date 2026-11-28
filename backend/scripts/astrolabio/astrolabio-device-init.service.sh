sudo tee /etc/systemd/system/astrolabio-device-init.service > /dev/null <<'EOF'
[Unit]
Description=Astrolabio Device Init
After=vs-bootguard.service local-fs.target NetworkManager.service
Requires=vs-bootguard.service
Before=astrolabio-hotspot.service vs-backend.service vs-loop-prestart.service vs-loop.service

[Service]
Type=oneshot
ExecStart=/usr/local/lib/astrolabio/device-init.sh
RemainAfterExit=yes

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable astrolabio-device-init.service
sudo systemctl restart astrolabio-device-init.service