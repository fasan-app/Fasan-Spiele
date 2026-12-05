# Neuladen unter Last: lädt Start, Spiel und Statistik viele Male mitten im Laden neu und sammelt Konsolenfehler
# (Firefox: „InvalidStateError: Navigated away from page“ von wartenden IndexedDB-Zugriffen). FASAN_BROWSER=firefox python3 proben/neuladen.py [Durchgänge]
import sys, random
from playwright.sync_api import sync_playwright
import lib
N = int(sys.argv[1]) if len(sys.argv) > 1 else 25
random.seed(7)
with sync_playwright() as pw:
    br = lib.starten(pw); pg = lib.kontext(br).new_page(); fehler = []
    pg.on('pageerror', lambda e: fehler.append('seite: ' + str(e)[:140]))
    pg.on('console', lambda m: m.type in ('error', 'warning') and fehler.append(m.type + ': ' + m.text[:140]))
    for weg in ['#/', '#/spiel/quiz', '#/statistik', '#/spiel/muehle', '#/einstellungen']:
        pg.goto(lib.BASIS + weg); pg.wait_for_function('window.fasanBereit')
        for i in range(N):
            try: pg.evaluate("setTimeout(() => location.reload(), 0)")
            except Exception: pass
            pg.wait_for_timeout(random.choice([20, 40, 90, 200, 400]))
        pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(500)
    gef = [f for f in fehler if 'Navigated away' in f or 'InvalidState' in f or 'closing' in f]
    print(lib.BROWSER, 'Neuladen', N * 5, 'mal; Meldungen gesamt', len(fehler), '; davon IndexedDB-Abgang', len(gef)); print(sorted(set(fehler))[:6])
    br.close()
