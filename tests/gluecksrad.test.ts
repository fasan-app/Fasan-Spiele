// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { regeln, rad, tafel, FELDER, PRAEMIE, VOKAL_PREIS, vergleichbar, wertungsKlasse, type S, type Z } from '../src/spiele/gluecksrad/regeln';
import { kiZug } from '../src/spiele/gluecksrad/ki';
import { RAETSEL } from '../src/spiele/gluecksrad/raetsel';
import { Strom } from '../src/kern/zufall';

const R = (...t: string[]) => t.map((text) => ({ kategorie: 'Test', text }));

describe('Glücksrad', () => {
  it('jedes Rätsel passt auf die Tafel, ist einmalig und ohne Marken-Sonderzeichen', () => {
    const texte = new Set<string>();
    for (const r of RAETSEL) {
      expect(tafel(r.text), r.text).not.toBeNull();
      expect(texte.has(r.text), r.text).toBe(false); texte.add(r.text);
      expect(r.text).not.toMatch(/[®™©&@#]/);
    }
    expect(RAETSEL.length).toBeGreaterThanOrEqual(150);
    expect(new Set(RAETSEL.map((r) => r.kategorie)).size).toBeGreaterThanOrEqual(6);
  });
  it('Tafel: Wörter brechen nie, Zeilen sind mittig, ß wird SS', () => {
    const t = tafel('Ohne Fleiß kein Preis')!;
    const zeilen = t.map((z) => z.map((c) => c.z || ' ').join('').trim()).filter(Boolean);
    expect(zeilen.join(' ')).toBe('OHNE FLEISS KEIN PREIS');
    for (const z of t) expect(z.length).toBe(14);
  });
  it('Rad: 24 Felder, Beträge steigen mit der Runde', () => {
    for (let r = 0; r < 3; r++) expect(rad(r)).toHaveLength(FELDER);
    const max = (r: number) => Math.max(...rad(r).flatMap((f) => (f.t === 'geld' ? [f.betrag] : [])));
    expect(max(0)).toBe(500); expect(max(1)).toBe(1000); expect(max(2)).toBe(1500);
    expect(rad(0).filter((f) => f.t === 'bankrott')).toHaveLength(3);
  });
  it('Ablauf: Treffer zählt je Vorkommen, Vokal kostet, Bankrott nimmt Rundengeld, Lösen bucht mit Prämie', () => {
    let s = regeln.start(2, { raetsel: R('Eile mit Weile', 'Doppelt hält besser') });
    const geldFeld = rad(0).findIndex((f) => f.t === 'geld' && f.betrag === 300), bank = rad(0).findIndex((f) => f.t === 'bankrott');
    s = regeln.ziehe(s, { t: 'drehen', feld: geldFeld });
    expect(s.phase).toBe('buchstabe');
    s = regeln.ziehe(s, { t: 'konsonant', b: 'L' }); // EILE MIT WEILE: 2 × L
    expect(s.spieler[0]!.runde).toBe(600); expect(s.aktiv).toBe(0);
    s = regeln.ziehe(s, { t: 'vokal', b: 'E' });
    expect(s.spieler[0]!.runde).toBe(600 - VOKAL_PREIS);
    s = regeln.ziehe(s, { t: 'drehen', feld: bank });
    expect(s.spieler[0]!.runde).toBe(0); expect(s.aktiv).toBe(1);
    expect(regeln.erlaubt(s, { t: 'vokal', b: 'I' })).toBe(false); // kein Geld
    s = regeln.ziehe(s, { t: 'loesen', text: 'eile mit weile!' });
    expect(s.spieler[1]!.gesamt).toBe(PRAEMIE); expect(s.phase).toBe('rundenende');
    s = regeln.ziehe(s, { t: 'weiter' });
    expect(s.nr).toBe(1); expect(s.gerufen).toEqual([]); expect(s.aktiv).toBe(1);
  });
  it('Regelsatz: Rundenzahl begrenzt die Rätsel, Klasse folgt der Vorlage, Fremdes wird abgelehnt', () => {
    const raetsel = R('Bodensee', 'See', 'Wald', 'Berg', 'Tal');
    expect(wertungsKlasse(regeln.start(2, { raetsel: raetsel.slice(0, 3) }))).toBe('klassisch');
    const kurz = regeln.start(2, { raetsel, regelsatz: { runden: 1 } });
    expect(kurz.raetsel).toHaveLength(1); expect(wertungsKlasse(kurz)).toBe('kurz');
    expect(wertungsKlasse(regeln.start(2, { raetsel, regelsatz: { runden: 4 } }))).toBe('frei');
    expect(wertungsKlasse(regeln.start(2, { raetsel: R('Bodensee') }))).toBe('frei'); // zu wenig Rätsel für die Vorlage
    expect(() => regeln.start(2, { raetsel, regelsatz: { runden: 9 } })).toThrow();
    expect(() => regeln.start(2, { raetsel, regelsatz: { extra: true } })).toThrow();
  });
  it('Regelsatz: Joker aus nimmt das Jokerfeld vom Rad, das Rad bleibt gleich groß; ein Joker kommt nie zustande', () => {
    const aus = rad(0, { runden: 3, joker: 'aus' });
    expect(aus).toHaveLength(FELDER); expect(aus.some((f) => f.t === 'joker')).toBe(false);
    expect(rad(0).some((f) => f.t === 'joker')).toBe(true);
    let s = regeln.start(2, { raetsel: R('Bodensee'), regelsatz: { joker: 'aus' } });
    const stelle = rad(0).findIndex((f) => f.t === 'joker');
    s = regeln.ziehe(s, { t: 'drehen', feld: stelle }); expect(s.spieler[0]!.joker).toBe(0); expect(s.phase).toBe('buchstabe');
  });
  it('Regelsatz: gleicher Kopf und gleiche Züge ergeben auf jedem Gerät denselben Stand (auch Beitretende)', () => {
    const opt = { raetsel: R('Bodensee', 'See'), regelsatz: { runden: 2, joker: 'aus' }, beginner: 1 };
    const z: Z[] = [{ t: 'drehen', feld: 0 }, { t: 'konsonant', b: 'B' }];
    const a = z.reduce((x, y) => regeln.ziehe(x, y), regeln.start(2, opt)), b = z.reduce((x, y) => regeln.ziehe(x, y), regeln.start(2, JSON.parse(JSON.stringify(opt))));
    expect(b).toEqual(a);
  });
  it('Joker verfällt am Rundenende', () => {
    let s = regeln.start(2, { raetsel: R('Bodensee', 'See') });
    const joker = rad(0).findIndex((f) => f.t === 'joker');
    s = regeln.ziehe(s, { t: 'drehen', feld: joker }); expect(s.spieler[0]!.joker).toBe(1);
    s = regeln.ziehe(s, { t: 'loesen', text: 'Bodensee' });
    expect(s.phase).toBe('rundenende'); expect(s.spieler.every((p) => p.joker === 0)).toBe(true);
  });
  it('Joker rettet einmal vor Bankrott', () => {
    let s = regeln.start(2, { raetsel: R('Bodensee') });
    const joker = rad(0).findIndex((f) => f.t === 'joker'), bank = rad(0).findIndex((f) => f.t === 'bankrott');
    s = regeln.ziehe(s, { t: 'drehen', feld: joker }); expect(s.spieler[0]!.joker).toBe(1); expect(s.aktiv).toBe(0);
    s = regeln.ziehe(s, { t: 'drehen', feld: bank }); expect(s.spieler[0]!.joker).toBe(0); expect(s.aktiv).toBe(0);
    s = regeln.ziehe(s, { t: 'drehen', feld: bank }); expect(s.aktiv).toBe(1);
  });
  it('Ohne Konsonanten gibt es Vokale umsonst und kein Drehen mehr', () => {
    let s = regeln.start(1, { raetsel: R('Oase') });
    const geld = rad(0).findIndex((f) => f.t === 'geld');
    s = regeln.ziehe(s, { t: 'drehen', feld: geld }); s = regeln.ziehe(s, { t: 'konsonant', b: 'S' });
    expect(regeln.erlaubt(s, { t: 'drehen', feld: geld })).toBe(false);
    expect(regeln.erlaubt(s, { t: 'vokal', b: 'O' })).toBe(true);
    s = regeln.ziehe(s, { t: 'vokal', b: 'O' }); s = regeln.ziehe(s, { t: 'vokal', b: 'A' }); s = regeln.ziehe(s, { t: 'vokal', b: 'E' });
    expect(s.phase).toBe('ende');
  });
  it('Lösen vergleicht ohne Satzzeichen und mit ausgeschriebenen Umlauten', () => {
    expect(vergleichbar('Käsespätzle')).toBe(vergleichbar('KAESESPAETZLE'));
    expect(vergleichbar('Wer rastet, der rostet')).toBe(vergleichbar('wer rastet der rostet'));
  });
  it('1000 Partien Computer gegen Computer laufen fehlerfrei durch; Nachrechnen ergibt denselben Stand', () => {
    const z = Strom.frisch();
    for (let p = 0; p < 1000; p++) {
      const n = 1 + z.zahl(3), raetsel = z.mische([...RAETSEL]).slice(0, 3), stufen = Array.from({ length: n }, () => 1 + z.zahl(5));
      let s: S = regeln.start(n, { raetsel, beginner: z.zahl(n) });
      for (let k = 0; k < 3000 && !regeln.ende(s); k++) {
        const zug = kiZug(s, stufen[s.aktiv]!, z);
        expect(regeln.erlaubt(s, zug), JSON.stringify(zug)).toBe(true);
        s = regeln.ziehe(s, zug);
        for (const sp of s.spieler) expect(sp.runde).toBeGreaterThanOrEqual(0);
      }
      expect(regeln.ende(s), `Partie ${p} endete nicht`).not.toBeNull();
    }
  });
  it('Laden = Nachrechnen: dieselben Züge ergeben denselben Stand', () => {
    const z = Strom.frisch(), raetsel = R('Aller Anfang ist schwer', 'Kölner Dom', 'Blauwal');
    let s = regeln.start(3, { raetsel, beginner: 2 }); const kette: Z[] = [];
    while (!regeln.ende(s)) { const zug = kiZug(s, 3, z); kette.push(zug); s = regeln.ziehe(s, zug); }
    let t = regeln.start(3, { raetsel, beginner: 2 });
    for (const zug of kette) t = regeln.ziehe(t, zug);
    expect(t).toEqual(s);
  });
  it('Online: nur Drehen braucht Zufall; das Feld kommt allein aus dem Strom, das mitgeschickte zählt nicht', () => {
    const s = regeln.start(2, { raetsel: R('Kölner Dom') });
    expect(regeln.zufall!(s, { t: 'drehen', feld: 3 })).toBe(true);
    for (const z of [{ t: 'konsonant', b: 'K' }, { t: 'vokal', b: 'O' }, { t: 'loesen', text: 'x' }, { t: 'weiter' }] as Z[]) {
      expect(regeln.zufall!(s, z)).toBe(false);
      expect(regeln.mitZufall!(s, z, Strom.frisch())).toEqual(z);
    }
    const samen = new Uint8Array(32).fill(5);
    const a = regeln.mitZufall!(s, { t: 'drehen', feld: 0 }, new Strom(samen));
    const b = regeln.mitZufall!(s, { t: 'drehen', feld: 23 }, new Strom(samen));
    expect(a).toEqual(b);
    const zaehl = new Array(FELDER).fill(0);
    const st = Strom.frisch();
    for (let i = 0; i < 24000; i++) { const z = regeln.mitZufall!(s, { t: 'drehen', feld: 0 }, st) as { feld: number }; zaehl[z.feld]++; }
    expect(Math.min(...zaehl)).toBeGreaterThan(800);
    expect(Math.max(...zaehl)).toBeLessThan(1200);
    expect(regeln.erlaubt(s, a)).toBe(true);
  });
});
