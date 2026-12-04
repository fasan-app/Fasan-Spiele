# Startseite S1: Bildschirmfotos mit erfundenen Gerätedaten (Favoriten, Zuletzt, offene Partie). python3 start.py
import sys
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8792/Fasan-Spiele/'
SAAT="""async()=>{const jetzt=Date.now();await new Promise((ok,err)=>{const r=indexedDB.open('fasan-spiele',1);r.onupgradeneeded=()=>r.result.createObjectStore('daten');
r.onsuccess=()=>{const t=r.result.transaction('daten','readwrite');const s=t.objectStore('daten');
s.put(['quiz','gluecksrad','vier','z2048'],'favoriten');s.put({vier:jetzt-60000,quiz:jetzt-3600e3,reaktion:jetzt-86400e3,gluecksrad:jetzt-2*86400e3},'zuletzt');
s.put({modus:{art:'computer',stufe:3}},'partie/vier/lokal');t.oncomplete=()=>ok();t.onerror=err}})}"""
def los(stil,hell,w,h,name,weg='#/',aktion=None):
    with sync_playwright() as pw:
        br=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg=br.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if w<600 else 1,has_touch=w<600).new_page()
        err=[]; pg.on('pageerror',lambda e:err.append(str(e))); pg.on('console',lambda m:m.type=='error' and err.append(m.text))
        pg.add_init_script(f"window.__fasanTest={{stil:'{stil}',hell:'{hell}'}}")
        pg.goto(B); pg.wait_for_function('window.fasanBereit'); pg.evaluate(SAAT)
        pg.goto(B+weg); pg.reload(); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(700)
        if aktion: aktion(pg); pg.wait_for_timeout(500)
        pg.screenshot(path=f'/home/claude/proben/bilder/s1-{name}.png'); print(name, err)
los('ruhe','hell',390,844,'hell')
los('ruhe','dunkel',390,844,'dunkel')
los('bauhaus','hell',390,844,'bauhaus')
los('spieltisch','dunkel',390,844,'tisch', aktion=lambda p:p.mouse.wheel(0,700))
los('ruhe','hell',390,844,'menue', aktion=lambda p:p.click('.konto .rund'))
los('ruhe','hell',390,844,'sammlung','#/sammlung/gemeinsam')
los('ruhe','hell',390,844,'suche','#/suche', aktion=lambda p:p.fill('input','qu'))
los('ruhe','hell',390,844,'freunde','#/freunde')
los('ruhe','hell',1280,800,'desktop')
