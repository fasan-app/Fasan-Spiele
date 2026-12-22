"""Welcher Schlusston kommt im echten Spiel? Erkennt den Klang an der Dauer der abgespielten Probe.
Tauziehen gegen den Computer: nicht tippen = verloren (Signal), schnell tippen = gewonnen (Fanfare). Vorschau auf Port 4173 noetig."""
import re,sys
from playwright.sync_api import sync_playwright
H="""(()=>{window.__d=[];const st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){if(!this.loop)__d.push(+this.buffer.duration.toFixed(1));return st.apply(this,a)}})()"""
with sync_playwright() as p:
  for m in ('chromium','firefox'):
    b=getattr(p,m).launch(); g=b.new_page(viewport={'width':393,'height':851}); f=[]; g.on('pageerror',lambda e:f.append(str(e))); g.add_init_script(H)
    g.goto('http://127.0.0.1:4173/Fasan-Spiele/#/spiel/tauziehen'); g.wait_for_timeout(2500)
    d=g.locator('dialog.anleitung button.knopf'); d.count() and d.last.click(); g.wait_for_timeout(500)
    for fall in ('verloren','gewonnen'):
        if fall=='verloren': g.get_by_role('button',name=re.compile('^(Play|Spielen)$')).first.click()
        else: g.locator('.ende .knopf').first.click()
        g.wait_for_timeout(2500); g.evaluate('__d.length=0')
        if fall=='gewonnen': g.evaluate("(()=>{const u=document.querySelector('.haelfte.unten');for(let i=0;i<60;i++)u.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}))})()")
        g.wait_for_selector('.ende',timeout=30000); g.wait_for_timeout(600); t=g.evaluate('__d'); lang=max(t or [0])
        print(m,fall,t,'Fanfare' if lang>3.4 else 'Signal' if lang>2.4 else 'anderer Ton')
    print('Fehler',f); b.close()
