// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { regeln, rad, tafel, FELDER, PRAEMIE, VOKAL_PREIS, vergleichbar, wertungsKlasse, type S, type Z } from '../src/spiele/gluecksrad/regeln';
import { kiZug } from '../src/spiele/gluecksrad/ki';
import { RAETSEL } from '../src/spiele/gluecksrad/raetsel';
import { Strom } from '../src/kern/zufall';
import { bereinige } from '../src/kern/varianten';
import { VARIANTEN, tagessieger, wand } from '../src/spiele/gluecksrad/regeln';
import { FRAGEN, PREISE, AUSGAENGE, KURZE, ERNSTL, BONUS_GEWINN, SUPER_JACKPOT, RISIKO_GEWINN, LOS, KEIN_LOS, losAus, losStrom, begriffe, superSekunden } from '../src/spiele/gluecksrad/zusatz';
import { de } from '../src/texte/de';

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

// ── Sonderfelder und Zusatzrunden (A28): jedes neue Feld ist standardmäßig „aus“ ──
const NEU = ['vokalfeld', 'ueberraschung', 'risiko', 'bonus', 'superspiel'] as const;
const OPTIONEN: Record<string, unknown>[] = [
  { vokalfeld: 'an' }, { ueberraschung: 'an' }, { risiko: 'frage' }, { risiko: 'verdeckt' }, { bonus: 'an' }, { superspiel: 'an' },
  { vokalfeld: 'an', ueberraschung: 'an', risiko: 'frage', bonus: 'an', superspiel: 'an' },
  { vokalfeld: 'an', ueberraschung: 'an', risiko: 'verdeckt', bonus: 'an', superspiel: 'an', joker: 'aus', runden: 2 },
];
const los = (ziel: number, f: (l: string) => number): string => {
  for (let i = 0; i < 5000; i++) { const l = i.toString(16).padStart(32, '0'); if (f(l) === ziel) return l; }
  throw new Error('kein Los gefunden');
};
const feldNr = (art: string, satz: Record<string, unknown>) => rad(0, bereinige(VARIANTEN, satz)).findIndex((f) => f.t === art);
const geldNr = (b = 300) => rad(0).findIndex((f) => f.t === 'geld' && f.betrag === b);
function fuehre(s: S, ...z: Z[]): S { return z.reduce((x, y) => regeln.ziehe(x, y), s); }
const mit = (regelsatz: Record<string, unknown>, ...t: string[]) => regeln.start(2, { raetsel: R(...(t.length ? t : ['Eile mit Weile', 'Bodensee'])), regelsatz });

describe('Glücksrad: Standard bleibt unverändert', () => {
  it('jedes neue Feld steht auf „aus“; ohne Zutun gibt es nur die alten Feldarten und die alten Phasen', () => {
    for (const k of NEU) expect(VARIANTEN.felder[k]!.standard, k).toBe('aus');
    const satz = bereinige(VARIANTEN, undefined);
    for (const k of NEU) expect(satz[k], k).toBe('aus');
    for (let r = 0; r < 5; r++) {
      expect(rad(r, satz)).toEqual(rad(r));
      for (const f of rad(r, satz)) expect(['geld', 'bankrott', 'aussetzen', 'joker']).toContain(f.t);
    }
  });
  it('Rad ohne Zutun hat dieselben 24 Felder wie vorher (Sonderfelder bei 2, 5, 9, 12, 16, 18)', () => {
    expect(rad(0).flatMap((f, i) => (f.t === 'geld' ? [] : [`${i}:${f.t}`])).join(' ')).toBe('2:bankrott 5:aussetzen 9:bankrott 12:joker 16:bankrott 18:aussetzen');
  });
  it('Vorlagen bleiben klassisch, kurz, lang; jedes neue Feld macht die Partie „frei“', () => {
    const raetsel = R('Bodensee', 'See', 'Wald', 'Berg', 'Tal');
    expect(wertungsKlasse(regeln.start(2, { raetsel: raetsel.slice(0, 3) }))).toBe('klassisch');
    expect(wertungsKlasse(regeln.start(2, { raetsel, regelsatz: { runden: 5 } }))).toBe('lang');
    for (const o of OPTIONEN) expect(wertungsKlasse(regeln.start(2, { raetsel: raetsel.slice(0, 3), regelsatz: o })), JSON.stringify(o)).toBe('frei');
  });
  it('Startzustand ohne Optionen: keine Folge, keine Zusatzrunde, keine Preise', () => {
    const s = regeln.start(2, { raetsel: R('Bodensee') });
    expect(s.folge).toEqual([]); expect(s.zus).toBeNull(); expect(s.spieler.every((p) => p.preise.length === 0)).toBe(true);
    const e = fuehre(s, { t: 'loesen', text: 'Bodensee' }); expect(e.phase).toBe('ende');
  });
  it('unbekannte Werte werden abgelehnt', () => {
    expect(() => mit({ risiko: 'ja' })).toThrow(); expect(() => mit({ bonus: true })).toThrow(); expect(() => mit({ superspiel: 'frage' })).toThrow();
  });
});

