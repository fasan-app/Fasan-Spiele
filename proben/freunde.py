# Freunde-Prüfung: zwei Browserkontexte (A, B) über das lokale Relay (127.0.0.1:7788), nie fremde Relays. Nur erfundene Namen.
# python3 proben/freunde.py <chromium|firefox> <hell|dunkel> [ausgabe-ordner]
# Voraussetzung: npx vite preview --host 127.0.0.1 --port 4173 läuft (dist/ gebaut). Relay startet das Skript selbst.
import sys, subprocess, time, os
from playwright.sync_api import sync_playwright
BR, HELL = sys.argv[1], sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else '/home/claude/proben/bilder'
os.makedirs(OUT, exist_ok=True)
B = 'http://127.0.0.1:4173/Fasan-Spiele/'
RELAY = 'ws://127.0.0.1:7788'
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
relay = subprocess.Popen(['node', os.path.join(os.path.dirname(__file__), 'relay-lokal.mjs'), '7788'], stdout=subprocess.DEVNULL); time.sleep(1)
fehler = []
try:
    with sync_playwright() as pw:
        typ = pw.chromium if BR == 'chromium' else pw.firefox
        kw = {'executable_path': '/usr/bin/google-chrome'} if BR == 'chromium' else {}
        br = typ.launch(**kw)
        def seite(name):
            ctx = br.new_context(viewport={'width': 393, 'height': 851}, device_scale_factor=2, has_touch=(BR == 'chromium'))
            ctx.add_init_script(INIT)
            pg = ctx.new_page()
            pg.on('pageerror', lambda e: fehler.append(name + ': ' + str(e)[:200]))
            pg.on('console', lambda m: m.type == 'error' and fehler.append(name + ': ' + m.text[:200]))
            return pg
        A, Bp = seite('A'), seite('B')
        def foto(pg, n): pg.screenshot(path=f'{OUT}/freunde-{BR}-{HELL}-{n}.png')
        def profil(pg, name):
            pg.goto(B + '#/profil'); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(500)
            pg.get_by_placeholder('So sehen dich andere').fill(name)
            pg.get_by_role('button', name='Profil anlegen').last.click()
            pg.wait_for_selector('ol[data-geheim] li'); pg.get_by_role('button', name='Ich habe sie notiert').click(); pg.wait_for_timeout(400)
        # leerer Zustand ohne Profil
        A.goto(B + '#/freunde'); A.wait_for_function('window.fasanBereit'); A.wait_for_timeout(600); foto(A, '01-ohne-profil')
        profil(A, 'Testperson Amsel'); profil(Bp, 'Testperson Buche')
        A.goto(B + '#/freunde'); A.wait_for_timeout(800); foto(A, '02-leer')
        Bp.goto(B + '#/freunde'); Bp.wait_for_timeout(800)
        link = Bp.locator('input.link').input_value()
        assert '#/freund/' in link, link
        # A öffnet den Link von B (Weg #/freund/<Code>)
        A.goto(link); A.wait_for_timeout(800); foto(A, '03-code-weg')
        A.get_by_role('button', name='Anfrage senden').click(); A.wait_for_timeout(1200)
        foto(A, '04-angefragt')
        Bp.wait_for_function("document.body.innerText.includes('Testperson Amsel')", timeout=8000); Bp.wait_for_timeout(300); foto(Bp, '05-anfrage-B')
        Bp.get_by_role('button', name='Annehmen').click(); Bp.wait_for_timeout(800); foto(Bp, '06-freund-B')
        A.wait_for_function("document.body.innerText.includes('Testperson Buche')", timeout=8000)
        # Chat A -> B
        A.goto(B + '#/freunde'); A.wait_for_timeout(600); foto(A, '07-liste-A')
        A.get_by_role('link', name='Chat').first.click(); A.wait_for_timeout(500)
        A.get_by_placeholder('Nachricht').fill('Hallo Buche <b>fett</b> https://beispiel.invalid')
        A.get_by_role('button', name='Senden').click(); A.wait_for_timeout(400)
        A.get_by_role('button', name='Gut so!').click(); A.wait_for_timeout(600); foto(A, '08-chat-A')
        Bp.wait_for_function("document.body.innerText.includes('Plakette') || true"); Bp.wait_for_timeout(1200); foto(Bp, '09-liste-B-ungelesen')
        assert Bp.locator('.plak').count() >= 1 or Bp.locator('.neu').count() >= 1
        Bp.get_by_role('link', name='Chat, 2 neu').click(); Bp.wait_for_timeout(600); foto(Bp, '10-chat-B')
        assert Bp.locator('.blase', has_text='<b>fett</b>').count() == 1       # als Text, nicht als HTML
        assert Bp.locator('.blase b, .blase a').count() == 0
        Bp.get_by_role('button', name='Mehr zu diesem Freund').click(); Bp.wait_for_timeout(300); foto(Bp, '11-menue-B')
        Bp.get_by_role('menuitem', name='Melden').click(); Bp.wait_for_timeout(300); foto(Bp, '12-melden-B')
        Bp.get_by_role('button', name='Meldung speichern').click(); Bp.wait_for_timeout(300); foto(Bp, '13-gemeldet-B')
        Bp.get_by_role('button', name='Auch blockieren').click(); Bp.wait_for_timeout(600)
        Bp.goto(B + '#/freunde/block'); Bp.wait_for_timeout(600); foto(Bp, '14-blockliste-B')
        # blockiert: A schreibt weiter, B sieht nichts
        A.get_by_placeholder('Nachricht').fill('Bist du da?'); A.get_by_role('button', name='Senden').click(); A.wait_for_timeout(1500)
        Bp.goto(B + '#/freunde'); Bp.wait_for_timeout(800); foto(Bp, '15-B-nach-block')
        assert Bp.locator('.plak').count() == 0
        # Spielen-Weg
        A.goto(B + '#/freunde'); A.wait_for_timeout(500)
        A.get_by_role('link', name='Spielen').first.click(); A.wait_for_timeout(500); foto(A, '16-spielen')
        A.get_by_role('button', name='Mühle').click(); A.wait_for_timeout(1500); foto(A, '17-raum')
        assert '#/online/' in A.url
        # Start- und Menüeinstieg
        A.goto(B + '#/'); A.wait_for_timeout(800); foto(A, '18-start')
        br.close()
finally:
    relay.terminate()
print('FEHLER:', fehler if fehler else 'keine')
