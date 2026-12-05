# Stabilitätsprobe für ALLE Wege: pro Weg Seitenfehler, Nachrutschen beim Laden (Lagebahn je Bild), waagerechter Überlauf, `fixed`-Leisten am unteren
# Rand, `mask-image`/`backdrop-filter`, Vollbild-Knopf, Seite scrollt im Spiel nie; dazu Dichte (Ziele < 40 px, Schrift < 14 px, Abstände).
# Aufruf: FASAN_BROWSER=chromium|firefox python3 proben/wege.py [hell|dunkel] [stil] [weg ...]   Fotos nach /tmp/stabil/
import sys, os, json, re
from playwright.sync_api import sync_playwright
import lib
HELL = sys.argv[1] if len(sys.argv) > 1 else 'hell'
STIL = sys.argv[2] if len(sys.argv) > 2 else 'ruhe'
WEGE = sys.argv[3:]
OUT = '/tmp/stabil'; os.makedirs(OUT, exist_ok=True)
SPIELE = lib.katalog_ids()

# Lagebahn: ab dem ersten Bild jedes Bild alle sichtbaren Elemente messen; meldet Elemente, die sich nach ihrem ersten Auftreten verschieben oder in der Breite ändern (reines Wachsen in der Höhe schiebt nur die Folgeelemente, die dann selbst auftauchen).
BAHN = """
(() => {
  const ids = new WeakMap(); let n = 0; const vor = new Map(); const spruenge = []; let bild = 0; window.__bahnAn = true;
  const cl = (e) => (e && typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '');
  const name = (e) => (e.parentElement ? e.parentElement.tagName.toLowerCase() + cl(e.parentElement) + '>' : '') + e.tagName.toLowerCase() + cl(e) + ':' + (e.textContent || '').trim().slice(0, 14);
  function tick() {
    if (window.__bahnAn && document.body) {
      let k = 0;
      for (const e of document.body.querySelectorAll('*')) {
        if (++k > 900) break;
        if (e.closest('svg') && e.tagName !== 'svg') continue;
        if (e.closest('dialog')) continue;
        const r = e.getBoundingClientRect(); if (!r.width && !r.height) continue;
        const cs = getComputedStyle(e); if (cs.position === 'fixed' && e.tagName === 'CANVAS') continue;
        let id = ids.get(e); if (!id) { id = ++n; ids.set(e, id); }
        const a = vor.get(id), neu = [r.left, r.top, r.width, r.height];
        if (a && e.parentElement !== document.body && (Math.abs(a[0] - neu[0]) > .6 || Math.abs(a[1] - neu[1]) > .6 || Math.abs(a[2] - neu[2]) > .6)) spruenge.push([bild, name(e), a.map(Math.round).join(','), neu.map(Math.round).join(',')]);
        vor.set(id, neu);
      }
      bild++;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick); window.__spruenge = spruenge;
})();
"""
PRUEFE = """
() => {
  const sicht = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0; };
  const alle = [...document.body.querySelectorAll('*')].filter(sicht);
  const name = (e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '') + ':' + ((e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 16));
  const H = innerHeight, B = innerWidth;
  const fest = alle.filter((e) => getComputedStyle(e).position === 'fixed' && e.tagName !== 'CANVAS' && e.getBoundingClientRect().bottom >= H - 2 && e.getBoundingClientRect().height < H - 2).map(name);
  const maske = alle.filter((e) => { const c = getComputedStyle(e); return (c.maskImage && c.maskImage !== 'none') || (c.webkitMaskImage && c.webkitMaskImage !== 'none') || (c.backdropFilter && c.backdropFilter !== 'none'); }).map(name);
  const ziele = alle.filter((e) => e.matches('button, a[href], input:not([type=hidden]), select, textarea, [role=radio], [role=checkbox], [role=button], [role=tab], summary') && getComputedStyle(e).display !== 'inline')
    .filter((e) => { const r = (e.closest('label') || e).getBoundingClientRect(); return (r.height < 39.5 || r.width < 39.5) && !e.closest('[inert]') && !e.closest('svg'); })
    .map((e) => name(e) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
  const schriften = {}; const klein = [];
  for (const e of alle) { if (![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue; if (e.closest('svg') || e.closest('[inert]')) continue;
    const f = parseFloat(getComputedStyle(e).fontSize); schriften[f] = (schriften[f] || 0) + 1; if (f < 13.5) klein.push(name(e) + ' ' + f); }
  const luecken = {}; const wild = [];
  for (const p of alle) { const kids = [...p.children].filter((c) => sicht(c) && !['absolute', 'fixed'].includes(getComputedStyle(c).position)); if (kids.length < 2) continue;
    const cs = getComputedStyle(p); if (cs.display.includes('flex') && cs.flexDirection.startsWith('row')) continue; if (cs.display.includes('grid') && cs.gridTemplateColumns.split(' ').length > 1) continue;
    for (let i = 1; i < kids.length; i++) { const a = kids[i - 1].getBoundingClientRect(), b = kids[i].getBoundingClientRect(); const d = Math.round((b.top - a.bottom) * 2) / 2; if (d < 0 || b.top < a.top || getComputedStyle(kids[i]).position === 'sticky' || kids[i].matches('svg, svg *')) continue; luecken[d] = (luecken[d] || 0) + 1;
      if (![0, 2, 4, 8, 12, 16, 24, 32, 48].includes(d)) wild.push(name(kids[i - 1]) + ' -> ' + name(kids[i]) + ' ' + d); } }
  return { fest, maske, ziele, schriften, klein, luecken, wild: wild.slice(0, 12),
    ueberlauf: document.documentElement.scrollWidth - document.documentElement.clientWidth, seiteScrollt: document.scrollingElement.scrollHeight - innerHeight,
    imSpiel: document.documentElement.classList.contains('im-spiel'), vollbild: !!document.querySelector('button[aria-label*="Vollbild"], button[aria-label*="ullscreen"]'), fsMoeglich: document.fullscreenEnabled === true,
    rahmenScrollt: (() => { const r = document.querySelector('.rahmen'); return r ? r.scrollHeight - r.clientHeight : null; })() };
}
"""
def pruefe_weg(br, weg, relay=False, vorher=None, name=None):
    ctx = lib.kontext(br, (lib.test_init(stil=STIL, hell=HELL, weniger=True) + ';window.__fasanNetz={relays:["%s"]};' % lib.RELAY) + BAHN)
    pg = ctx.new_page(); fehler = []
    pg.on('pageerror', lambda e: fehler.append(str(e)[:160]))
    pg.on('console', lambda m: m.type == 'error' and fehler.append(m.text[:160]))
    if vorher: vorher(pg)
    pg.goto(lib.BASIS + weg); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(1800)
    pg.evaluate("window.__bahnAn=false")
    spr = pg.evaluate("window.__spruenge.filter(s=>s[0]>=0)")
    if pg.locator('dialog[open]').count():
        pg.screenshot(path=f'{OUT}/{lib.BROWSER}-{name or weg.replace("/", "_")}-anleitung-{HELL}.png'); pg.evaluate("document.querySelector('dialog[open]').close()"); pg.wait_for_timeout(200)
    e = pg.evaluate(PRUEFE)
    pg.screenshot(path=f'{OUT}/{lib.BROWSER}-{name or weg.replace("/", "_").replace("#", "")}-{HELL}.png')
    ctx.close()
    return e, spr, fehler