describe('Glücksrad: Vokal-Feld', () => {
  it('liegt auf dem Rad nur bei „an“, ersetzt einen Betrag, Rad bleibt 24 Felder groß', () => {
    expect(feldNr('vokal', {})).toBe(-1);
    const r = rad(0, bereinige(VARIANTEN, { vokalfeld: 'an' }));
    expect(r).toHaveLength(FELDER); expect(r.filter((f) => f.t === 'vokal')).toHaveLength(1);
  });
  it('gratis Vokal: kostet nichts, Treffer dreht weiter, Fehlschuss gibt weiter, Lösen ist erlaubt', () => {
    const v = feldNr('vokal', { vokalfeld: 'an' });
    let s = mit({ vokalfeld: 'an' }, 'Eile mit Weile');
    s = fuehre(s, { t: 'drehen', feld: v });
    expect(s.phase).toBe('vokalfrei'); expect(s.letzte).toEqual({ art: 'vokalfeld', frei: true });
    expect(regeln.erlaubt(s, { t: 'drehen', feld: 0 })).toBe(false); expect(regeln.erlaubt(s, { t: 'konsonant', b: 'L' })).toBe(false);
    expect(regeln.erlaubt(s, { t: 'loesen', text: 'x' })).toBe(true);
    const treffer = fuehre(s, { t: 'vokal', b: 'E' });
    expect(treffer.spieler[0]!.runde).toBe(0); expect(treffer.aktiv).toBe(0); expect(treffer.phase).toBe('drehen');
    const fehl = fuehre(s, { t: 'vokal', b: 'U' }); expect(fehl.aktiv).toBe(1); expect(fehl.phase).toBe('drehen');
    expect(regeln.erlaubt(treffer, { t: 'vokal', b: 'I' })).toBe(false); // zurück im normalen Zug: ohne Geld kein Vokal
  });
  it('sind alle Vokale genannt, bleibt das Feld ohne Wirkung', () => {
    const v = feldNr('vokal', { vokalfeld: 'an' });
    const s = fuehre(mit({ vokalfeld: 'an' }, 'Pst', 'See'), { t: 'drehen', feld: v });
    expect(s.phase).toBe('drehen'); expect(s.letzte).toEqual({ art: 'vokalfeld', frei: false });
  });
});

describe('Glücksrad: Überraschungspreis', () => {
  it('Preis zählt sofort aufs Konto, geht bei Bankrott nicht verloren, der Spieler dreht weiter', () => {
    const u = feldNr('ueberraschung', { ueberraschung: 'an' }), bank = rad(0).findIndex((f) => f.t === 'bankrott');
    let s = mit({ ueberraschung: 'an' });
    s = fuehre(s, { t: 'drehen', feld: u });
    expect(s.spieler[0]!.gesamt).toBe(PREISE[0]!.wert); expect(s.spieler[0]!.preise).toEqual([0]); expect(s.aktiv).toBe(0); expect(s.phase).toBe('drehen');
    s = fuehre(s, { t: 'drehen', feld: bank });
    expect(s.spieler[0]!.gesamt).toBe(PREISE[0]!.wert); expect(s.aktiv).toBe(1);
    s = fuehre(s, { t: 'drehen', feld: u }); expect(s.spieler[1]!.preise).toEqual([1]); // nächster Preis der Reihe
  });
  it('jeder Preis hat einen deutschen Text', () => { for (const p of PREISE) expect(de[p.text], p.text).toBeTruthy(); });
});

