#!/usr/bin/env python3
"""Misst die Höhen der Glücksrad-Ansicht (Handyhöhen) und ob der Rahmen scrollt.
Aufruf: FASAN_BASIS=http://127.0.0.1:4184/Fasan-Spiele/ python3 proben/radmass.py"""
from lib import *
from playwright.sync_api import sync_playwright
JS = """() => { const r = document.querySelector('.rahmen'); const s = document.querySelector('.spiel');
  const h = (q) => { const e = s.querySelector(q); return e ? Math.round(e.getBoundingClientRect().height) : 0; };
  return { sichtbar: innerHeight, rahmenScroll: r.scrollHeight - r.clientHeight, spiel: Math.round(s.getBoundingClientRect().height),
    spieler: h('.spieler'), wand: h('.wand'), kat: h('.kategorie'), status: h('.status'), drehen: h('button.drehen'), tastatur: h('.tastatur'), hinweis: h('.hinweis'),
    rad: h('.radbuehne'), nah: h('.nahsicht') }; }"""
with sync_playwright() as p:
    br = starten(p)
    for (w, hh) in [(360, 640), (390, 700), (412, 780)]:
        c = kontext(br); c.set_default_timeout(30000); pg = c.new_page(); pg.set_viewport_size({'width': w, 'height': hh})
        bereit(pg, '#/spiel/gluecksrad')
        pg.get_by_role('button', name='Play', exact=True).click(); pg.wait_for_timeout(800)
        print(w, hh, pg.evaluate(JS)); c.close()
    br.close()
