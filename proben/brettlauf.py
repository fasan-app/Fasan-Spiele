#!/usr/bin/env python3
"""Dame und Mühle: eigener Zug und Antwort des Computers als Bildfolge (Heben, Setzen, Abheben). Erfundene Daten.
Aufruf: FASAN_BROWSER=chromium|firefox FASAN_BASIS=http://127.0.0.1:4184/Fasan-Spiele/ python3 proben/brettlauf.py dame|muehle
Foto: /tmp/bl-<spiel>.png (Kontaktbogen, 40 ms Abstand)"""
import sys, io
from lib import *
from playwright.sync_api import sync_playwright
from PIL import Image
spiel = sys.argv[1] if len(sys.argv) > 1 else 'dame'
with sync_playwright() as p:
    br = starten(p); c = kontext(br); pg = c.new_page(); pg.set_viewport_size({'width': 390, 'height': 780})
    fehler = []; pg.on('pageerror', lambda e: fehler.append(str(e)))
    bereit(pg, f'#/spiel/{spiel}'); pg.get_by_role('button', name='Play', exact=True).click(); pg.wait_for_timeout(1500)
    svg = pg.locator(f'svg.{spiel}'); box = svg.bounding_box()
    def mitte(l): b = l.bounding_box(); return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
    if spiel == 'dame':
        st = pg.locator('g.waehlbar').last; pg.mouse.click(*mitte(st)); pg.wait_for_timeout(200)
    ziel = pg.locator('circle.zielpunkt[opacity="0.9"]').first if spiel == 'muehle' else pg.locator('circle.zielpunkt').first
    pg.mouse.click(*mitte(ziel))
    bilder = []
    for _ in range(48):
        bilder.append(Image.open(io.BytesIO(pg.screenshot(clip=box, type='jpeg', quality=70))).resize((int(box['width'] / 2), int(box['height'] / 2)))); pg.wait_for_timeout(40)
    w, h = bilder[0].size; g = Image.new('RGB', (w * 8, h * 6), 'white')
    for i, im in enumerate(bilder): g.paste(im, ((i % 8) * w, (i // 8) * h))
    g.save(f'/tmp/bl-{spiel}.png'); print('Fehler:', fehler)
    br.close()
