# Vorschaltseite V1/V2: Bildschirmfotos. python3 vorschalt.py id [id …]  (erstes Öffnen = V1, dann V2)
import sys
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:8792/Fasan-Spiele/'
stil=sys.argv[1]; hell=sys.argv[2]; ids=sys.argv[3:]
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=br.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True).new_page()
    err=[]; pg.on('pageerror',lambda e:err.append(str(e)[:200])); pg.on('console',lambda m:m.type=='error' and err.append(m.text[:200]))
    pg.add_init_script(f"window.__fasanTest={{stil:'{stil}',hell:'{hell}'}}")
    for i in ids:
        pg.goto(B+'#/spiel/'+i); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(1500)
        pg.screenshot(path=f'/home/claude/proben/bilder/v-{i}-1.png')
        if pg.locator('dialog[open]').count(): pg.click('dialog[open] .fuss button'); pg.wait_for_timeout(600)
        pg.screenshot(path=f'/home/claude/proben/bilder/v-{i}-2.png')
    print(err)