describe('Glücksrad: Risiko', () => {
  const mitGeld = (art: 'frage' | 'verdeckt') => {
    const r = feldNr('risiko', { risiko: art });
    let s = mit({ risiko: art }, 'Eile mit Weile');
    s = fuehre(s, { t: 'drehen', feld: geldNr(300) }, { t: 'konsonant', b: 'L' }); // 600 Rundengeld
    return { s, r };
  };
  it('Frage: ohne Rundengeld nichts zu setzen; mit Geld Betrag setzen, Zweierfrage, richtig gutgeschrieben', () => {
    const r = feldNr('risiko', { risiko: 'frage' });
    const leer = fuehre(mit({ risiko: 'frage' }), { t: 'drehen', feld: r });
    expect(leer.phase).toBe('drehen'); expect(leer.letzte).toEqual({ art: 'risiko-leer' });
    expect(leer.spieler[0]!.runde).toBe(0);
    let { s } = mitGeld('frage'); s = fuehre(s, { t: 'drehen', feld: r });
    expect(s.phase).toBe('risiko-betrag');
    expect(regeln.erlaubt(s, { t: 'risiko-setzen', betrag: 601, los: KEIN_LOS })).toBe(false);
    expect(regeln.erlaubt(s, { t: 'risiko-setzen', betrag: 0, los: KEIN_LOS })).toBe(false);
    expect(regeln.erlaubt(s, { t: 'risiko-setzen', betrag: 100, los: 'xyz' })).toBe(false);
    s = fuehre(s, { t: 'risiko-setzen', betrag: 200, los: KEIN_LOS });
    expect(s.phase).toBe('risiko-antwort'); const q = FRAGEN[s.frage!.nr]!;
    const richtig = fuehre(s, { t: 'antwort', wahl: q.richtig });
    expect(richtig.spieler[0]!.runde).toBe(800); expect(richtig.phase).toBe('drehen'); expect(richtig.aktiv).toBe(0);
    const falsch = fuehre(s, { t: 'antwort', wahl: (1 - q.richtig) as 0 | 1 });
    expect(falsch.spieler[0]!.runde).toBe(400); expect(falsch.aktiv).toBe(1);
  });
  it('Frage kommt aus dem Los (gleiches Los, gleiche Frage) und wiederholt sich nicht, bis alle durch sind', () => {
    const { s, r } = mitGeld('frage'); const t = fuehre(s, { t: 'drehen', feld: r });
    const a = fuehre(t, { t: 'risiko-setzen', betrag: 100, los: los(7, (l) => losStrom(l).zahl(FRAGEN.length)) }), b = fuehre(t, { t: 'risiko-setzen', betrag: 1, los: los(7, (l) => losStrom(l).zahl(FRAGEN.length)) });
    expect(a.frage!.nr).toBe(7); expect(b.frage!.nr).toBe(7);
    const z = Strom.frisch(), gesehen = new Set<number>();
    let x = a;
    for (let i = 0; i < FRAGEN.length; i++) { gesehen.add(x.frage!.nr); x.spieler[0]!.runde = 500; x.phase = 'risiko-betrag'; x = fuehre(x, { t: 'risiko-setzen', betrag: 1, los: losAus(z) }); }
    expect(gesehen.size).toBe(FRAGEN.length);
  });
  it('Fragen: genau zwei verschiedene Antworten, richtig ist 0 oder 1, keine doppelte Frage', () => {
    expect(FRAGEN.length).toBeGreaterThanOrEqual(25);
    expect(new Set(FRAGEN.map((f) => f.frage)).size).toBe(FRAGEN.length);
    for (const f of FRAGEN) { expect(f.antworten).toHaveLength(2); expect(f.antworten[0]).not.toBe(f.antworten[1]); expect([0, 1]).toContain(f.richtig); }
    expect(FRAGEN.filter((f) => f.richtig === 0).length).toBeGreaterThan(8); expect(FRAGEN.filter((f) => f.richtig === 1).length).toBeGreaterThan(8);
  });
  it('verdecktes Feld: ablehnen dreht weiter; annehmen verdoppelt, kostet alles oder bringt den Festgewinn', () => {
    const { s, r } = mitGeld('verdeckt'), t = fuehre(s, { t: 'drehen', feld: r });
    expect(t.phase).toBe('risiko-verdeckt'); expect(regeln.erlaubt(t, { t: 'drehen', feld: 0 })).toBe(false);
    const ab = fuehre(t, { t: 'ablehnen' }); expect(ab.phase).toBe('drehen'); expect(ab.aktiv).toBe(0); expect(ab.spieler[0]!.runde).toBe(600);
    const wahl = (i: number) => fuehre(t, { t: 'annehmen', los: los(i, (l) => losStrom(l).zahl(AUSGAENGE.length)) });
    expect(AUSGAENGE).toEqual(['verdoppeln', 'verlust', 'gewinn']);
    const v = wahl(0); expect(v.spieler[0]!.runde).toBe(1200); expect(v.aktiv).toBe(0);
    const w = wahl(1); expect(w.spieler[0]!.runde).toBe(0); expect(w.aktiv).toBe(1);
    const g = wahl(2); expect(g.spieler[0]!.runde).toBe(600 + RISIKO_GEWINN); expect(g.aktiv).toBe(0);
    expect(fuehre(t, { t: 'annehmen', los: KEIN_LOS })).toEqual(fuehre(t, { t: 'annehmen', los: KEIN_LOS }));
  });
  it('Risiko aus: das Feld gibt es nicht', () => { expect(feldNr('risiko', {})).toBe(-1); expect(feldNr('risiko', { risiko: 'verdeckt' })).toBeGreaterThanOrEqual(0); });
});

