#!/usr/bin/env python3
"""Sperrsteine: Würfel mit dem Finger aufnehmen, ziehen, loslassen. Bildfolge /tmp/wh.png. Aufruf wie die anderen Proben."""
import io
from lib import *
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    br = starten(p); c = kontext(br); pg = c.new_page(); pg.set_viewport_size({'width': 390, 'height': 760})
    fehler = []; pg.on('pageerror', lambda e: fehler.append(str(e)))
    bereit(pg, '#/spiel/sperrsteine'); pg.get_by_role('button', name='Play', exact=True).click(); pg.wait_for_timeout(800)
    pg.wait_for_selector('.wurfflaeche.greifbar', timeout=60000); pg.wait_for_timeout(400)
    box = pg.locator('.brettbox').bounding_box(); w = pg.locator('.wurfflaeche .wuerfel').bounding_box()
    bilder = []
    knips = lambda: bilder.append(Image.open(io.BytesIO(pg.screenshot(clip=box, type='jpeg', quality=70))).resize((int(box['width'] / 2), int(box['height'] / 2))))
    knips()
    x, y = w['x'] + w['width'] / 2, w['y'] + w['height'] / 2
    pg.mouse.move(x, y); pg.mouse.down(); pg.wait_for_timeout(150); knips()
    for i in range(1, 13):
        pg.mouse.move(x + i * 4, y - i * 22); pg.wait_for_timeout(12)
        if i % 4 == 0: knips()
    pg.mouse.up()
    for _ in range(14): pg.wait_for_timeout(90); knips()
    g = Image.new('RGB', (bilder[0].width * 6, bilder[0].height * ((len(bilder) + 5) // 6)), 'white')
    for i, im in enumerate(bilder): g.paste(im, ((i % 6) * im.width, (i // 6) * im.height))
    g.save('/tmp/wh.png'); print('Bilder', len(bilder), 'Fehler', fehler, 'Hinweis:', pg.locator('.z2').inner_text())
    br.close()
