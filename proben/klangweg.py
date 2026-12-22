"""Misst im echten Spiel (Chromium), was am Lautsprecher ankommt: Spitze, Effektivwert, Zeit vom Tipp bis zum Ton; auch der allererste Tipp.
Aufruf: python3 proben/klangweg.py (Vorschau auf Port 4173 noetig)."""
import sys
from playwright.sync_api import sync_playwright
HOOK='''(()=>{const alt=AudioNode.prototype.connect;window.__m={max:0,q:0,n:0,erst:0,tipp:0,start:0};
const st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){__m.start++;if(__m.tipp&&!__m.erst)__m.erst=performance.now()-__m.tipp;return st.apply(this,a)};
AudioNode.prototype.connect=function(z,...r){if(z===this.context.destination&&!this.__p){this.__p=1;const c=this.context,s=c.createScriptProcessor(1024,2,2);
s.onaudioprocess=e=>{for(let k=0;k<2;k++){const d=e.inputBuffer.getChannelData(k);for(const x of d){const b=Math.abs(x);if(b>__m.max)__m.max=b;__m.q+=x*x;__m.n++}}};alt.call(this,s);alt.call(s,z)}return alt.call(this,z,...r)};
addEventListener('pointerdown',()=>{__m.tipp=performance.now();__m.erst=0},true)})()'''
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); g=b.new_page(viewport={'width':393,'height':851}); f=[]
    g.on('pageerror',lambda e:f.append(str(e))); g.on('response',lambda r:f.append(f'{r.status} {r.url}') if r.status>=400 else None)
    g.add_init_script(HOOK); B='http://127.0.0.1:4173/Fasan-Spiele/'
    def lies(n): g.wait_for_timeout(700); m=g.evaluate('({...__m,rms:Math.sqrt(__m.q/(__m.n||1))})'); print(n,'spitze %.2f rms %.3f erster Ton nach %.0f ms, Quellen %d'%(m['max'],m['rms'],m['erst'],m['start'])); g.evaluate('Object.assign(__m,{max:0,q:0,n:0,start:0})')
    g.goto(B); g.wait_for_timeout(2500)
    k=g.locator('button:visible').nth(2); print('tippe:',k.get_attribute('aria-label') or k.inner_text()); k.click(); lies('erster Tipp')
    k.click(); lies('zweiter Tipp')
    g.goto(B+'#/spiel/gluecksrad'); g.reload(); g.wait_for_timeout(2000)
    import re
    g.locator('dialog.anleitung button.knopf').last.click(); g.wait_for_timeout(500)
    g.get_by_role('button',name=re.compile('^(Play|Spielen)$')).first.click(); g.wait_for_selector('button.drehen:not([disabled])',timeout=60000); g.locator('button.drehen').click(); g.wait_for_timeout(700)
    g.locator('button').filter(has_text=re.compile('^(Spin|Drehen)$')).last.click()
    for i in range(12): lies(f'Rad {i*.7:.1f} s')
    g.screenshot(path='/tmp/klangweg.png'); print('Fehler:',f); b.close()
