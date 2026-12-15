#!/usr/bin/env python3
"""Bildschirmfotos des Glücksrads beim Drehen (Computer und Mensch, Wischen mit dem Finger), mit erfundenen Daten.
Aufruf: FASAN_BROWSER=chromium|firefox FASAN_BASIS=http://127.0.0.1:4184/Fasan-Spiele/ python3 proben/radbild.py [breite hoehe]
Voraussetzung: npm run build und npx vite preview --port 4184 --strictPort. Fotos: /tmp/rad-*.png"""
import sys
from lib import *
from playwright.sync_api import sync_playwright
b, h = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (360, 700)
with sync_playwright() as p:
    br = starten(p); c = kontext(br); pg = c.new_page(); pg.set_viewport_size({'width': b, 'height': h})
    bereit(pg, '#/spiel/gluecksrad'); pg.get_by_role('button', name='Play', exact=True).click(); pg.wait_for_timeout(900)
    def scroll(): return pg.evaluate("() => { const r = document.querySelector('.rahmen'); return r.scrollHeight - r.clientHeight; }")
    print('Rahmen scrollt um', scroll(), 'px')
    pg.screenshot(path='/tmp/rad-0-spiel.png')
    # Sprungwächter: Lage von Spielerleiste, Tafel, Kategorie, Rad und Nahsicht in jedem Bild; jede Abweichung vom ersten Wert wird gezählt
    pg.evaluate("""() => { window.__sp = { max: {}, ref: {}, bilder: 0 }; const sel = ['.spieler', '.wand', '.kategorie', '.unten', '.rahmen'];
      const f = () => { window.__sp.bilder++; for (const q of sel) { const e = document.querySelector(q); if (!e) continue; const b = e.getBoundingClientRect(), k = [b.top, b.height, b.left].map(Math.round).join();
        if (!(q in window.__sp.ref)) window.__sp.ref[q] = k; else if (window.__sp.ref[q] !== k) window.__sp.max[q] = (window.__sp.max[q] || 0) + 1; } requestAnimationFrame(f); }; requestAnimationFrame(f); }""")
    if not pg.locator('button.drehen').is_enabled():
        pg.wait_for_selector('.radpanel.offen', timeout=20000); pg.wait_for_timeout(2500)
        pg.screenshot(path='/tmp/rad-1-computer.png'); print('Computer dreht: Rahmen scrollt um', scroll())
        pg.wait_for_selector('button.drehen:not([disabled])', timeout=90000)
    pg.locator('button.drehen').click(); pg.wait_for_timeout(500)
    pg.screenshot(path='/tmp/rad-2-mensch-bereit.png'); print('Mensch bereit: Rahmen scrollt um', scroll())
    r = pg.locator('.rad').bounding_box(); mx, my = r['x'] + r['width'] / 2, r['y'] + r['height'] * 0.509
    # Wischen: Finger ab 3 Uhr nach unten ziehen (im Uhrzeigersinn), schnell
    pg.mouse.move(mx + r['width'] * 0.35, my); pg.mouse.down()
    for i in range(1, 11):
        pg.mouse.move(mx + r['width'] * 0.35 * __import__('math').cos(i * 0.4), my + r['width'] * 0.35 * __import__('math').sin(i * 0.4)); pg.wait_for_timeout(8)
    pg.mouse.up(); pg.wait_for_timeout(1500)
    pg.screenshot(path='/tmp/rad-4-dreht.png'); print('Mensch dreht: Rahmen scrollt um', scroll(), '| Text:', pg.locator('.radtext').inner_text())
    pg.wait_for_selector('.radpanel:not(.offen)', state='attached', timeout=40000); pg.wait_for_timeout(600)
    pg.screenshot(path='/tmp/rad-5-danach.png')
    print('Sprünge (Bilder mit anderer Lage):', pg.evaluate('window.__sp.max'), 'von', pg.evaluate('window.__sp.bilder'), 'Bildern')
    zeilen = pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('fasan-spiele'); r.onsuccess = () => { const g = r.result.transaction('daten').objectStore('daten').get('protokoll:v1'); g.onsuccess = () => res(g.result || []); }; })""")
    for z in zeilen[-4:]: print('  ', z['art'], z['text'])
    br.close()
