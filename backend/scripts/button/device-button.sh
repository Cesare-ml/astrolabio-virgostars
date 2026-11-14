sudo tee /usr/local/lib/astrolabio/net/device-button.py > /dev/null <<'EOF'
#!/usr/bin/env python3

import json
import logging
import math
import os
import subprocess
import threading
import time

from gpiozero import Button, PWMLED
from signal import pause

GPIO_BUTTON_PIN = 26
GPIO_LED_PIN = 19

SHORT_CLICK_MAX_SECONDS = 1.0
WIFI_HOLD_SECONDS = 5.0

MULTI_CLICK_TARGET = 5
MULTI_CLICK_WINDOW_SECONDS = 6.0
SINGLE_CLICK_CONFIRM_SECONDS = 1.7

ACTION_COOLDOWN_SECONDS = 2.0
FACTORY_RESET_COOLDOWN_SECONDS = 20.0

BOOT_READY_FILE = "/run/astrolabio/vs-loop-first-frame.ready"
BOOT_STATE_DIR = "/run/astrolabio"

SAFE_SHUTDOWN_CMD = ["/usr/local/bin/astrolabio-safe-shutdown"]
WIFI_STATUS_CMD = ["/usr/local/bin/astrolabio-net", "wlan-status"]
WIFI_UP_CMD = ["/usr/local/bin/astrolabio-net", "wlan-up"]
WIFI_DOWN_CMD = ["/usr/local/bin/astrolabio-net", "wlan-down"]
FACTORY_RESET_CMD = ["/usr/local/bin/astrolabio-net", "factory-reset"]

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s"
)

_press_started_at = None
_hold_fired = False
_last_action_at = 0.0
_last_factory_reset_at = 0.0

_busy = False
_booting = True

_click_count = 0
_first_click_at = 0.0
_last_click_at = 0.0
_click_timer = None
_click_lock = threading.Lock()


class LedController:
    def __init__(self, pin: int):
        self.led = PWMLED(pin)
        self._mode = "off"
        self._stop = threading.Event()
        self._lock = threading.Lock()
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def set_mode(self, mode: str):
        with self._lock:
            self._mode = mode

    def cleanup(self):
        self._stop.set()
        self._thread.join(timeout=1.0)
        self.led.off()

    def _run(self):
        breathe_period_s = 3.8
        min_brightness = 0.03
        max_brightness = 0.58
        step_s = 0.03
        phase = 0.0

        while not self._stop.is_set():
            with self._lock:
                mode = self._mode

            if mode == "off":
                self.led.off()
                self._stop.wait(0.03)

            elif mode == "on":
                self.led.value = 1.0
                self._stop.wait(0.03)

            elif mode == "breathe_slow":
                norm = (1.0 - math.cos(phase)) / 2.0
                value = min_brightness + (max_brightness - min_brightness) * norm
                self.led.value = value

                phase += (2.0 * math.pi * step_s) / breathe_period_s
                if phase >= 2.0 * math.pi:
                    phase -= 2.0 * math.pi

                if self._stop.wait(step_s):
                    break

            elif mode == "blink_fast":
                self.led.value = 1.0
                if self._stop.wait(0.10):
                    break
                self.led.off()
                self._stop.wait(0.10)

            elif mode == "pending_shutdown":
                self.led.value = 1.0
                self._stop.wait(0.03)

            else:
                self.led.off()
                self._stop.wait(0.03)


led = LedController(GPIO_LED_PIN)


def ensure_state_dirs():
    os.makedirs("/var/lib/astrolabio", exist_ok=True)
    os.makedirs(BOOT_STATE_DIR, exist_ok=True)


def run_cmd(cmd, label):
    logging.info("Eseguo %s: %s", label, " ".join(cmd))
    result = subprocess.run(
        cmd,
        check=False,
        capture_output=True,
        text=True
    )

    if result.returncode == 0:
        logging.info(
            "%s completato rc=%s stdout=%s",
            label,
            result.returncode,
            result.stdout.strip()
        )
    else:
        logging.error(
            "%s fallito rc=%s stdout=%s stderr=%s",
            label,
            result.returncode,
            result.stdout.strip(),
            result.stderr.strip()
        )

    return result


def clear_click_sequence():
    global _click_count, _first_click_at, _last_click_at, _click_timer

    with _click_lock:
        _click_count = 0
        _first_click_at = 0.0
        _last_click_at = 0.0
        if _click_timer is not None:
            _click_timer.cancel()
            _click_timer = None


def begin_action():
    global _busy, _last_action_at

    now = time.time()

    if _booting:
        logging.info("Input ignorato: boot in corso")
        return False

    if _busy:
        logging.info("Input ignorato: azione già in corso")
        return False

    if now - _last_action_at < ACTION_COOLDOWN_SECONDS:
        logging.info("Input ignorato: cooldown attivo")
        return False

    _busy = True
    _last_action_at = now
    clear_click_sequence()
    return True


def end_action():
    global _busy
    _busy = False
    led.set_mode("off")


def do_shutdown():
    if not begin_action():
        return

    def worker():
        try:
            logging.info("Click breve confermato: avvio shutdown elegante")
            led.set_mode("on")
            run_cmd(SAFE_SHUTDOWN_CMD, "safe-shutdown")
        finally:
            end_action()

    threading.Thread(target=worker, daemon=True).start()


