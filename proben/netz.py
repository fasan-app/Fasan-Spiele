# Online-Prüfung: zwei Browserkontexte spielen Mühle über den lokalen Relay (127.0.0.1:7777), nie über fremde Relays.
# python3 proben/netz.py <chromium|firefox> <hell|dunkel> [ausgabe-ordner]
# Voraussetzung: npx vite preview --host 127.0.0.1 --port 4173 läuft. Das lokale Relay startet das Skript selbst.
import sys, re, subprocess, time
from playwright.sync_api import sync_playwright
BR, HELL = sys.argv[1], sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else '/home/claude/proben/bilder'
B = 'http://127.0.0.1:4173/Fasan-Spiele/'
RELAY = 'ws://127.0.0.1:7777'
# Schutz: jede Verbindung zu etwas anderem als 127.0.0.1/localhost wirft sofort (Beschluss 02.11.), Relays nur lokal
INIT = """
(() => {
  const lokal = (u) => { try { const h = new URL(u, location.href).hostname; return h === '127.0.0.1' || h === 'localhost'; } catch { return false; } };
  const W = window.WebSocket;
  window.WebSocket = class extends W { constructor(u, p) { if (!lokal(u)) throw new Error('fremd: ' + u); super(u, p); } };
  const F = window.fetch;
  window.fetch = (u, i) => (lokal(typeof u === 'string' ? u : u.url) ? F(u, i) : Promise.reject(new Error('fremd')));
  window.__fasanNetz = { relays: ['%s'] };
  window.__fasanTest = { hell: '%s', weniger: true };
})();
""" % (RELAY, HELL)
# Punkte der Mühle (PUNKTE in src/spiele/muehle/regeln.ts): Ring k, 8 Punkte; Koordinaten (x,y) in 0..6
def punkte():
    out = []
    for r in range(3):
        a, b = r, 6 - r; m = 3
        out += [(a, a), (m, a), (b, a), (b, m), (b, b), (m, b), (a, b), (a, m)]
    return out
P = punkte()

def klick(pg, i):
    box = pg.locator('svg.muehle').bounding_box()
    sc = min(box['width'] / 700, box['height'] / 868)
    x = box['x'] + (box['width'] - 700 * sc) / 2 + (P[i][0] * 100 + 50) * sc
    y = box['y'] + (box['height'] - 868 * sc) / 2 + (P[i][1] * 100 + 50 + 84) * sc
    pg.mouse.click(x, y)

