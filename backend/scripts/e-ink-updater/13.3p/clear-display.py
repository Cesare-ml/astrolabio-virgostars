#!/usr/bin/python
# -*- coding:utf-8 -*-

import os
import sys

# Percorso libreria e-ink
libdir = os.path.join(os.path.dirname(os.path.realpath(__file__)), 'lib')
if os.path.exists(libdir):
    sys.path.append(libdir)

import epd13in3E


try:
    print("🧹 Clear completo display (bianco)...")

    epd = epd13in3E.EPD()
    epd.Init()

    # 0x11 = bianco su tutto il pannello
    epd.Clear(0x11)

    # Spegne il controller (niente tensione attiva)
    epd.sleep()

    print("😴 Display pulito e in sleep")

except Exception as e:
    print("❌ Errore:", e)
    sys.exit(1)