sudo tee /etc/systemd/system/vs-ui.service > /dev/null <<'EOF'
[Unit]
Description=VirgoStars UI (Caddy)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=root
ExecStart=/usr/bin/caddy run --config /opt/vs-astrolabio/current/Caddyfile --adapter caddyfile
ExecReload=/usr/bin/caddy reload --config /opt/vs-astrolabio/current/Caddyfile --adapter caddyfile
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF


sudo systemctl daemon-reload
sudo systemctl restart vs-ui.service