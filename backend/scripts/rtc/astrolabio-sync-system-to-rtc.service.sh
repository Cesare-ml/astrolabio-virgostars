sudo tee /etc/systemd/system/astrolabio-sync-system-to-rtc.service > /dev/null <<'EOF'
[Unit]
Description=Save NTP-synchronized system time to RTC
After=time-sync.target network-online.target systemd-timesyncd.service
Wants=time-sync.target network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/bin/astrolabio-sync-system-to-rtc

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl enable systemd-timesyncd
sudo systemctl start systemd-timesyncd