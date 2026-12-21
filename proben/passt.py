#!/usr/bin/env python3
"""Passt das Spiel auf den Bildschirm? Für mehrere Handygrößen: scrollt der Rahmen, liegt die untere Knopfleiste im Bild.
Aufruf: FASAN_BROWSER=... FASAN_BASIS=... python3 proben/passt.py <spiel> [selektor-unten]"""
import sys
from lib import *
from playwright.sync_api import sync_playwright
spiel = sys.argv[1]; unten = sys.argv[2] if len(sys.argv) > 2 else '.leiste'
with sync_playwright() as p:
    br = starten(p); c = kontext(br); pg = c.new_page()
    for b, h in [(360, 600), (360, 640), (390, 700), (412, 780)]:
        pg.set_viewport_size({'width': b, 'height': h}); bereit(pg, f'#/spiel/{spiel}')
        k = pg.get_by_role('button', name='Play', exact=True)
        if k.count(): k.first.click()
        pg.wait_for_timeout(900)
        r = pg.evaluate(f"() => {{ const e = document.querySelector('{unten}'), b = e?.getBoundingClientRect(), f = document.querySelector('.rahmen'); return {{ scroll: f.scrollHeight - f.clientHeight, unten: b ? Math.round(b.bottom) : null }}; }}")
        print(b, h, r, 'OK' if r['scroll'] <= 0 and r['unten'] is not None and r['unten'] <= h else 'ÜBERLAUF')
        pg.screenshot(path=f'/tmp/passt-{spiel}-{h}.png')
    br.close()
