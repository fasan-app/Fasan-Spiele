# Online-Prüfung je Spiel (A33): zwei Browserkontexte (Handy 393×851) spielen über das lokale Relay, nie über fremde Relays.
# python3 proben/online.py <spiel> <chromium|firefox> <hell|dunkel> [ausgabe-ordner]
# Umgebung: FASAN_BASIS (Standard http://127.0.0.1:4184/Fasan-Spiele/, Vorschau mit --strictPort), FASAN_RELAY_PORT (Standard 7791).
# Ablauf: Vorschaltseite → Online → Profil → Raum erstellen (A); Einladung öffnen → Profil → Beitreten → bereit (B); Start; Züge des
# Spiels; B lädt neu; Relay weg (offline, Ziehen gesperrt) und wieder da; weiter bis zum Ende; Noch eine Runde. Bildschirmfotos.
import os, sys, re, subprocess, time, json, pathlib
from playwright.sync_api import sync_playwright
SPIEL, BR, HELL = sys.argv[1], sys.argv[2], sys.argv[3]
OUT = sys.argv[4] if len(sys.argv) > 4 else '/home/claude/proben/online'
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

# ---- Züge je Spiel: zug(pg) macht einen Zug, wenn diese Seite dran ist, und liefert True ----
def vier_zug(pg, n):
    if not z1(pg).startswith('Du bist dran'): return False
    box = pg.locator('svg.brett').bounding_box()
    sc = min(box['width'] / 700, box['height'] / 680)
    x0 = box['x'] + (box['width'] - 700 * sc) / 2; y0 = box['y'] + (box['height'] - 680 * sc) / 2
    voll = pg.evaluate("[...document.querySelectorAll('svg.brett > g[transform] > g')].map(g => g.querySelectorAll('circle[r=\"40\"]').length)")
    frei = [c for c in range(7) if voll[c] < 6] if voll else list(range(7))
    c = frei[n % len(frei)]
    pg.mouse.click(x0 + (c * 100 + 50) * sc, y0 + 300 * sc)
    return True
def sperr_zug(pg, n):
    if not z1(pg).startswith('Du bist dran'): return False
    w = pg.locator('button.wurf')
    if w.count() and w.is_enabled():
        w.click(); return True
    # Ziel wählen: die markierten Ziele liegen als .ziel-Kreise im Brett (Figur ist bei nur einer Wahl schon gewählt)
    ziele = pg.locator('svg.sperr circle.ziel')
    if ziele.count() == 0:
        # Figur wählen: das Haus oder die erste wählbare Figur antippen
        h = pg.locator('svg.sperr circle[stroke-dasharray]')
        if h.count(): bb = h.first.bounding_box(); pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.wait_for_timeout(200)
        else:
            f = pg.locator('svg.sperr g.waehlbar')
            if f.count(): bb = f.first.bounding_box(); pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.wait_for_timeout(200)
        ziele = pg.locator('svg.sperr circle.ziel')
    if ziele.count():
        bb = ziele.nth(ziele.count() - 1).bounding_box(); pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); return True
    frei = pg.locator('svg.sperr circle[r="11"]')
    if frei.count():
        bb = frei.first.bounding_box(); pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); return True
    return False
ZUEGE = {'vier': vier_zug, 'sperrsteine': sperr_zug}
FLAECHE = {'vier': 'svg.brett', 'sperrsteine': 'svg.sperr'}
zug = ZUEGE[SPIEL]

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
    A.get_by_role('radio', name='Online').click(); A.wait_for_timeout(400)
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

    def runde(anzahl, foto_bei=()):
        n = 0; leer = 0
        while n < anzahl:
            if any(pg.locator('.leiste .knopf:not(.leise)').count() and 'Noch eine Runde' in pg.locator('.leiste').inner_text() for pg in (A, Bp)): return 'ende'
            getan = False
            for name, pg in seiten.items():
                if zug(pg, n):
                    getan = True; n += 1; pg.wait_for_timeout(500)
                    if n in foto_bei: foto(A, f'zug{n}-A'); foto(Bp, f'zug{n}-B')
                    break
            if not getan:
                leer += 1; A.wait_for_timeout(150)
                assert leer < 200, 'niemand kann ziehen: ' + z1(A) + ' / ' + z1(Bp)
            else: leer = 0
        return 'weiter'
    runde(6, foto_bei=(1, 4))
    # ---- B lädt neu: der Stand steht sofort wieder da ----
    Bp.reload(); Bp.wait_for_function('window.fasanBereit'); Bp.wait_for_selector(FLAECHE[SPIEL], timeout=10000); Bp.wait_for_timeout(1200)
    foto(Bp, 'nach-neuladen-B')
    # ---- Relay weg: offline, Ziehen gesperrt ----
    relay.terminate(); relay.wait()
    A.wait_for_selector('.status[data-netz="offline"]', timeout=15000); Bp.wait_for_selector('.status[data-netz="offline"]', timeout=15000)
    foto(A, 'offline-A'); foto(Bp, 'offline-B')
    relay = relay_starten()
    A.wait_for_selector('.status[data-netz="verbunden"]', timeout=30000); Bp.wait_for_selector('.status[data-netz="verbunden"]', timeout=30000)
    A.wait_for_timeout(600)
    stand = runde(400)
    for pg in (A, Bp): pg.wait_for_function("document.querySelector('.leiste') && document.querySelector('.leiste').innerText.includes('Noch eine Runde')", timeout=20000)
    A.wait_for_timeout(1500); foto(A, 'ende-A'); foto(Bp, 'ende-B')
    # Lobby aus dem Spiel
    Bp.get_by_role('button', name='Raum', exact=True).click(); Bp.wait_for_timeout(500); foto(Bp, 'lobby-aus-spiel-B')
    Bp.get_by_role('button', name='‹ Zum Spiel').click(); Bp.wait_for_timeout(300)
    # Noch eine Runde
    A.locator('.leiste').get_by_role('button', name='Noch eine Runde').click()
    for pg in (A, Bp): pg.wait_for_function("!document.querySelector('.leiste').innerText.includes('Noch eine Runde')", timeout=10000)
    A.wait_for_timeout(800); foto(A, 'runde2-A')
    fremd = [u for u in verbindungen if not (u.startswith('ws://127.0.0.1') or u.startswith('ws://localhost'))]
    fehler = [f for f in fehler if not re.search(r'ERR_CONNECTION_REFUSED|WebSocket connection to|NS_ERROR|Navigated away from page|Firefox kann keine Verbindung|can.t establish a connection', f)]
    print('Seitenfehler:', fehler); print('Verbindungen:', sorted(set(verbindungen))); assert not fremd, fremd
    br.close()
relay.terminate()
print('fertig', SPIEL, BR, HELL)