def melden(name, e, spr, fehler, spiel=False):
    probleme = []
    if e['ueberlauf'] > 0: probleme.append(f"Überlauf waagerecht {e['ueberlauf']}")
    if spiel and e['seiteScrollt'] > 1: probleme.append(f"Seite scrollt im Spiel ({e['seiteScrollt']})")
    if spiel and e['rahmenScrollt'] and e['rahmenScrollt'] > 1: probleme.append(f"Rahmen scrollt (Vorschaltseite länger als Bildschirm: {e['rahmenScrollt']})")
    if e['fest']: probleme.append('fixed unten: ' + '; '.join(e['fest']))
    if e['maske']: probleme.append('Maske/Unschärfe: ' + '; '.join(e['maske']))
    if e['fsMoeglich'] and not e['vollbild']: probleme.append('KEIN Vollbild-Knopf')
    if e['ziele']: probleme.append('Ziele <40: ' + '; '.join(e['ziele'][:8]))
    if e['klein']: probleme.append('Schrift <13,5: ' + '; '.join(e['klein'][:8]))
    if e['wild']: probleme.append('Abstände: ' + '; '.join(e['wild'][:6]))
    if spr: probleme.append(f'Nachrutschen {len(spr)}: ' + '; '.join(f'b{s[0]} {s[1]} {s[2]}->{s[3]}' for s in spr[:5]))
    if fehler: probleme.append('Fehler: ' + '; '.join(fehler[:3]))
    print(('OK   ' if not probleme else 'BEFUND') + ' ' + name)
    for p in probleme: print('      ' + p)
    return probleme

