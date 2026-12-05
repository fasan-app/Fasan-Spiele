# Sprungprüfung: In jedem Spiel nacheinander bis zu 4 Knöpfe tippen und messen, ob vorher vorhandene Elemente ihre Lage ändern.
# Aufruf: FASAN_BROWSER=chromium|firefox python3 proben/sprung.py [spiel-id ...]   (siehe lib.py)
import sys
from playwright.sync_api import sync_playwright
import lib
ids=sys.argv[1:] or lib.katalog_ids()
LAGE="""()=>{const out={};let i=0;for(const e of document.querySelectorAll('.rahmen .innen > *:not(header) *')){if(e.closest('svg')&&e.tagName!=='svg')continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;const st=getComputedStyle(e);if(st.position==='fixed'||st.position==='absolute')continue;const k=e.tagName+'|'+(typeof e.className==='string'?e.className.split(' ')[0]:'')+'|'+(e.textContent||'').trim().slice(0,16)+'|'+(i++);out[k]=[Math.round(r.left),Math.round(r.top+document.querySelector('.rahmen').scrollTop)]}return out}"""
with sync_playwright() as pw:
    br=lib.starten(pw)
    pg=lib.kontext(br,lib.test_init(weniger=True)).new_page()
    for sid in ids:
        lib.bereit(pg,'#/spiel/'+sid)
        befunde=[]
        for n in range(4):
            knoepfe=pg.locator('.rahmen .innen > *:not(header) button:visible:not([disabled])')
            c=knoepfe.count()
            if c==0: break
            k=knoepfe.nth(min(n,c-1))
            name=(k.text_content() or k.get_attribute('aria-label') or '')[:20].strip()
            vor=pg.evaluate(LAGE)
            try: k.click(timeout=1000)
            except Exception: break
            pg.wait_for_timeout(250)
            nach=pg.evaluate(LAGE)
            # gleiche Schlüssel ohne Index vergleichen: nach Textinhalt und Klasse
            def ohne(d): 
                o={}
                for kk,v in d.items(): o.setdefault(kk.rsplit('|',1)[0],[]).append(v)
                return o
            a,b=ohne(vor),ohne(nach)
            bewegt=[kk for kk in a if kk in b and len(a[kk])==len(b[kk])==1 and abs(a[kk][0][1]-b[kk][0][1])>2]
            if bewegt and len(bewegt)<len(a)*0.8: befunde.append((name,len(bewegt),bewegt[:3]))
        if befunde: print(sid, befunde)

print('fertig',lib.BROWSER)
