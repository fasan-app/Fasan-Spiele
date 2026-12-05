# Dame: bespielte Felder müssen in jedem Stil dunkler sein als die leeren (Hell und Dunkel). Misst die Füllfarben und macht Fotos nach /tmp/stabil/.
import sys, re
from playwright.sync_api import sync_playwright
import lib
def lum(c):
    n=[float(x) for x in re.findall(r'[\d.]+',c)[:3]]; v=[x*255 for x in n] if c.startswith('color(') else n; f=lambda x:(x/255/12.92 if x/255<=.03928 else ((x/255+.055)/1.055)**2.4)
    return .2126*f(v[0])+.7152*f(v[1])+.0722*f(v[2])
with sync_playwright() as pw:
    br=lib.starten(pw); bad=0
    for stil in ['ruhe','spieltisch','bauhaus']:
        for hell in ['hell','dunkel']:
            pg=lib.kontext(br,lib.test_init(stil=stil,hell=hell,weniger=True)).new_page()
            lib.bereit(pg,'#/spiel/dame',600); pg.click('.vorschalt .haupt'); pg.wait_for_selector('svg.dame'); pg.wait_for_timeout(500)
            r=pg.evaluate("""()=>{const s=document.querySelector('svg.dame');const rs=[...s.querySelectorAll('rect')].filter(r=>r.getAttribute('width')==='100');
              const c=getComputedStyle(rs[0]).fill, h=getComputedStyle(s.querySelector('g rect')).fill;return [h,c]}""")
            ok=lum(r[1])<lum(r[0]); bad+=not ok
            print(stil,hell,'leer',r[0],'bespielt',r[1],'OK' if ok else 'FEHLER')
            pg.screenshot(path=f'/tmp/stabil/dame-{stil}-{hell}.png'); pg.close()
    print('Fehler',bad)