def raum_anlegen(br):
    """Profil und Raum gegen das lokale Relay anlegen; gibt (Link, Raumtag) zurück. Nur erfundene Namen, nur 127.0.0.1."""
    ctx = lib.kontext(br, lib.test_init(stil=STIL, hell=HELL, weniger=True) + ';window.__fasanNetz={relays:["%s"]};' % lib.RELAY)
    A = ctx.new_page(); lib.bereit(A, '#/spiel/muehle', 700)
    A.get_by_role('radio', name='Online').click(); A.wait_for_timeout(300)
    A.get_by_placeholder('So sehen dich andere').fill('Testperson Amsel'); A.get_by_role('button', name='Profil anlegen').last.click()
    A.wait_for_selector('ol[data-geheim] li'); A.get_by_role('button', name='Ich habe sie notiert').click(); A.wait_for_timeout(400)
    A.get_by_role('button', name='Neuen Raum erstellen').click(); A.wait_for_selector('input.link'); A.wait_for_timeout(600)
    link = A.locator('input.link').input_value(); tag = A.url.split('#/online/')[1] if '#/online/' in A.url else None
    return ctx, A, link, tag

with sync_playwright() as pw:
    br = lib.starten(pw)
    haupt = ['#/', '#/sammlung/alle', '#/sammlung/gemeinsam', '#/suche', '#/freunde', '#/ranglisten', '#/statistik', '#/einstellungen', '#/profil', '#/raum/ungueltig', '#/online/ungueltig']
    gesamt = 0
    liste = [(w, False) for w in haupt] + [('#/spiel/' + s, True) for s in SPIELE]
    if WEGE: liste = [(w, w.startswith('#/spiel/')) for w in WEGE]
    for weg, spiel in liste:
        try:
            e, spr, fehler = pruefe_weg(br, weg)
            gesamt += len(melden(weg, e, spr, fehler, spiel))
        except Exception as ex:
            print('FEHLER', weg, str(ex)[:150]); gesamt += 1
    if not WEGE:
        relay = lib.relay_starten()
        try:
            ctxA, A, link, tag = raum_anlegen(br)
            for name, url, spiel in [('lobby (online)', A.url, True), ('einladung (#/raum)', link, False)]:
                ctx = lib.kontext(br, (lib.test_init(stil=STIL, hell=HELL, weniger=True) + ';window.__fasanNetz={relays:["%s"]};' % lib.RELAY) + BAHN)
                pg = ctx.new_page(); fehler = []; pg.on('pageerror', lambda e: fehler.append(str(e)[:160]))
                pg.goto(url); pg.wait_for_function('window.fasanBereit'); pg.wait_for_timeout(1800); pg.evaluate("window.__bahnAn=false")
                spr = pg.evaluate("window.__spruenge")
                e = pg.evaluate(PRUEFE); pg.screenshot(path=f'{OUT}/{lib.BROWSER}-{name.split()[0]}-{HELL}.png')
                gesamt += len(melden(name, e, spr, fehler, spiel)); ctx.close()
            A.screenshot(path=f'{OUT}/{lib.BROWSER}-lobby-A-{HELL}.png')
            e = A.evaluate(PRUEFE); gesamt += len(melden('lobby (A, eigener Kontext)', e, [], [], True))
        finally:
            relay.terminate()
    print('Befunde gesamt:', gesamt, lib.BROWSER, HELL, STIL)
    br.close()
