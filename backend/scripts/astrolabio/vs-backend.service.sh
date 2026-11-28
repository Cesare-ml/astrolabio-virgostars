sudo tee /etc/systemd/system/vs-backend.service > /dev/null <<'EOF'
[Unit]
Description=VirgoStars Backend API
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=vs
WorkingDirectory=/opt/vs-astrolabio/current
Environment=RPI_MODE=true
Environment=IS_BUNDLE_PROD=true
ExecStart=/opt/vs-astrolabio/current/start-server.sh
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF


sudo systemctl daemon-reload
sudo systemctl restart vs-backend.service