def get_wlan_admin_state():
    result = run_cmd(WIFI_STATUS_CMD, "wlan-status")

    if result.returncode != 0:
        logging.warning("wlan-status fallito, assumo stato Wi-Fi=up")
        return "up"

    try:
        data = json.loads(result.stdout.strip())
        admin_state = str(data.get("admin_state", "")).strip().lower()
        if admin_state in {"up", "down"}:
            return admin_state
    except Exception as exc:
        logging.warning("Impossibile leggere JSON wlan-status: %s", exc)

    logging.warning("admin_state non valido in wlan-status, assumo stato Wi-Fi=up")
    return "up"


def do_wifi_toggle():
    if not begin_action():
        return

    def worker():
        try:
            current_state = get_wlan_admin_state()
            logging.info("Hold 5s rilevato: stato Wi-Fi attuale=%s", current_state)
            led.set_mode("blink_fast")

            if current_state == "up":
                result = run_cmd(WIFI_DOWN_CMD, "wlan-down")
                if result.returncode == 0:
                    logging.info("Wi-Fi disattivato")
            else:
                result = run_cmd(WIFI_UP_CMD, "wlan-up")
                if result.returncode == 0:
                    logging.info("Wi-Fi attivato")

        finally:
            end_action()

    threading.Thread(target=worker, daemon=True).start()


def do_factory_reset():
    global _last_factory_reset_at

    now = time.time()
    if now - _last_factory_reset_at < FACTORY_RESET_COOLDOWN_SECONDS:
        logging.info("Factory reset ignorato: cooldown attivo")
        return

    if not begin_action():
        return

    _last_factory_reset_at = now

    def worker():
        try:
            logging.info("Rilevati %s click: avvio factory reset Wi-Fi", MULTI_CLICK_TARGET)
            led.set_mode("blink_fast")
            run_cmd(FACTORY_RESET_CMD, "factory-reset")
        finally:
            end_action()

    threading.Thread(target=worker, daemon=True).start()


def schedule_click_evaluation():
    global _click_timer

    def evaluator():
        evaluate_click_sequence()

    with _click_lock:
        if _click_timer is not None:
            _click_timer.cancel()

        _click_timer = threading.Timer(SINGLE_CLICK_CONFIRM_SECONDS, evaluator)
        _click_timer.daemon = True
        _click_timer.start()


def evaluate_click_sequence():
    global _click_count, _first_click_at, _last_click_at, _click_timer

    with _click_lock:
        if _booting or _busy:
            return

        click_count = _click_count
        first_click_at = _first_click_at
        last_click_at = _last_click_at
        _click_timer = None

    if click_count <= 0:
        led.set_mode("off")
        return

    now = time.time()

    if first_click_at and (now - first_click_at > MULTI_CLICK_WINDOW_SECONDS):
        logging.info("Finestra multi-click scaduta: %s click", click_count)

    if click_count >= MULTI_CLICK_TARGET:
        clear_click_sequence()
        do_factory_reset()
        return

    if click_count == 1 and (now - last_click_at) >= SINGLE_CLICK_CONFIRM_SECONDS:
        clear_click_sequence()
        do_shutdown()
        return

    logging.info("Sequenza click ignorata: %s click", click_count)
    clear_click_sequence()
    if _booting:
        led.set_mode("breathe_slow")
    else:
        led.set_mode("off")


def register_short_click():
    global _click_count, _first_click_at, _last_click_at

    now = time.time()

    with _click_lock:
        if _click_count == 0:
            _first_click_at = now
            _click_count = 1
        else:
            if now - _first_click_at > MULTI_CLICK_WINDOW_SECONDS:
                _first_click_at = now
                _click_count = 1
            else:
                _click_count += 1

        _last_click_at = now
        logging.info("Click breve rilevato (%s/%s)", _click_count, MULTI_CLICK_TARGET)

    if _click_count == 1 and not _booting and not _busy:
        led.set_mode("pending_shutdown")
    elif _click_count > 1 and not _booting and not _busy:
        led.set_mode("blink_fast")

    schedule_click_evaluation()


def on_pressed():
    global _press_started_at, _hold_fired

    if _booting or _busy:
        return

    _press_started_at = time.time()
    _hold_fired = False


def on_held():
    global _hold_fired

    if _booting or _busy:
        return

    _hold_fired = True
    logging.info("Hold di %.1fs rilevato: avvio toggle Wi-Fi", WIFI_HOLD_SECONDS)
    do_wifi_toggle()


def on_released():
    global _press_started_at

    if _booting or _busy:
        return

    if _press_started_at is None:
        return

    held_for = time.time() - _press_started_at
    _press_started_at = None

    if _hold_fired:
        return

    if held_for <= SHORT_CLICK_MAX_SECONDS:
        register_short_click()


def boot_guard():
    global _booting

    logging.info(
        "Device button avviato su GPIO%s, LED GPIO%s, attendo marker boot %s",
        GPIO_BUTTON_PIN,
        GPIO_LED_PIN,
        BOOT_READY_FILE
    )

    led.set_mode("on")
    time.sleep(0.18)
    led.set_mode("breathe_slow")

    while True:
        if os.path.exists(BOOT_READY_FILE):
            break
        time.sleep(0.20)

    _booting = False
    led.set_mode("off")
    logging.info("Boot display completato: LED spento, pulsante attivo")


def main():
    ensure_state_dirs()

    led.set_mode("on")

    threading.Thread(target=boot_guard, daemon=True).start()

    button = Button(
        GPIO_BUTTON_PIN,
        pull_up=True,
        hold_time=WIFI_HOLD_SECONDS,
        bounce_time=0.05
    )

    button.when_pressed = on_pressed
    button.when_held = on_held
    button.when_released = on_released

    pause()


if __name__ == "__main__":
    main()
EOF

sudo chmod +x /usr/local/lib/astrolabio/net/device-button.py