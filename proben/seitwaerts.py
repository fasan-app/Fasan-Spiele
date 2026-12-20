#!/usr/bin/env python3
"""Findet seitliches Scrollen: jede Seite und jedes Spiel (nach „Spielen“) auf Handygröße, meldet scrollWidth > Breite und das breiteste Element.
Aufruf: FASAN_BROWSER=chromium|firefox FASAN_BASIS=http://127.0.0.1:4184/Fasan-Spiele/ python3 proben/seitwaerts.py"""
import re
from lib import *
from playwright.sync_api import sync_playwright
MESS = """() => { const W = innerWidth, s = document.scrollingElement; let breit = null, r = 0;
  for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (b.right > W + 1 && b.width > 0 && getComputedStyle(e).visibility !== 'hidden') { if (b.right > r) { r = b.right; breit = e.tagName + '.' + [...e.classList].join('.'); } } }
  const inner = [...document.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && ['auto','scroll'].includes(getComputedStyle(e).overflowX)).map(e => e.tagName + '.' + [...e.classList].join('.'));
  return { seite: s.scrollWidth - W, breit, r: Math.round(r - W), inner: inner.slice(0, 3) }; }"""
with sync_playwright() as p:
    br = starten(p); c = kontext(br); pg = c.new_page(); pg.set_viewport_size({'width': 360, 'height': 740})
    ids = re.findall(r"id: '([a-z0-9]+)'", open('../src/spiele/katalog.ts').read())
    for w in ['#/', '#/einstellungen'] + [f'#/spiel/{i}' for i in ids]:
        bereit(pg, w); pg.wait_for_timeout(250)
        for phase in ['vor', 'nach']:
            m = pg.evaluate(MESS)
            if m['seite'] > 0 or m['inner']: print(w, phase, m)
            if phase == 'vor':
                b = pg.get_by_role('button', name='Play', exact=True)
                if b.count(): b.first.click(); pg.wait_for_timeout(700)
                else: break
    br.close()
