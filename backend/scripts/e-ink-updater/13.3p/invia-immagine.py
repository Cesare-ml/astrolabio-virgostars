#!/usr/bin/python
# -*- coding:utf-8 -*-

import os
import sys
from PIL import Image

# Percorso libreria e-ink
libdir = os.path.join(os.path.dirname(os.path.realpath(__file__)), 'lib')
if os.path.exists(libdir):
    sys.path.append(libdir)
import epd13in3E

DISP_W, DISP_H = 1600, 1200


# Controllo argomenti
if len(sys.argv) < 2:
    print("❌ Errore: devi fornire il path dell'immagine come parametro")
    sys.exit(1)

# Prende il path passato da Node.js
pic_path = sys.argv[1]

# Verifica esistenza file
if not os.path.exists(pic_path):
    print(f"❌ File non trovato: {pic_path}")
    sys.exit(1)

try:
    print(f"🖼️  Aggiorno display con: {pic_path}")
    """
    Mostra l'immagine sul display e-ink reale
    """
    epd = epd13in3E.EPD()
    epd.Init()

    img = Image.open(pic_path).convert('RGB')

    # Riduci se necessario (sicurezza)
    img.thumbnail((DISP_W, DISP_H), Image.LANCZOS)

    img_w, img_h = img.size

    # Crea canvas esatta del display
    canvas = Image.new("RGB", (DISP_W, DISP_H), (255, 255, 255))  # bianco

    # Calcolo posizione centrata
    x = (DISP_W - img_w) // 2
    y = (DISP_H - img_h) // 2

    print(f"📐 Dimensioni img: {img_w} x {img_h}")
    print(f"📍 Offset centratura: {x}, {y}")

    canvas.paste(img, (x, y))

    epd.display(epd.getbuffer(canvas))

    canvas.save("/tmp/debug_output.png")




    print("✅ Display aggiornato correttamente")

except Exception as e:
    print("❌ Errore:", e)
    sys.exit(1)