describe('Glücksrad: Bonusrunde und Superspiel', () => {
  const bisZusatz = (satz: Record<string, unknown>, sieger = 1) => {
    let s = regeln.start(2, { raetsel: R('Bodensee'), regelsatz: satz });
    s.aktiv = sieger;
    s = fuehre(s, { t: 'loesen', text: 'Bodensee' });
    return s;
  };
  it('nach dem letzten Rätsel folgt „weiter“, dann die Zusatzrunde; ohne Zusatzrunden endet die Partie sofort', () => {
    expect(bisZusatz({}).phase).toBe('ende');
    const s = bisZusatz({ bonus: 'an' }); expect(s.phase).toBe('rundenende'); expect(regeln.ende(s)).toBeNull();
    const t = fuehre(s, { t: 'weiter' }); expect(t.phase).toBe('zusatz-start'); expect(t.aktiv).toBe(1); // Tagessieger
  });
  it('Tagessieger: meistes Geld; bei Gleichstand der Löser, sonst der Kleinste', () => {
    const s = bisZusatz({ bonus: 'an' }, 1); expect(tagessieger(s)).toBe(1);
    s.spieler[0]!.gesamt = s.spieler[1]!.gesamt; expect(tagessieger(s)).toBe(1); s.wer = 0; expect(tagessieger(s)).toBe(0);
    s.spieler[0]!.gesamt += 1; s.wer = 1; expect(tagessieger(s)).toBe(0);
  });
  it('Bonusrunde: ERNSTL vorgegeben, zwei Konsonanten und ein Vokal gewählt, 15 s, Lösung bringt den Bonus', () => {
    expect(BONUS_GEWINN).toBeGreaterThan(0);
    let s = fuehre(bisZusatz({ bonus: 'an' }), { t: 'weiter' }, { t: 'zusatzstart', los: KEIN_LOS });
    expect(s.phase).toBe('bonus-wahl'); expect(s.zus!.raetsel).toHaveLength(1); expect(s.zus!.gerufen).toEqual(ERNSTL);
    expect(s.zus!.raetsel[0]!.text).not.toBe('Bodensee');
    for (const falsch of [{ k: ['R', 'B'], v: 'A' }, { k: ['B', 'B'], v: 'A' }, { k: ['B'], v: 'A' }, { k: ['B', 'C'], v: 'E' }, { k: ['B', 'C'], v: 'Q' }, { k: ['B', 'A'], v: 'A' }, { k: ['B', 'C', 'D'], v: 'A' }])
      expect(regeln.erlaubt(s, { t: 'bonuswahl', ...falsch }), JSON.stringify(falsch)).toBe(false);
    s = fuehre(s, { t: 'bonuswahl', k: ['B', 'D'], v: 'A' });
    expect(s.phase).toBe('bonus-raten'); expect(s.zus!.gerufen).toEqual([...ERNSTL, 'B', 'D', 'A']);
    const vor = s.spieler[1]!.gesamt, text = s.zus!.raetsel[0]!.text;
    const ok = fuehre(s, { t: 'bonusloesen', text: text.toLowerCase() });
    expect(ok.spieler[1]!.gesamt).toBe(vor + BONUS_GEWINN); expect(ok.phase).toBe('ende');
    const zeit = fuehre(s, { t: 'bonusloesen', text: '' });
    expect(zeit.spieler[1]!.gesamt).toBe(vor); expect(zeit.phase).toBe('ende');
    expect(regeln.ende(ok)).not.toBeNull();
  });
  it('Superspiel: fünf Begriffe aus fünf Kategorien, 90 s, je Kandidat 30 s bei drei Spielern; Jackpot gleich an alle', () => {
    expect(superSekunden(3)).toBe(30); expect(superSekunden(2)).toBe(45); expect(superSekunden(1)).toBe(90);
    let s = regeln.start(3, { raetsel: R('Bodensee'), regelsatz: { superspiel: 'an' } });
    s = fuehre(s, { t: 'loesen', text: 'Bodensee' }, { t: 'weiter' });
    expect(s.phase).toBe('zusatz-start'); expect(s.aktiv).toBe(0);
    s = fuehre(s, { t: 'zusatzstart', los: KEIN_LOS });
    expect(s.phase).toBe('super'); expect(s.zus!.raetsel).toHaveLength(5);
    expect(new Set(s.zus!.raetsel.map((r) => r.kategorie)).size).toBe(5); expect(s.zus!.gerufen).toEqual(ERNSTL);
    const vor = s.spieler.map((p) => p.gesamt);
    s = fuehre(s, { t: 'superloesen', text: 'falsch' }); expect(s.letzte.art).toBe('super-falsch'); expect(s.zus!.nr).toBe(0);
    s = fuehre(s, { t: 'superloesen', text: s.zus!.raetsel[0]!.text }, { t: 'superzeit' });
    expect(s.aktiv).toBe(1); expect(s.zus!.nr).toBe(1);
    s = fuehre(s, { t: 'superzeit' }); expect(s.aktiv).toBe(2);
    for (let i = 1; i < 5; i++) s = fuehre(s, { t: 'superloesen', text: s.zus!.raetsel[i]!.text });
    expect(s.phase).toBe('ende'); expect(s.letzte).toEqual({ art: 'super-ende', gewonnen: true, jeder: SUPER_JACKPOT / 3 });
    s.spieler.forEach((p, i) => expect(p.gesamt).toBe(vor[i]! + SUPER_JACKPOT / 3));
  });
  it('Superspiel: läuft die Zeit des letzten Kandidaten ab, gibt es keinen Jackpot', () => {
    let s = fuehre(regeln.start(2, { raetsel: R('Bodensee'), regelsatz: { superspiel: 'an' } }), { t: 'loesen', text: 'Bodensee' }, { t: 'weiter' }, { t: 'zusatzstart', los: KEIN_LOS });
    const vor = s.spieler.map((p) => p.gesamt);
    s = fuehre(s, { t: 'superzeit' }, { t: 'superzeit' });
    expect(s.phase).toBe('ende'); expect(s.spieler.map((p) => p.gesamt)).toEqual(vor);
  });
  it('beide Zusatzrunden: erst Bonusrunde, dann Superspiel; Rätsel der Partie kommen nicht wieder vor', () => {
    let s = regeln.start(2, { raetsel: R('Bodensee'), regelsatz: { bonus: 'an', superspiel: 'an' } });
    s = fuehre(s, { t: 'loesen', text: 'Bodensee' }, { t: 'weiter' });
    expect(s.folge).toEqual(['bonus', 'super']);
    s = fuehre(s, { t: 'zusatzstart', los: KEIN_LOS }, { t: 'bonuswahl', k: ['B', 'D'], v: 'A' }, { t: 'bonusloesen', text: '' });
    expect(s.phase).toBe('zusatz-start'); expect(s.letzte).toEqual({ art: 'bonus-ergebnis', gewinn: 0, text: s.zus!.raetsel[0]!.text });
    const bonusText = s.zus!.raetsel[0]!.text;
    s = fuehre(s, { t: 'zusatzstart', los: KEIN_LOS });
    expect(s.zus!.art).toBe('super'); expect(s.aktiv).toBe(0);
    expect(s.zus!.raetsel.some((r) => r.text === 'Bodensee')).toBe(false); expect(bonusText).not.toBe('Bodensee');
  });
  it('Begriffe: gleiches Los gleiche Wahl; Pool groß genug und kurz', () => {
    expect(begriffe(KEIN_LOS, 5, []).map((r) => r.text)).toEqual(begriffe(KEIN_LOS, 5, []).map((r) => r.text));
    expect(new Set(KURZE.map((r) => r.kategorie)).size).toBeGreaterThanOrEqual(6); expect(KURZE.length).toBeGreaterThanOrEqual(60);
    for (const r of KURZE) { expect(tafel(r.text), r.text).not.toBeNull(); expect(r.text.split(/\s+/).length).toBeLessThanOrEqual(2); }
  });
  it('auf der Ratewand steht in der Zusatzrunde deren Rätsel', () => {
    const s = fuehre(bisZusatz({ superspiel: 'an' }), { t: 'weiter' }, { t: 'zusatzstart', los: KEIN_LOS });
    expect(wand(s).raetsel).toBe(s.zus!.raetsel[0]); expect(wand(s).gerufen).toEqual(ERNSTL);
    expect(wand(bisZusatz({ superspiel: 'an' })).raetsel.text).toBe('Bodensee');
  });
});

