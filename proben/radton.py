#!/usr/bin/env python3
"""Zählt Audio-Knoten und gleichzeitige Quellen beim Drehen des Glücksrads (Ursache des Tonabbruchs, 15.12.).
Aufruf: FASAN_BROWSER=chromium|firefox FASAN_BASIS=http://127.0.0.1:4184/Fasan-Spiele/ python3 proben/radton.py [spielid]
Voraussetzung: npm run build und npx vite preview --port 4184 --strictPort."""
import sys, json
from lib import *
from playwright.sync_api import sync_playwright
ZAEHLER = """
(() => {
  window.__z = { knoten: 0, quellen: 0, offen: 0, maxOffen: 0, proSek: {}, t0: 0 };
  const wrap = (proto, name, quelle) => {
    const o = proto[name];
    proto[name] = function (...a) {
      if (!window.__z.t0) window.__z.t0 = performance.now();
      const s = Math.floor((performance.now() - window.__z.t0) / 1000);
      window.__z.knoten++; window.__z.proSek[s] = (window.__z.proSek[s] || 0) + 1;
      const n = o.apply(this, a);
      if (quelle) { window.__z.quellen++; window.__z.offen++; window.__z.maxOffen = Math.max(window.__z.maxOffen, window.__z.offen);
        n.addEventListener('ended', () => { window.__z.offen--; }); }
      return n;
    };
  };
  for (const n of ['createGain','createBiquadFilter','createStereoPanner','createDynamicsCompressor','createConvolver']) wrap(BaseAudioContext.prototype, n, false);
  for (const n of ['createOscillator','createBufferSource']) wrap(BaseAudioContext.prototype, n, true);
})();
"""
with sync_playwright() as p:
    br = starten(p); c = kontext(br, ZAEHLER); pg = c.new_page()
    bereit(pg, '#/spiel/gluecksrad')
    pg.get_by_role('button', name='Play', exact=True).click(); pg.wait_for_timeout(800)
    if pg.locator('button.drehen').is_enabled():
        pg.locator('button.drehen').click(); pg.wait_for_timeout(500)
    else:
        pg.wait_for_selector('button.drehen:not([disabled])', timeout=60000)  # Computer begann; dreht selbst, danach ist der Mensch dran
        pg.locator('button.drehen').click(); pg.wait_for_timeout(500)
    knoepfe = [b.inner_text() for b in pg.locator('button:visible').all()]
    print('Knöpfe:', knoepfe[:20])
    pg.evaluate("""(() => { window.__l = { luecken: [], zustand: [] }; let l = performance.now(); const f = () => { const n = performance.now(); if (n - l > 50) window.__l.luecken.push(Math.round(n - l)); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); const A = window.AudioContext; })()""")
    pg.get_by_text('Spin', exact=True).and_(pg.locator('button')).click(timeout=4000)
    pg.wait_for_timeout(15000)
    z = pg.evaluate('window.__z')
    sek = z['proSek']; spitze = max(sek.values()) if sek else 0
    print(f"Knoten gesamt {z['knoten']}, Quellen {z['quellen']}, gleichzeitig offen max {z['maxOffen']}, Spitze {spitze} Knoten/s")
    print('Bildlücken >50 ms:', pg.evaluate('window.__l.luecken'))
    print('je Sekunde:', {k: sek[k] for k in sorted(sek, key=int)})
    pg.wait_for_timeout(2500)
    zeilen = pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('fasan-spiele'); r.onsuccess = () => { const g = r.result.transaction('daten').objectStore('daten').get('protokoll:v1'); g.onsuccess = () => res(g.result || []); }; })""")
    print('Protokollzeilen:', len(zeilen))
    for z in zeilen[-8:]: print('  ', z['spiel'], z['art'], z['text'])
    pg.goto(BASIS + '#/einstellungen'); pg.wait_for_timeout(800)
    pg.screenshot(path='/tmp/einst-protokoll.png', full_page=True)
    br.close()
