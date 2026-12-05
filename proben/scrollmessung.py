# Scroll-Messung wie auf einem älteren Handy: CPU 6x gedrosselt, Wischen per Touch-Emulation (CDP), Bildzeiten per rAF.
# Meldet Anteil der Bilder über 20 ms und das längste Bild. python3 scrollmessung.py [weg]
import sys,json
from playwright.sync_api import sync_playwright
weg=sys.argv[1] if len(sys.argv)>1 else '#/'
B='http://127.0.0.1:8792/Fasan-Spiele/'
SAAT=open('/home/claude/proben/start.py').read().split('SAAT="""')[1].split('"""')[0]
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    ctx=br.new_context(viewport={'width':390,'height':844},device_scale_factor=2.75,has_touch=True,is_mobile=True)
    pg=ctx.new_page(); pg.add_init_script("window.__fasanTest={stil:'ruhe',hell:'dunkel'}")
    pg.goto(B); pg.wait_for_function('window.fasanBereit'); pg.evaluate(SAAT)
    pg.goto(B+weg); pg.reload(); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(1200)
    cdp=ctx.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate',{'rate':6})
    pg.evaluate("window.__z=[];let l=performance.now();(function f(t){window.__z.push(t-l);l=t;requestAnimationFrame(f)})(l)")
    for k in range(3):
        cdp.send('Input.synthesizeScrollGesture',{'x':200,'y':600,'yDistance':-700,'speed':1500,'gestureSourceType':'touch'})
        cdp.send('Input.synthesizeScrollGesture',{'x':200,'y':300,'yDistance':500,'speed':1500,'gestureSourceType':'touch'})
    cdp.send('Input.synthesizeScrollGesture',{'x':200,'y':560,'xDistance':-300,'speed':1500,'gestureSourceType':'touch'})
    z=pg.evaluate("window.__z.slice(2)")
    lang=[x for x in z if x>20]
    print(f'{weg}: {len(z)} Bilder, {100*len(lang)/len(z):.0f} % über 20 ms, längstes {max(z):.0f} ms, Mittel {sum(z)/len(z):.1f} ms')
