#!/usr/bin/env python3
"""Tastatur simuliert: Glücksrad, „Lösen“-Blatt öffnen, Eingabe fokussieren, dann das Fenster um die Tastaturhöhe verkleinern.
Prüft: Tafel bleibt an ihrer Stelle, Eingabefeld liegt sichtbar über der Tastatur. Fotos /tmp/ta-*.png
Aufruf: FASAN_BROWSER=chromium|firefox FASAN_BASIS=... python3 proben/tastatur.py"""
from lib import *
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    br = starten(p); c = kontext(br); pg = c.new_page(); pg.set_viewport_size({'width': 390, 'height': 800})
    bereit(pg, '#/spiel/gluecksrad'); pg.get_by_role('button', name='Play', exact=True).click(); pg.wait_for_timeout(900)
    pg.wait_for_selector('button.drehen:not([disabled])', timeout=120000)
    pg.get_by_role('button', name='Solve', exact=True).click(); pg.wait_for_timeout(400)
    eing = pg.locator('.blatt.offen input').first; eing.click(); pg.wait_for_timeout(300)
    vorher = pg.locator('.wand, .tafel').first.bounding_box(); pg.screenshot(path='/tmp/ta-0.png')
    pg.set_viewport_size({'width': 390, 'height': 480}); pg.wait_for_timeout(500)
    nachher = pg.locator('.wand, .tafel').first.bounding_box(); e = eing.bounding_box(); pg.screenshot(path='/tmp/ta-1.png')
    print('Tafel y vorher/nachher', round(vorher['y']), round(nachher['y']), 'Höhe', round(vorher['height']), round(nachher['height']), '| Eingabe unten', round(e['y'] + e['height']), 'sichtbar bis 480', '| fokus', pg.evaluate('document.activeElement.tagName'))
    br.close()
