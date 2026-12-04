# Sprungprüfung: In jedem Spiel nacheinander bis zu 4 Knöpfe tippen und messen, ob vorher vorhandene Elemente ihre Lage ändern.
import json
from playwright.sync_api import sync_playwright
ids=[s['id'] for s in json.load(open('/tmp/katalog.json'))['spiele']]
B='http://127.0.0.1:8792/Fasan-Spiele/'
LAGE="""()=>{const out={};let i=0;for(const e of document.querySelectorAll('.rahmen .innen > *:not(header) *')){if(e.closest('svg')&&e.tagName!=='svg')continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;const st=getComputedStyle(e);if(st.position==='fixed'||st.position==='absolute')continue;const k=e.tagName+'|'+(typeof e.className==='string'?e.className.split(' ')[0]:'')+'|'+(e.textContent||'').trim().slice(0,16)+'|'+(i++);out[k]=[Math.round(r.left),Math.round(r.top+document.querySelector('.rahmen').scrollTop)]}return out}"""
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=br.new_context(viewport={'width':390,'height':844},device_scale_factor=1,has_touch=True).new_page()
    pg.add_init_script("window.__fasanTest={weniger:true}")
    for sid in ids:
        pg.goto(B+'#/spiel/'+sid); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(500)
        pg.evaluate("document.querySelector('dialog[open]')?.close()")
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
