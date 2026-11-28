sudo tee /etc/systemd/system/astrolabio-hotspot.service > /dev/null <<'EOF'
[Unit]
Description=Astrolabio Network Bootstrap
After=NetworkManager.service astrolabio-device-init.service
Wants=NetworkManager.service
Requires=astrolabio-device-init.service

[Service]
Type=oneshot
ExecStart=/usr/local/lib/astrolabio/net/bootstrap.sh
RemainAfterExit=yes

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable astrolabio-hotspot.service