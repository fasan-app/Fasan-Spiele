#!/usr/bin/env python3
"""Zufallsrad (gemeinsames Rad): Ansicht, Wisch-Drehung, Ergebnis, Wiederholung; prüft Scrollen und Sprünge.
Aufruf: FASAN_BROWSER=chromium|firefox FASAN_BASIS=http://127.0.0.1:4184/Fasan-Spiele/ python3 proben/zufallsrad.py [breite hoehe]
Fotos: /tmp/zr-*.png"""
import sys, math
from lib import *
from playwright.sync_api import sync_playwright
b, h = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 780)
with sync_playwright() as p:
    br = starten(p); c = kontext(br); pg = c.new_page(); pg.set_viewport_size({'width': b, 'height': h})
    fehler = []; pg.on('pageerror', lambda e: fehler.append(str(e)))
    bereit(pg, '#/spiel/zufallsrad'); pg.get_by_role('button', name='Play', exact=True).click(); pg.wait_for_timeout(800); pg.screenshot(path='/tmp/zr-0.png')
    print('scrollt um', pg.evaluate("document.scrollingElement.scrollHeight - innerHeight"))
    r = pg.locator('.rad').bounding_box(); mx, my = r['x'] + r['width'] / 2, r['y'] + r['height'] * 0.509
    pg.mouse.move(mx + r['width'] * 0.35, my); pg.mouse.down()
    for i in range(1, 11):
        pg.mouse.move(mx + r['width'] * 0.35 * math.cos(i * 0.4), my + r['width'] * 0.35 * math.sin(i * 0.4)); pg.wait_for_timeout(8)
    pg.mouse.up(); pg.wait_for_timeout(700); pg.screenshot(path='/tmp/zr-1-dreht.png')
    pg.wait_for_function("!document.querySelector('.ergebnis').textContent.includes('…') && document.querySelector('.ergebnis').textContent.length > 0", timeout=30000)
    pg.wait_for_timeout(12000); pg.screenshot(path='/tmp/zr-2-ergebnis.png'); print('Ergebnis:', pg.locator('.ergebnis').inner_text())
    pg.get_by_role('button', name='Replay').click(); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/zr-3-wieder.png')
    print('Fehler:', fehler)
    br.close()
