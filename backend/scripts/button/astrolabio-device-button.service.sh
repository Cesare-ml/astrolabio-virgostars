sudo tee /etc/systemd/system/astrolabio-device-button.service > /dev/null <<'EOF'
[Unit]
Description=Astrolabio Device Button
DefaultDependencies=no
After=sysinit.target
Wants=sysinit.target
Before=multi-user.target shutdown.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 /usr/local/lib/astrolabio/net/device-button.py
Restart=always
RestartSec=1
User=root
Group=root

[Install]
WantedBy=sysinit.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable astrolabio-device-button.service
sudo systemctl restart astrolabio-device-button.service