# Ranglisten-Prüfung (A31): lokales Relay (127.0.0.1) mit erfundenen, signierten Ergebnissen, App meldet sich mit festen 12 Wörtern an.
# FASAN_SAAT=/tmp/rang-saat.json npx vitest run tests/saat.test.ts   (erzeugt die Saat)
# python3 proben/rang.py <chromium|firefox> <hell|dunkel> [ausgabe-ordner]   (Voraussetzung: npx vite preview --host 127.0.0.1 --port 4173)
import sys, json, subprocess, time, os
from playwright.sync_api import sync_playwright
BR, HELL = sys.argv[1], sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else '/tmp/rang-bilder'
os.makedirs(OUT, exist_ok=True)
B = 'http://127.0.0.1:4173/Fasan-Spiele/'
PORT = 7788
RELAY = f'ws://127.0.0.1:{PORT}'
SAAT = json.load(open('/tmp/rang-saat.json'))
INIT = """
(() => {
  const lokal = (u) => { try { const h = new URL(u, location.href).hostname; return h === '127.0.0.1' || h === 'localhost'; } catch { return false; } };
  const W = window.WebSocket;
  window.WebSocket = class extends W { constructor(u, p) { if (!lokal(u)) throw new Error('fremd: ' + u); super(u, p); } };
  const F = window.fetch;
  window.fetch = (u, i) => (lokal(typeof u === 'string' ? u : u.url) ? F(u, i) : Promise.reject(new Error('fremd')));
  window.__fasanNetz = { relays: ['%s'], ersatz: [] };
  window.__fasanTest = { hell: '%s', weniger: true };
})();
""" % (RELAY, HELL)
here = os.path.dirname(os.path.abspath(__file__))
relay = subprocess.Popen(['node', f'{here}/relay-lokal.mjs', str(PORT)], stdout=subprocess.DEVNULL); time.sleep(1)
subprocess.run(['node', f'{here}/saat-relay.mjs', '/tmp/rang-saat.json', str(PORT)], check=True)
fehler, verbindungen = [], []
try:
  with sync_playwright() as pw:
    typ = pw.chromium if BR == 'chromium' else pw.firefox
    br = typ.launch(**({'executable_path': '/usr/bin/google-chrome'} if BR == 'chromium' else {}))
    ctx = br.new_context(viewport={'width': 393, 'height': 851}, device_scale_factor=2, has_touch=(BR == 'chromium'))
    ctx.add_init_script(INIT)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: fehler.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and fehler.append(m.text[:200]))
    pg.on('websocket', lambda ws: verbindungen.append(ws.url))
    def foto(n): pg.screenshot(path=f'{OUT}/rang-{BR}-{HELL}-{n}.png')
    def weg(h): pg.goto(B + h); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(500)
    weg('#/ranglisten'); foto('01-ohne-profil')
    weg('#/profil')
    pg.get_by_text('Schon ein Profil?').click(); pg.get_by_placeholder('Zwölf Wörter').fill(SAAT['woerter']); pg.get_by_role('button', name='Anmelden').click(); pg.wait_for_timeout(1500)
    weg('#/ranglisten/dame/deutsch'); pg.wait_for_timeout(2500); foto('02-freunde')
    pg.get_by_role('radio', name='Mein Netz').click(); pg.wait_for_timeout(300); foto('03-netz')
    pg.get_by_role('radio', name='Ich').click(); pg.wait_for_timeout(300); foto('04-ich')
    pg.get_by_role('radio', name='International').click(); pg.get_by_role('radio', name='Freunde').click(); pg.wait_for_timeout(300); foto('05-international-leer')
    pg.get_by_role('radio', name='Mühle').click(); pg.wait_for_timeout(300); foto('06-muehle-leer')
    weg('#/spiel/dame'); pg.wait_for_timeout(300)
    if pg.locator('dialog[open]').count(): pg.click('dialog[open] .fuss button'); pg.wait_for_timeout(300)
    pg.get_by_role('radio', name='Online').click(); pg.wait_for_timeout(1500); foto('07-vorschalt')
    pg.mouse.wheel(0, 2000); pg.wait_for_timeout(300); foto('08-vorschalt-unten')
    weg('#/statistik'); pg.wait_for_timeout(1500); foto('09-statistik')
    weg('#/einstellungen'); pg.mouse.wheel(0, 3000); pg.wait_for_timeout(300); foto('10-einstellungen')
    br.close()
finally:
  relay.terminate()
fremd = [v for v in verbindungen if '127.0.0.1' not in v]
print('Fehler:', fehler or 'keine'); print('Verbindungen:', sorted(set(verbindungen))); assert not fremd, fremd
