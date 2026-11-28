sudo tee /etc/systemd/system/vs-loop.service > /dev/null <<'EOF'
[Unit]
Description=VirgoStars E-Ink Loop
After=astrolabio-device-init.service vs-backend.service vs-loop-prestart.service
Requires=astrolabio-device-init.service vs-backend.service vs-loop-prestart.service

[Service]
Type=simple
User=vs
WorkingDirectory=/opt/vs-astrolabio/current
Environment=RPI_MODE=true
Environment=IS_BUNDLE_PROD=true
ExecStart=/opt/vs-astrolabio/current/start.sh
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF


sudo systemctl daemon-reload
sudo systemctl restart vs-loop.service