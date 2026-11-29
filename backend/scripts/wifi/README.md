# Astrolabio — Wi-Fi system

This document describes the Raspberry Pi Wi-Fi system, its files, operation, fallback strategy and test commands.

## System objective

The device uses **one Wi-Fi interface (`wlan0`)** and supports two mutually exclusive modes:

- **AP (Access Point):** default and recovery mode.
- **STA (Client):** Raspberry Pi connects to an external Wi-Fi network for Internet access.

The fundamental principle is that the device may remain in client mode when everything works, but must **return to the local hotspot** when something fails. It must not become unreachable through Wi-Fi.

## Architectural principles

1. **Only `wlan0`:** no `wlan1` dongle, dual radios, conflicts or ambiguous routing.
2. **Pure NetworkManager:** hotspot managed by `nmcli`/NetworkManager, no manually configured `hostapd` or `dnsmasq`. AP DHCP is provided by NetworkManager (`ipv4.method=shared`).
3. **Minimal AP configuration:** the working configuration is deliberately simple:
   - `mode=ap`
   - `wifi-sec.key-mgmt=wpa-psk`
   - `wifi-sec.psk=<password>`
   - `ipv4.method=shared`
   - Do not manually force channel, subnet, band or txpower; this previously caused issues.
4. **Single system wrapper:** the backend and future scripts should not call `nmcli` in scattered locations. The sole entry point is `/usr/local/bin/astrolabio-net`.
5. **Clone-safe:** when an SD card is cloned to another Raspberry Pi, detect the MAC change and safely regenerate identity and state.

## General flow

### AP mode

The device creates a Wi-Fi hotspot with a unique SSID derived from the `wlan0` MAC, deterministic WPA2 password derived from the MAC suffix, automatic DHCP through NetworkManager and local interface access. This is the first-boot, recovery, fallback and initial-configuration mode.

### STA mode

The device attempts to connect to an external network supplied by the user:

1. Receive `SSID` and `password`.
2. Create a NetworkManager client connection.
3. Attempt connection.
4. Wait for an IP address.
5. Check actual connectivity (`ping` and/or `curl`).
6. If successful, remain in client mode.
7. Otherwise automatically roll back to AP.

### Rollback

If association, IP acquisition or Internet connectivity fails, disable/remove the client connection, return `wlan0` to AP mode and reopen the Astrolabio hotspot. The rollback protects device reachability.

## Wi-Fi network scanning

Because there is only one interface, the hotspot must be temporarily disabled during scanning:

1. Stop AP.
2. Scan with `nmcli`.
3. Save results to a file.
4. Restart AP.

Results are stored in `/var/lib/astrolabio/wifi-scan.json`.

Example:

```json
{
  "status": "done",
  "networks": [
    {"ssid":"Home","signal":88,"security":"WPA2"},
    {"ssid":"Guest","signal":40,"security":""}
  ]
}
```

Start scan:

```bash
sudo astrolabio-net scan
```

Read results:

```bash
astrolabio-net scan-result
```

The Wi-Fi connection to the device drops temporarily during a scan.

## Factory reset

The `factory-reset` command restores the Wi-Fi system to its initial state.

It deletes the client connection, client password, custom hotspot password, scan results and network state. It recreates the AP hotspot, MAC-derived SSID, default MAC-derived password and DEVICE_ID.

```bash
sudo astrolabio-net factory-reset
```

After reset, the state is `MODE="ap"` and the Astrolabio hotspot becomes available again.

## Device identity

### SSID

Format:

```text
Astrolabio-VirgoStars-XXXX
```

`XXXX` represents the final four characters of the `wlan0` MAC address without colons.

Illustrative example: MAC `2c:cf:67:7b:7b:3c`, suffix `7B3C`, SSID `Astrolabio-VirgoStars-7B3C`.

### Wi-Fi password

The historical default hotspot password is **deterministic**, calculated from the SSID suffix:

- input: `PASS_SALT + suffix`;
- hash: `sha1`;
- output: first `PASS_LEN` uppercase characters.

The original design provides different default passwords per device, allows calculation from the Wi-Fi name on a PC, and avoids permanently storing that default in plaintext. A deterministic default is not a substitute for a strong unique password; review this design before public image distribution.

### Custom password

If `/var/lib/astrolabio/ap-password` exists, the user's custom password **overrides** the automatically generated password. Otherwise the deterministic MAC-derived default is used.

### DEVICE_ID

`DEVICE_ID` is different from the password and derives from the **full** `wlan0` MAC. It identifies the device, can associate it with a VirgoStars account and avoids directly exposing the MAC to the user. It cannot be derived from the SSID alone.

## System files

### `/etc/astrolabio/network.conf`

