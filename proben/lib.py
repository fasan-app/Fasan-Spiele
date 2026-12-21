# Gemeinsame Hilfen der Stabilitätsproben (Chromium und Firefox, alle Wege). Nur 127.0.0.1: jede andere Verbindung wirft sofort (Beschluss 02.11.).
# Aufruf der Proben: FASAN_BROWSER=chromium|firefox python3 proben/<skript>.py ...   FASAN_BASIS=http://127.0.0.1:8792/Fasan-Spiele/
# Voraussetzung: dist/ gebaut und unter /Fasan-Spiele/ ausgeliefert, z. B. python3 proben/gzserve.py 8792 <Ordner mit Fasan-Spiele -> dist>.
import os, re, subprocess, time, pathlib
BASIS = os.environ.get('FASAN_BASIS', 'http://127.0.0.1:8792/Fasan-Spiele/')
BROWSER = os.environ.get('FASAN_BROWSER', 'chromium')
WURZEL = pathlib.Path(__file__).resolve().parent.parent
RELAY = 'ws://127.0.0.1:7777'
# Handy: Chromium als Pixel-artiges Gerät, Firefox mit Handy-Breite (Playwright kann isMobile nur in Chromium), beide mit Berührung.
HANDY = {'viewport': {'width': 393, 'height': 851}, 'has_touch': True}

SCHUTZ = """
(() => {
  const lokal = (u) => { try { const h = new URL(u, location.href).hostname; return h === '127.0.0.1' || h === 'localhost'; } catch { return false; } };
  const W = window.WebSocket;
  window.WebSocket = class extends W { constructor(u, p) { if (!lokal(u)) throw new Error('fremd: ' + u); super(u, p); } };
  const F = window.fetch;
  window.fetch = (u, i) => (lokal(typeof u === 'string' ? u : u.url) ? F(u, i) : Promise.reject(new Error('fremd')));
})();
"""

def katalog_ids():
    return re.findall(r"id: '([a-z0-9]+)'", (WURZEL / 'src/spiele/katalog.ts').read_text())

def starten(pw, name=None):
    name = name or BROWSER
    if name == 'firefox': return pw.firefox.launch(firefox_user_prefs={'media.autoplay.default': 0, 'media.autoplay.blocking_policy': 0} if os.environ.get('FASAN_AUTOPLAY') else None)
    return pw.chromium.launch(executable_path='/usr/bin/google-chrome')

def kontext(br, init=None, **kw):
    a = dict(HANDY); a.update(kw)
    if os.environ.get('FASAN_SPRACHE'): a['locale'] = os.environ['FASAN_SPRACHE']  # z. B. de-DE wie die E2E-Prüfung
    ctx = br.new_context(**a)
    ctx.add_init_script(SCHUTZ)
    if init: ctx.add_init_script(init)
    return ctx

def test_init(**w):
    import json
    return 'window.__fasanTest=' + json.dumps(w)

def bereit(pg, weg='', warten=500):
    pg.goto(BASIS + weg); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(warten)
    pg.evaluate("document.querySelector('dialog[open]')?.close()"); pg.wait_for_timeout(150)

def relay_starten():
    p = subprocess.Popen(['node', str(WURZEL / 'proben/relay-lokal.mjs'), '7777'], stdout=subprocess.DEVNULL); time.sleep(1); return p
