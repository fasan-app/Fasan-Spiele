#!/usr/bin/env python3
"""Glücksrad: eigene Drehung, dann Wiederholung (abspielen, Zapfen für Zapfen, Zeitlupe). Nur erfundene Daten.
Aufruf: FASAN_BROWSER=chromium|firefox FASAN_BASIS=http://127.0.0.1:4184/Fasan-Spiele/ python3 proben/radwieder.py [breite hoehe]
Fotos: /tmp/rw-*.png"""
import sys, math
from lib import *
from playwright.sync_api import sync_playwright
b, h = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 780)
with sync_playwright() as p:
    br = starten(p); c = kontext(br); pg = c.new_page(); pg.set_viewport_size({'width': b, 'height': h})
    fehler = []; pg.on('pageerror', lambda e: fehler.append(str(e)))
    bereit(pg, '#/spiel/gluecksrad'); pg.get_by_role('button', name='Play', exact=True).click(); pg.wait_for_timeout(900)
    if not pg.locator('button.drehen').is_enabled():
        pg.wait_for_selector('.radpanel.offen', timeout=20000); pg.wait_for_selector('button.drehen:not([disabled])', timeout=90000)
    pg.locator('button.drehen').click(); pg.wait_for_timeout(400)
    pg.screenshot(path='/tmp/rw-0-bereit.png')
    r = pg.locator('.rad').bounding_box(); mx, my = r['x'] + r['width'] / 2, r['y'] + r['height'] * 0.509
    pg.mouse.move(mx + r['width'] * 0.35, my); pg.mouse.down()
    for i in range(1, 11):
        pg.mouse.move(mx + r['width'] * 0.35 * math.cos(i * 0.4), my + r['width'] * 0.35 * math.sin(i * 0.4)); pg.wait_for_timeout(8)
    pg.mouse.up(); pg.wait_for_timeout(900); pg.screenshot(path='/tmp/rw-1-dreht.png')
    pg.wait_for_selector('.radpanel:not(.offen)', state='attached', timeout=40000); pg.wait_for_timeout(400)
    pg.wait_for_selector('button.aufnahme:not([disabled])', timeout=90000)
    pg.locator('button.aufnahme').click(); pg.wait_for_timeout(400); pg.screenshot(path='/tmp/rw-2-wieder.png')
    for _ in range(9): pg.get_by_role('button', name='Next peg').click(); pg.wait_for_timeout(60)
    pg.screenshot(path='/tmp/rw-3-zapfen.png'); print('Stand:', pg.locator('.wsteuer .zahl').inner_text())
    pg.get_by_role('button', name='Slow motion (eight times slower)').click(); pg.locator('.wsteuer .haupt').click(); pg.wait_for_timeout(1500)
    pg.screenshot(path='/tmp/rw-4-zeitlupe.png'); print('Stand:', pg.locator('.wsteuer .zahl').inner_text())
    pg.locator('.wsteuer .haupt').click(); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/rw-4b-halt.png')
    pg.get_by_role('button', name='Close replay').click(); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/rw-5-zu.png')
    print('Fehler:', fehler)
    br.close()
