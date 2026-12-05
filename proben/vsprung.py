# Vorschaltseite: jede Auswahl antippen und messen, ob sich andere Teile verschieben (nichts darf springen).
# Aufruf: FASAN_BROWSER=chromium|firefox python3 proben/vsprung.py [spiel-id ...]   (siehe lib.py)
import sys
from playwright.sync_api import sync_playwright
import lib
ids=sys.argv[1:] or lib.katalog_ids()
LAGE="()=>[...document.querySelectorAll('.vorschalt h2, .vorschalt .wahl, .vorschalt .stand, .vorschalt .haupt, .vorschalt .platz')].map(e=>{const r=e.getBoundingClientRect();return Math.round(r.top+document.querySelector('.rahmen').scrollTop)})"
with sync_playwright() as pw:
    br=lib.starten(pw)
    pg=lib.kontext(br,lib.test_init(weniger=True)).new_page()
    for sid in ids:
        lib.bereit(pg,'#/spiel/'+sid,700)
        r=pg.locator('.vorschalt [role=radio]:not([disabled])'); n=r.count(); bef=[]
        for k in range(n):
            a=pg.evaluate(LAGE)
            try: r.nth(k).click(timeout=800)
            except Exception: continue
            pg.wait_for_timeout(150); b=pg.evaluate(LAGE)
            if a!=b: bef.append((r.nth(k).text_content()[:16], [x-y for x,y in zip(b,a) if x!=y][:3]))
        if bef: print(sid, bef[:4])
print('fertig',lib.BROWSER)
