#!/usr/bin/env python3
"""Sperrsteine: Farbwahl im Spielmenü, 3D-Würfel und Laufen der Figur als Bildfolge (erfundene Daten).
Aufruf: FASAN_BROWSER=chromium|firefox FASAN_BASIS=http://127.0.0.1:4184/Fasan-Spiele/ python3 proben/sperrbild.py [breite hoehe]
Fotos: /tmp/sp-menue.png, /tmp/sp-wurf.png (Kontaktbogen), /tmp/sp-lauf.png (Kontaktbogen), /tmp/sp-ende.png"""
import sys, io
from lib import *
from playwright.sync_api import sync_playwright
from PIL import Image
b, h = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 780)
def bogen(bilder, pfad, spalten=6):
    w, hh = bilder[0].size; z = (len(bilder) + spalten - 1) // spalten
    g = Image.new('RGB', (w * spalten, hh * z), 'white')
    for i, im in enumerate(bilder): g.paste(im, ((i % spalten) * w, (i // spalten) * hh))
    g.save(pfad)
with sync_playwright() as p:
    br = starten(p); c = kontext(br); pg = c.new_page(); pg.set_viewport_size({'width': b, 'height': h})
    fehler = []; pg.on('pageerror', lambda e: fehler.append(str(e)))
    bereit(pg, '#/spiel/sperrsteine'); pg.wait_for_timeout(500)
    pg.screenshot(path='/tmp/sp-menue.png', full_page=True)
    pg.get_by_role('button', name='Play', exact=True).click(); pg.wait_for_timeout(800)
    pg.wait_for_selector('button.wurf:not([disabled])', timeout=60000); pg.wait_for_timeout(1800)
    box = pg.locator('.brettbox').bounding_box(); clip = {'x': box['x'], 'y': box['y'], 'width': box['width'], 'height': box['height']}
    def folge(n, abstand):
        out = []
        for _ in range(n):
            out.append(Image.open(io.BytesIO(pg.screenshot(clip=clip, type='jpeg', quality=70))).resize((int(box['width'] / 2), int(box['height'] / 2)))); pg.wait_for_timeout(abstand)
        return out
    pg.locator('button.wurf').click()
    bogen(folge(18, 70), '/tmp/sp-wurf.png')
    pg.wait_for_timeout(600)
    z = pg.locator('circle.ziel').first
    if z.count():
        bb = z.bounding_box(); pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)
        bogen(folge(24, 50), '/tmp/sp-lauf.png')
    else: print('kein Ziel (aussetzen)')
    pg.wait_for_timeout(5000); pg.screenshot(path='/tmp/sp-ende.png')
    print('Fehler:', fehler)
    br.close()