Persistent product configuration: Wi-Fi interface (`wlan0`), logical connection names (`AP_CONNAME`, `CLIENT_CONNAME`), SSID prefix, password salt and length, connection timeouts and Internet-test endpoints. It does not contain runtime state.

### `/var/lib/astrolabio/network-state.env`

Persistent dynamic state:

- `DEVICE_MAC`
- `DEVICE_ID`
- `MODE` (`ap`, `sta`, `connecting`)
- `LAST_SSID`
- `LAST_RESULT`
- `LAST_IP`
- `LAST_INET_OK`
- `FAILED_ATTEMPTS`
- `TARGET_SSID`

Used to remember device state, decide boot behavior, handle rollback and clone safety.

### `/var/lib/astrolabio/ap-password`

Optional custom hotspot password file. When present, AP uses it instead of the MAC-generated password. Removing it restores the deterministic default.

Recommended permissions:

```bash
chmod 600 /var/lib/astrolabio/ap-password
```

### `/usr/local/bin/astrolabio-net`

Main wrapper through which all networking commands pass.

Available commands:

- `astrolabio-net ap`
- `astrolabio-net connect "<ssid>" "<password>"`
- `astrolabio-net rollback [reason]`
- `astrolabio-net forget-client`
- `astrolabio-net factory-reset`
- `astrolabio-net set-pass "<password>"`
- `astrolabio-net scan`
- `astrolabio-net scan-result`
- `astrolabio-net test-inet`
- `astrolabio-net status`
- `astrolabio-net current-ip`
- `astrolabio-net current-mode`
- `astrolabio-net current-ssid`
- `astrolabio-net current-connection`
- `astrolabio-net show-pass`
- `astrolabio-net show-ssid`
- `astrolabio-net show-mac`
- `astrolabio-net show-device-id`
- `astrolabio-net show-credentials`

Future backend integration should call only this wrapper. Do not include credentials in logs or shared diagnostics.

### `/usr/local/lib/astrolabio/net/ap-up.sh`

Creates the access point:

1. Read `network.conf`.
2. Generate SSID and password.
3. Delete/recreate the NetworkManager AP connection.
4. Configure `mode=ap`, `wpa-psk`, `psk=<password>`, `ipv4.method=shared`.
5. Activate the connection.
6. Update `network-state.env`.

This is the stable base of the system.

### `/usr/local/lib/astrolabio/net/sta-up.sh`

Attempts client connection:

1. Receive `SSID` and `password`.
2. Save client password to `/var/lib/astrolabio/client-password`.
3. Remove the previous client connection.
4. Create a new `AstrolabioClient` connection.
5. Attempt connection.
6. Wait for IP.
7. Test Internet access.
8. On success, set `MODE=sta` and update state.
9. On failure, call `rollback-ap.sh`.

### `/usr/local/lib/astrolabio/net/test-inet.sh`

Checks actual connectivity using `ping` to a known target (e.g. `1.1.1.1`) and/or `curl` to an HTTP health endpoint. The network is considered valid if at least one succeeds.

### `/usr/local/lib/astrolabio/net/rollback-ap.sh`

Restores AP after client failure:

1. Disable/remove client connection.
2. Increment `FAILED_ATTEMPTS`.
3. Call `ap-up.sh`.
4. Update state with rollback reason.

### `/usr/local/lib/astrolabio/net/forget-client.sh`

Forgets the saved external network:

1. Disable/delete `AstrolabioClient`.
2. Delete `/var/lib/astrolabio/client-password`.
3. Reset `TARGET_SSID`.
4. Return to AP.

Used when the user wants to return to hotspot mode and forget their home network.

### `/usr/local/lib/astrolabio/net/status.sh`

Produces readable status: mode (`ap`/`sta`), active connection, SSID, interface type, current IP, last result and failed attempts. Intended for backend/debugging use.

### `/usr/local/lib/astrolabio/net/bootstrap.sh`

Boot-time bootstrap: reads saved state, detects cloning onto another Raspberry Pi and decides whether to start AP or attempt client mode.

#### Clone-safe logic

Compare saved `DEVICE_MAC` against actual `wlan0` MAC. If different, delete client connection and saved client password, reset state and force AP. This prevents a cloned SD card from inheriting invalid client configuration.

### `/etc/systemd/system/astrolabio-hotspot.service`

Starts the bootstrap at boot instead of always starting AP directly:

```text
/usr/local/lib/astrolabio/net/bootstrap.sh
```

The system decides whether to open AP, retry a saved client network or reset clone-safe state.

## Boot flow

### Case 1 — AP state

Start `astrolabio-hotspot.service`, launch `bootstrap.sh`, read `MODE=ap`, run `ap-up.sh`; hotspot available.

### Case 2 — valid STA state