RELAY_PROZESS = ['node', '/home/claude/agent-netzui/proben/relay-lokal.mjs', '7777']
relay = subprocess.Popen(RELAY_PROZESS, stdout=subprocess.DEVNULL); time.sleep(1)
with sync_playwright() as pw:
    typ = pw.chromium if BR == 'chromium' else pw.firefox
    kw = {'executable_path': '/usr/bin/google-chrome'} if BR == 'chromium' else {}
    br = typ.launch(**kw)
    fehler = []; verbindungen = []
    def seite(name):
        ctx = br.new_context(viewport={'width': 393, 'height': 851}, device_scale_factor=2, has_touch=(BR == 'chromium'), permissions=['clipboard-read', 'clipboard-write'] if BR == 'chromium' else [])
        ctx.add_init_script(INIT)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: fehler.append(name + ': ' + str(e)[:200]))
        pg.on('console', lambda m: m.type == 'error' and fehler.append(name + ': ' + m.text[:200]))
        pg.on('websocket', lambda ws: verbindungen.append(ws.url))
        return ctx, pg
    ca, A = seite('A'); cb, Bp = seite('B')
    def zu(pg):
        pg.wait_for_timeout(500)
        if pg.locator('dialog[open]').count(): pg.click('dialog[open] .fuss button'); pg.wait_for_timeout(300)
    def foto(pg, n): pg.screenshot(path=f'{OUT}/netz-{BR}-{HELL}-{n}.png')
    # ---- A: Profil anlegen, Raum erstellen ----
    A.goto(B + '#/spiel/muehle'); A.wait_for_function('window.fasanBereit'); A.wait_for_timeout(500)
    if A.locator('dialog[open]').count(): A.click('dialog[open] .fuss button'); A.wait_for_timeout(300)
    foto(A, '01-vorschalt')
    A.get_by_role('radio', name='Online').click(); A.wait_for_timeout(400)
    foto(A, '02-online-profil')
    A.get_by_placeholder('So sehen dich andere').fill('Testperson Amsel')
    A.get_by_role('button', name='Profil anlegen').last.click()
    A.wait_for_selector('ol[data-geheim] li'); A.wait_for_timeout(300)
    assert A.locator('ol[data-geheim] li').count() == 12
    foto(A, '03-woerter')
    A.get_by_role('button', name='Ich habe sie notiert').click(); A.wait_for_timeout(500)
    foto(A, '04-online-raeume')
    A.get_by_role('button', name='Neuen Raum erstellen').click()
    A.wait_for_selector('input.link'); zu(A); A.wait_for_timeout(1000)
    link = A.locator('input.link').input_value()
    assert '#/raum/' in link and '?' not in link, link
    foto(A, '05-lobby-allein')
    # ---- B: Einladung öffnen ----
    Bp.goto(link); Bp.wait_for_function('window.fasanBereit'); Bp.wait_for_timeout(800)
    foto(Bp, '06-einladung-profil')
    Bp.get_by_placeholder('So sehen dich andere').fill('Testperson Buche')
    Bp.get_by_role('button', name='Profil anlegen').click()
    Bp.wait_for_selector('ol[data-geheim] li'); Bp.get_by_role('button', name='Ich habe sie notiert').click(); Bp.wait_for_timeout(400)
    foto(Bp, '07-einladung-frage')
    Bp.get_by_role('button', name='Beitreten').click()
    Bp.wait_for_selector('input.link'); zu(Bp); Bp.wait_for_timeout(1000)
    foto(Bp, '08-lobby-B')
    assert Bp.locator('li[data-ich]').count() >= 1
    # beide sehen beide
    for pg in (A, Bp):
        pg.wait_for_function("document.querySelectorAll('.lobby ul li').length === 2", timeout=8000)
    Bp.get_by_role('button', name='Ich bin bereit').click(); Bp.wait_for_timeout(800)
    A.wait_for_function("!document.querySelector('.fuss .haupt').disabled", timeout=8000)
    foto(A, '09-lobby-start-moeglich')
    A.get_by_role('button', name='Partie starten').click()
    for pg in (A, Bp): pg.wait_for_selector('svg.muehle', timeout=8000)
    A.wait_for_timeout(800)
    foto(A, '10-spiel-A'); foto(Bp, '11-spiel-B')
    # ---- sechs Setzzüge, abwechselnd, jeder auf seiner Seite ----
    plan = {'A': [0, 3, 6], 'B': [9, 12, 15]}; idx = {'A': 0, 'B': 0}
    seiten = {'A': A, 'B': Bp}
    for n in range(6):
        wer = None
        for k in range(100):
            for name, pg in seiten.items():
                if pg.locator('.z1 span').inner_text().startswith('Du bist dran') and idx[name] < 3: wer = name
            if wer: break
            A.wait_for_timeout(100)
        assert wer, f'niemand dran bei Zug {n}'
        klick(seiten[wer], plan[wer][idx[wer]]); idx[wer] += 1
        # der andere sieht den Zug
        ziel = 'B' if wer == 'A' else 'A'
        seiten[ziel].wait_for_function(f"[...document.querySelectorAll('svg.muehle .vorrat')].filter(g => g.getAttribute('opacity') === '1').length === {18 - (n + 1)}", timeout=8000)
        A.wait_for_timeout(300)
        if n == 2: foto(A, '12-mitte-A'); foto(Bp, '13-mitte-B')
    foto(A, '14-nach-6-A'); foto(Bp, '15-nach-6-B')
    # ---- Relay stoppen: „Keine Verbindung“ nach kurzer Frist, Ziehen gesperrt, danach wieder verbunden ----
    relay.terminate(); relay.wait()
    A.wait_for_selector('.status[data-netz="offline"]', timeout=15000); Bp.wait_for_selector('.status[data-netz="offline"]', timeout=15000)
    foto(A, '18-offline-A'); foto(Bp, '19-offline-B')
    am = [pg for pg in (A, Bp) if pg.locator('.z1 span').inner_text().startswith('Du bist dran')]
    if am:
        assert 'Keine Verbindung' in am[0].locator('.z2').inner_text(), am[0].locator('.z2').inner_text()
        vor = am[0].evaluate("[...document.querySelectorAll('svg.muehle .vorrat')].filter(g => g.getAttribute('opacity') === '1').length")
        klick(am[0], 1); am[0].wait_for_timeout(500)
        assert am[0].evaluate("[...document.querySelectorAll('svg.muehle .vorrat')].filter(g => g.getAttribute('opacity') === '1').length") == vor
    relay = subprocess.Popen(RELAY_PROZESS, stdout=subprocess.DEVNULL)
    A.wait_for_selector('.status[data-netz="verbunden"]', timeout=30000); Bp.wait_for_selector('.status[data-netz="verbunden"]', timeout=30000)
    A.wait_for_timeout(500); foto(A, '20-wieder-verbunden-A')
    # ---- Neuladen mitten in der Partie: Stand kommt aus dem Gerät, gleiche Stelle ----
    Bp.reload(); Bp.wait_for_function('window.fasanBereit'); Bp.wait_for_selector('svg.muehle', timeout=8000); Bp.wait_for_timeout(1200)
    foto(Bp, '16-nach-neuladen-B')
    n_vorrat = Bp.evaluate("[...document.querySelectorAll('svg.muehle .vorrat')].filter(g => g.getAttribute('opacity') === '1').length")
    assert n_vorrat == 12, n_vorrat
    # Profil-Seite
    A.goto(B + '#/profil'); A.wait_for_timeout(800); foto(A, '17-profil')
    fremd = [u for u in verbindungen if not (u.startswith('ws://127.0.0.1') or u.startswith('ws://localhost'))]
    fehler = [f for f in fehler if not re.search(r'ERR_CONNECTION_REFUSED|WebSocket connection to|NS_ERROR|Navigated away from page|Firefox kann keine Verbindung', f)]  # erwartet: Relay wird absichtlich gestoppt
    print('Seitenfehler:', fehler); print('Verbindungen:', sorted(set(verbindungen))); assert not fremd, fremd
    br.close(); relay.terminate()
