# Vorschaltseite: jede Auswahl antippen und messen, ob sich andere Teile verschieben (nichts darf springen).
import json,re
from playwright.sync_api import sync_playwright
import sys
ids=sys.argv[1:] or re.findall(r"id: '([a-z0-9]+)'", open('/home/claude/fasan-spiele/src/spiele/katalog.ts').read())
B='http://127.0.0.1:8792/Fasan-Spiele/'
LAGE="()=>[...document.querySelectorAll('.vorschalt h2, .vorschalt .wahl, .vorschalt .stand, .vorschalt .haupt, .vorschalt .platz')].map(e=>{const r=e.getBoundingClientRect();return Math.round(r.top+document.querySelector('.rahmen').scrollTop)})"
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=br.new_context(viewport={'width':390,'height':844}).new_page()
    pg.add_init_script("window.__fasanTest={weniger:true}")
    for sid in ids:
        pg.goto(B+'#/spiel/'+sid); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(700)
        pg.evaluate("document.querySelector('dialog[open]')?.close()"); pg.wait_for_timeout(200)
        r=pg.locator('.vorschalt [role=radio]:not([disabled])'); n=r.count(); bef=[]
        for k in range(n):
            a=pg.evaluate(LAGE)
            try: r.nth(k).click(timeout=800)
            except Exception: continue
            pg.wait_for_timeout(150); b=pg.evaluate(LAGE)
            if a!=b: bef.append((r.nth(k).text_content()[:16], [x-y for x,y in zip(b,a) if x!=y][:3]))
        if bef: print(sid, bef[:4])
print('fertig')
