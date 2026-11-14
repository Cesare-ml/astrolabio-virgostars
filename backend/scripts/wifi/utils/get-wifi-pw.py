#!/usr/bin/env python3
import argparse
import hashlib
import re
import sys
from pathlib import Path

import qrcode

SSID_PREFIX = "Astrolabio-VirgoStars-"
PASS_SALT = "ASTROLABIO-VIRGOSTARS"
PASS_LEN = 10


def validate_suffix(suffix: str) -> str:
    suffix = suffix.strip().upper()

    if not re.fullmatch(r"[0-9A-F]{4}", suffix):
        raise ValueError(
            f"Suffisso non valido: '{suffix}' (attesi 4 caratteri esadecimali)"
        )

    return suffix


def ask_suffix_interactive() -> str:
    while True:
        user_input = input("Inserisci suffix SSID (es. 7B3C): ").strip().upper()
        try:
            return validate_suffix(user_input)
        except ValueError as e:
            print(f"❌ {e}")


def build_ssid(suffix: str) -> str:
    return f"{SSID_PREFIX}{suffix}"


def password_from_suffix(suffix: str) -> str:
    # ⚠️ LOGICA IDENTICA ALL'ORIGINALE
    raw = f"{PASS_SALT}-{suffix}"
    digest = hashlib.sha1(raw.encode("utf-8")).hexdigest().upper()
    return digest[:PASS_LEN]


def wifi_escape(value: str) -> str:
    value = value.replace("\\", "\\\\")
    value = value.replace(";", r"\;")
    value = value.replace(",", r"\,")
    value = value.replace(":", r"\:")
    value = value.replace('"', r"\"")
    return value


def build_wifi_payload(ssid: str, password: str, security: str = "WPA", hidden: bool = False) -> str:
    ssid_escaped = wifi_escape(ssid)
    password_escaped = wifi_escape(password)

    payload = f"WIFI:T:{security};S:{ssid_escaped};P:{password_escaped};"
    if hidden:
        payload += "H:true;"
    payload += ";"
    return payload


def get_output_path(ssid: str) -> Path:
    script_dir = Path(__file__).parent
    qr_dir = script_dir / "qrcodes"
    qr_dir.mkdir(exist_ok=True)

    safe_name = re.sub(r"[^A-Za-z0-9._-]+", "_", ssid.strip())
    filename = f"{safe_name}-connect.png"

    return qr_dir / filename


def generate_qr_png(payload: str, output_path: Path) -> None:
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(payload)
    qr.make(fit=True)

    img = qr.make_image(fill_color="black", back_color="white")
    img.save(output_path)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Genera QR Wi-Fi per Astrolabio usando il suffix."
    )
    parser.add_argument(
        "suffix",
        nargs="?",
        help="Suffix SSID (es. 7B3C). Se omesso, viene richiesto da terminale.",
    )
    parser.add_argument(
        "--security",
        default="WPA",
        choices=["WPA", "WEP", "nopass"],
    )
    parser.add_argument("--hidden", action="store_true")
    parser.add_argument("--password", help="Password manuale (override)")
    parser.add_argument("--print-payload", action="store_true")

    args = parser.parse_args()

    try:
        if args.suffix:
            suffix = validate_suffix(args.suffix)
        else:
            suffix = ask_suffix_interactive()

        ssid = build_ssid(suffix)

        if args.password:
            password = args.password
        else:
            password = password_from_suffix(suffix)

        if args.security == "nopass":
            password = ""

        payload = build_wifi_payload(
            ssid=ssid,
            password=password,
            security=args.security,
            hidden=args.hidden,
        )

        output_path = get_output_path(ssid)
        generate_qr_png(payload, output_path)

        print(f"\n✅ QR generato!")
        print(f"SUFFIX    : {suffix}")
        print(f"SSID      : {ssid}")
        print(f"PASSWORD  : {password if password else '(nessuna)'}")
        print(f"FILE      : {output_path}")

        if args.print_payload:
            print(f"PAYLOAD   : {payload}")

        return 0

    except Exception as e:
        print(f"Errore: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())