Start `bootstrap.sh`, read `MODE=sta`, verify `TARGET_SSID` and `/var/lib/astrolabio/client-password`, run `sta-up.sh`. Remain in client mode if the network works.

### Case 3 — STA state but invalid network

`sta-up.sh` fails, calls `rollback-ap.sh`, and AP is restored.

### Case 4 — SD clone on a new Raspberry Pi

`bootstrap.sh` detects saved `DEVICE_MAC` != real MAC, resets state and client connection, returns to AP with new SSID, password and DEVICE_ID.

## Test commands

Use a development device with local access; network changes can disconnect remote sessions.

### AP test

Start hotspot:

```bash
sudo /usr/local/bin/astrolabio-net ap
```

Show credentials (local only):

```bash
/usr/local/bin/astrolabio-net show-credentials
```

Show status, active connection, current SSID and mode:

```bash
/usr/local/bin/astrolabio-net status
/usr/local/bin/astrolabio-net current-connection
/usr/local/bin/astrolabio-net current-ssid
/usr/local/bin/astrolabio-net current-mode
```

Check NetworkManager:

```bash
nmcli connection show AstrolabioHotspot
ip a show wlan0
```

### Client test

Connect to an external network:

```bash
sudo /usr/local/bin/astrolabio-net connect "NOME_WIFI" "PASSWORD_WIFI"
```

Check status:

```bash
/usr/local/bin/astrolabio-net status
/usr/local/bin/astrolabio-net current-mode
/usr/local/bin/astrolabio-net current-ssid
```

Check connectivity:

```bash
/usr/local/bin/astrolabio-net test-inet
```

Check IP and routing:

```bash
ip a
ip route
```

### Rollback test

Force manual rollback:

```bash
sudo /usr/local/bin/astrolabio-net rollback
```

Verify AP has returned:

```bash
/usr/local/bin/astrolabio-net current-mode
/usr/local/bin/astrolabio-net current-ssid
```

### Forget-client test

Forget external network and return to AP:

```bash
sudo /usr/local/bin/astrolabio-net forget-client
```

Verify:

```bash
cat /var/lib/astrolabio/network-state.env
ls -l /var/lib/astrolabio/client-password
```

The password file must no longer exist.

### Clone-safe test

On a test device, simulate a cloned SD by entering a fake MAC in saved state:

```bash
sudo nano /var/lib/astrolabio/network-state.env
```

Example:

```bash
DEVICE_MAC="FFFFFFFFFFFF"
```

Then run:

```bash
sudo /usr/local/lib/astrolabio/net/bootstrap.sh
```

Verify:

```bash
cat /var/lib/astrolabio/network-state.env
```

Expected: `DEVICE_MAC` updated to actual MAC, `MODE="ap"`, `LAST_RESULT="clone_safe_reset"`.

### Systemd test

Reload and enable/restart service:

```bash
sudo systemctl daemon-reload
sudo systemctl enable astrolabio-hotspot.service
sudo systemctl restart astrolabio-hotspot.service
```

Check status:

```bash
systemctl status astrolabio-hotspot.service
journalctl -u astrolabio-hotspot.service -b --no-pager
```

## Useful debugging commands

NetworkManager connections:

```bash
nmcli connection show
nmcli connection show --active
```

Device status:

```bash
nmcli device status
```

MAC address of `wlan0`:

```bash
cat /sys/class/net/wlan0/address
```

Wi-Fi information:

```bash
iw dev wlan0 info
```

IP and routing:

```bash
ip a
ip route
```

NetworkManager service:

```bash
systemctl status NetworkManager
```

## What NOT to do

Avoid manual `dnsmasq` and `hostapd`, custom AP iptables, unnecessarily forced subnets, non-minimal `.nmconnection` changes and Wi-Fi logic scattered across Angular/Node. The configuration that worked was the simplest one closest to native Raspberry Pi OS behavior.

## Future roadmap

### Historically implemented

- stable AP;
- deterministic password;
- device ID;
- client mode;
- rollback;
- forget-client;
- clone-safe behavior;
- intelligent bootstrap.

### Future work in the original roadmap (verify current implementation)

- backend/API endpoints for `astrolabio-net`;
- Angular UI for external network configuration;
- show `DEVICE_ID` in UI;
- client-mode mDNS (`astrolabio.local`);
- possible automatic Internet updates;
- optional device registration on VirgoStars via `DEVICE_ID`;
- hotspot password management in UI;
- Wi-Fi scan display in UI;
- factory reset from UI.

## Summary

Astrolabio Wi-Fi is designed to be simple in AP configuration, robust in fallback, updateable through scripts, clone-safe for multiple devices and easily controlled from the backend through one wrapper.

Local hotspot is the safe state; client mode is optional and reversible. Prevent Wi-Fi lockout. This README is the principal reference for understanding and extending the system.
