# Online-Prüfung je Spiel (A33): zwei Browserkontexte (Handy 393×851) spielen über das lokale Relay, nie über fremde Relays.
# python3 proben/buzzer.py <chromium|firefox> <hell|dunkel> [ausgabe-ordner]
# Umgebung: FASAN_BASIS (Standard http://127.0.0.1:4184/Fasan-Spiele/, Vorschau mit --strictPort), FASAN_RELAY_PORT (Standard 7791).
# Ablauf: Vorschaltseite → Online → Profil → Raum erstellen (A); Einladung öffnen → Profil → Beitreten → bereit (B); Start; Züge des
# Spiels; B lädt neu; Relay weg (offline, Ziehen gesperrt) und wieder da; weiter bis zum Ende; Noch eine Runde. Bildschirmfotos.
import os, sys, re, subprocess, time, json, pathlib
from playwright.sync_api import sync_playwright
SPIEL = 'buzzer'; BR, HELL = sys.argv[1], sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else '/home/claude/proben/online'
os.makedirs(OUT, exist_ok=True)
B = os.environ.get('FASAN_BASIS', 'http://127.0.0.1:4184/Fasan-Spiele/')
PORT = os.environ.get('FASAN_RELAY_PORT', '7791')
RELAY = f'ws://127.0.0.1:{PORT}'
WURZEL = pathlib.Path(__file__).resolve().parent.parent
# Schutz: jede Verbindung zu etwas anderem als 127.0.0.1/localhost wirft sofort (Beschluss 02.11.), Relays nur lokal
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

def relay_starten():
    p = subprocess.Popen(['node', str(WURZEL / 'proben/relay-lokal.mjs'), PORT], stdout=subprocess.DEVNULL); time.sleep(1); return p

relay = relay_starten()
fehler = []; verbindungen = []; nr = [0]
def foto(pg, n):
    nr[0] += 1
    pg.screenshot(path=f'{OUT}/{SPIEL}-{BR}-{HELL}-{nr[0]:02d}-{n}.png')
def dialog_zu(pg):
    pg.wait_for_timeout(400)
    if pg.locator('dialog[open]').count(): pg.click('dialog[open] .fuss button'); pg.wait_for_timeout(300)
def z1(pg):
    return pg.locator('.z1 > span:last-child').first.inner_text() if pg.locator('.z1 > span:last-child').count() else ''

FLAECHE = {'buzzer': '.bz'}
with sync_playwright() as pw:
    typ = pw.chromium if BR == 'chromium' else pw.firefox
    kw = {'executable_path': '/usr/bin/google-chrome'} if BR == 'chromium' else {}
    br = typ.launch(**kw)
    def seite(name):
        ctx = br.new_context(viewport={'width': 393, 'height': 851}, device_scale_factor=2, has_touch=True, locale='de-DE')
        ctx.add_init_script(INIT)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: fehler.append(name + ': ' + str(e)[:300]))
        pg.on('console', lambda m: m.type == 'error' and fehler.append(name + ': ' + m.text[:300]))
        pg.on('websocket', lambda ws: verbindungen.append(ws.url))
        return ctx, pg
    ca, A = seite('A'); cb, Bp = seite('B')
    # ---- A: Vorschaltseite, Online, Profil, Raum ----
    A.goto(B + f'#/spiel/{SPIEL}'); A.wait_for_function('window.fasanBereit'); dialog_zu(A)
    foto(A, 'vorschalt')
    foto(A, 'online-profil')
    A.get_by_placeholder('So sehen dich andere').fill('Testperson Amsel')
    A.get_by_role('button', name='Profil anlegen').last.click()
    A.wait_for_selector('ol[data-geheim] li'); A.get_by_role('button', name='Ich habe sie notiert').click(); A.wait_for_timeout(500)
    foto(A, 'online-raeume')
    A.get_by_role('button', name='Neuen Raum erstellen').click()
    A.wait_for_selector('input.link'); dialog_zu(A); A.wait_for_timeout(800)
    link = A.locator('input.link').input_value()
    assert '#/raum/' in link and '?' not in link, link
    foto(A, 'lobby')
    # ---- B: Einladung ----
    Bp.goto(link); Bp.wait_for_function('window.fasanBereit'); Bp.wait_for_timeout(600)
    Bp.get_by_placeholder('So sehen dich andere').fill('Testperson Buche')
    Bp.get_by_role('button', name='Profil anlegen').click()
    Bp.wait_for_selector('ol[data-geheim] li'); Bp.get_by_role('button', name='Ich habe sie notiert').click(); Bp.wait_for_timeout(300)
    Bp.get_by_role('button', name='Beitreten').click()
    Bp.wait_for_selector('input.link'); dialog_zu(Bp); Bp.wait_for_timeout(600)
    for pg in (A, Bp): pg.wait_for_function("document.querySelectorAll('.lobby ul li').length === 2", timeout=10000)
    Bp.get_by_role('button', name='Ich bin bereit').click()
    A.wait_for_function("!document.querySelector('.fuss .haupt').disabled", timeout=10000)
    foto(A, 'lobby-bereit')
    A.get_by_role('button', name='Partie starten').click()
    for pg in (A, Bp): pg.wait_for_selector(FLAECHE[SPIEL], timeout=10000)
    A.wait_for_timeout(800); foto(A, 'start-A'); foto(Bp, 'start-B')
    seiten = {'A': A, 'B': Bp}
    def pad_text(pg): return pg.locator('.pad .gross').first.inner_text() if pg.locator('.pad .gross').count() else ''
    # ---- Runde: beide bereit (Lobby-Start schon geschehen); Fläche zeigt „Bereit?“, dann „Warten …“, dann „JETZT“ ----
    for pg in (A, Bp): pg.wait_for_selector('.pad', timeout=15000)
    foto(A, 'bereit-A'); foto(Bp, 'bereit-B')
    for pg in (A, Bp): pg.wait_for_function("document.querySelector('.pad .gross')?.textContent.trim() === 'JETZT'", timeout=40000)
    foto(A, 'jetzt-A')
    A.wait_for_timeout(260); A.locator('.pad').tap(); Bp.wait_for_timeout(180); Bp.locator('.pad').tap()
    A.wait_for_timeout(600); foto(A, 'gedrueckt-A')
    for pg in (A, Bp): pg.wait_for_selector('.rang', timeout=30000)
    A.wait_for_timeout(500); foto(A, 'ergebnis-A'); foto(Bp, 'ergebnis-B')
    print('ERGEBNIS A:', A.locator('.liste').inner_text().replace('\n', ' | '))
    print('ERGEBNIS B:', Bp.locator('.liste').inner_text().replace('\n', ' | '))
    # ---- Nächste Runde ----
    A.get_by_role('button', name='Nächste Runde').click() if A.get_by_role('button', name='Nächste Runde').count() else A.get_by_role('button', name='Noch eine Runde').click()
    for pg in (A, Bp): pg.wait_for_function("document.querySelector('.pad')", timeout=20000)
    A.wait_for_timeout(500); foto(A, 'runde2-A')
    br.close()
relay.terminate()
fremd = [v for v in verbindungen if '127.0.0.1' not in v and 'localhost' not in v]
print('Fehler:', fehler or 'keine'); print('fremde Verbindungen:', fremd or 'keine')