describe('Glücksrad: Zufall und Nachrechnen der Sonderzüge', () => {
  it('Online: Risiko-Setzen, Annehmen und Zusatzstart bekommen das Los aus dem Strom, das mitgeschickte zählt nicht', () => {
    const s = mit({ risiko: 'frage' });
    const samen = new Uint8Array(32).fill(9);
    for (const z of [{ t: 'risiko-setzen', betrag: 5, los: KEIN_LOS }, { t: 'annehmen', los: KEIN_LOS }, { t: 'zusatzstart', los: KEIN_LOS }] as Z[]) {
      expect(regeln.zufall!(s, z)).toBe(true);
      const a = regeln.mitZufall!(s, z, new Strom(samen)) as { los: string }, b = regeln.mitZufall!(s, { ...z, los: 'f'.repeat(32) } as Z, new Strom(samen)) as { los: string };
      expect(a).toEqual(b); expect(a.los).toMatch(LOS); expect(a.los).not.toBe(KEIN_LOS);
    }
    for (const z of [{ t: 'antwort', wahl: 0 }, { t: 'ablehnen' }, { t: 'bonuswahl', k: ['B', 'D'], v: 'A' }, { t: 'bonusloesen', text: 'x' }, { t: 'superloesen', text: 'x' }, { t: 'superzeit' }] as Z[]) {
      expect(regeln.zufall!(s, z)).toBe(false); expect(regeln.mitZufall!(s, z, Strom.frisch())).toEqual(z);
    }
    const st = Strom.frisch(); expect(losAus(st)).not.toBe(losAus(st));
  });
  it('Laden = Nachrechnen mit allen Optionen', () => {
    const z = Strom.frisch(), raetsel = R('Aller Anfang ist schwer', 'Kölner Dom');
    const opt = { raetsel, beginner: 1, regelsatz: { vokalfeld: 'an', ueberraschung: 'an', risiko: 'frage', bonus: 'an', superspiel: 'an' } };
    let s = regeln.start(3, opt); const kette: Z[] = [];
    while (!regeln.ende(s) && kette.length < 3000) { const zug = kiZug(s, 3, z); kette.push(zug); s = regeln.ziehe(s, zug); }
    expect(regeln.ende(s)).not.toBeNull();
    const t = kette.reduce((x, y) => regeln.ziehe(x, y), regeln.start(3, JSON.parse(JSON.stringify(opt))));
    expect(t).toEqual(s);
  });
  it.each(OPTIONEN.map((o) => [JSON.stringify(o), o] as const))('1000 Partien Computer gegen Computer mit %s laufen fehlerfrei zu Ende', (_n, regelsatz) => {
    const z = Strom.frisch(), gesehen = new Set<string>();
    for (let p = 0; p < 1000; p++) {
      const n = 1 + z.zahl(3), raetsel = z.mische([...RAETSEL]).slice(0, Number(regelsatz.runden ?? 3)), stufen = Array.from({ length: n }, () => 1 + z.zahl(5));
      let s: S = regeln.start(n, { raetsel, beginner: z.zahl(n), regelsatz });
      for (let k = 0; k < 4000 && !regeln.ende(s); k++) {
        const zug = kiZug(s, stufen[s.aktiv]!, z);
        expect(regeln.erlaubt(s, zug), JSON.stringify(zug)).toBe(true);
        s = regeln.ziehe(s, zug); gesehen.add(s.letzte.art);
        for (const sp of s.spieler) expect(sp.runde).toBeGreaterThanOrEqual(0);
        expect(wand(s).raetsel).toBeTruthy();
      }
      expect(regeln.ende(s), `Partie ${p} endete nicht`).not.toBeNull();
    }
    const erwartet: Record<string, string[]> = { vokalfeld: ['vokalfeld'], ueberraschung: ['ueberraschung'], risiko: ['risiko-frage', 'risiko-antwort'], bonus: ['bonus-ergebnis'], superspiel: ['super-zeit', 'super-ende'] };
    for (const [k, w] of Object.entries(regelsatz)) if (w !== 'aus' && erwartet[k]) for (const a of erwartet[k]!) if (!(k === 'risiko' && w === 'verdeckt')) expect(gesehen, `${k}: ${a}`).toContain(a);
    if (regelsatz.risiko === 'verdeckt') for (const a of ['risiko-verdeckt', 'risiko-aufgedeckt']) expect(gesehen).toContain(a);
  });
  it('zufällige erlaubte Züge (auch falsche Antworten, abgelaufene Zeiten, abgelehnte Felder) führen immer zu einem Ende', () => {
    const z = Strom.frisch(), opt = { vokalfeld: 'an', ueberraschung: 'an', risiko: 'verdeckt', bonus: 'an', superspiel: 'an' };
    for (let p = 0; p < 300; p++) {
      const n = 1 + z.zahl(3);
      let s: S = regeln.start(n, { raetsel: z.mische([...RAETSEL]).slice(0, 2), regelsatz: p % 2 ? opt : { ...opt, risiko: 'frage' } });
      for (let k = 0; k < 20000 && !regeln.ende(s); k++) {
        const moeglich = regeln.zuege(s).filter((x) => x.t !== 'loesen' || z.bruch() < 0.05); // „Lösen“ nur selten, damit die Partie lang genug bleibt
        let zug = moeglich[z.zahl(moeglich.length)]!;
        if (regeln.zufall!(s, zug)) zug = regeln.mitZufall!(s, zug, z);
        expect(regeln.erlaubt(s, zug), JSON.stringify(zug)).toBe(true);
        s = regeln.ziehe(s, zug);
      }
      expect(regeln.ende(s), `Partie ${p}`).not.toBeNull();
    }
  });
});
