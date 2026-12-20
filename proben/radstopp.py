#!/usr/bin/env python3
"""Zufallsrad: Winkel der Scheibe je Bild über die ganze Drehung und danach; meldet den größten Sprung in den letzten 2 s und beim Stehenbleiben.
Aufruf: FASAN_BROWSER=chromium|firefox FASAN_BASIS=http://127.0.0.1:4184/Fasan-Spiele/ python3 proben/radstopp.py"""
from lib import *
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    br = starten(p); c = kontext(br); pg = c.new_page(); pg.set_viewport_size({'width': 390, 'height': 780})
    bereit(pg, '#/spiel/zufallsrad'); pg.get_by_role('button', name='Play', exact=True).click(); pg.wait_for_timeout(800)
    pg.evaluate("""() => { window.__w = []; const el = document.querySelector('.scheibe'); const lauf = () => { const m = new DOMMatrix(getComputedStyle(el).transform); window.__w.push(Math.atan2(m.b, m.a) * 180 / Math.PI); requestAnimationFrame(lauf); }; requestAnimationFrame(lauf); }""")
    pg.locator('.reihe button.knopf').first.click(); pg.wait_for_timeout(1500)
    print('seitlich während Drehung', pg.evaluate('document.scrollingElement.scrollWidth - innerWidth'), [pg.evaluate(f"[...document.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' && getComputedStyle(e).overflowX !== 'hidden' && getComputedStyle(e).overflowX !== 'clip').map(e => e.tagName + '.' + e.className).slice(0, 4)")])
    pg.wait_for_timeout(14500)
    w = pg.evaluate("window.__w")
    d = [((w[i] - w[i - 1] + 540) % 360) - 180 for i in range(1, len(w))]
    bewegt = [i for i, x in enumerate(d) if abs(x) > 0.01]
    ende = bewegt[-1] if bewegt else 0
    letzte = d[max(0, ende - 120):ende + 1]
    print('Bilder', len(w), 'letzte Bewegung bei', ende, 'größter Schritt in den letzten 2 s', round(max(abs(x) for x in letzte), 3), 'letzte 8 Schritte', [round(x, 3) for x in d[ende - 7:ende + 1]])
    br.close()
