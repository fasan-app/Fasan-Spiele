// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { regeln, rad, tafel, FELDER, VOKAL_PREIS, WERTE, hoechster, vergleichbar, wertungsKlasse, type S, type Z } from '../src/spiele/gluecksrad/regeln';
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
    // Fassung 1991 (Sat.1): Runde 1 bis 1.000, Runde 3 bis 5.000 (belegt); Runde 2 bis 2.500 (eigene Festlegung); ab Runde 4 wie Runde 3
    const s91 = bereinige(VARIANTEN, { betraege: '1991' });
    const max91 = (r: number) => Math.max(...rad(r, s91).flatMap((f) => (f.t === 'geld' ? [f.betrag] : [])));
    expect([0, 1, 2, 3, 4].map(max91)).toEqual([1000, 2500, 5000, 5000, 5000]);
    expect([0, 1, 2].map((r) => hoechster(r, s91))).toEqual([1000, 2500, 5000]); expect(hoechster(0)).toBe(500);
    for (const w of Object.values(WERTE)) for (const zeile of w) { expect(zeile).toHaveLength(10); expect([...zeile].sort((a, b) => a - b)).toEqual([...zeile]); }
    for (let r = 0; r < 3; r++) expect(rad(r, s91).map((f) => f.t)).toEqual(rad(r).map((f) => f.t)); // gleiche Felder, nur andere Beträge
  });
  it('Vokal kostet 300 (Sat.1 1991), Lösen bucht nur das Rundengeld (keine Prämie)', () => {
    expect(VOKAL_PREIS).toBe(300);
    const s = regeln.ziehe(regeln.start(2, { raetsel: R('Bodensee', 'See') }), { t: 'loesen', text: 'Bodensee' });
    expect(s.spieler[0]!.gesamt).toBe(0); expect(s.letzte).toEqual({ art: 'geloest', gewinn: 0, aufgedeckt: false });
  });
  it('Ablauf: Treffer zählt je Vorkommen, Vokal kostet, Bankrott nimmt Rundengeld, Lösen bucht das Rundengeld', () => {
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
    expect(s.spieler[1]!.gesamt).toBe(0); expect(s.phase).toBe('rundenende');
    s = regeln.ziehe(s, { t: 'weiter' });
    expect(s.nr).toBe(1); expect(s.gerufen).toEqual([]); expect(s.aktiv).toBe(1);
  });
  it('Regelsatz: Rundenzahl begrenzt die Rätsel, Klasse folgt der Vorlage, Fremdes wird abgelehnt', () => {
    const raetsel = R('Bodensee', 'See', 'Wald', 'Berg', 'Tal');
    expect(wertungsKlasse(regeln.start(2, { raetsel: raetsel.slice(0, 3) }))).toBe('fernsehen');
    const kurz = regeln.start(2, { raetsel, regelsatz: { runden: 1 } });
    expect(kurz.raetsel).toHaveLength(1); expect(wertungsKlasse(kurz)).toBe('fernsehkurz');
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
  it('Ohne Konsonanten kein Drehen mehr; Vokale kosten weiter (de.wikipedia), ohne Geld bleibt nur das Lösen', () => {
    let s = regeln.start(1, { raetsel: R('Oase'), regelsatz: { bonus: 'aus' } });
    s = regeln.ziehe(s, { t: 'drehen', feld: geldNr(300) }); s = regeln.ziehe(s, { t: 'konsonant', b: 'S' });
    expect(s.spieler[0]!.runde).toBe(300);
    expect(regeln.erlaubt(s, { t: 'drehen', feld: geldNr(300) })).toBe(false);
    expect(regeln.erlaubt(s, { t: 'vokal', b: 'O' })).toBe(true); // 300 ≥ Vokalpreis
    s = regeln.ziehe(s, { t: 'vokal', b: 'O' });
    expect(s.spieler[0]!.runde).toBe(300 - VOKAL_PREIS);
    expect(regeln.erlaubt(s, { t: 'vokal', b: 'A' })).toBe(false); // 50 reichen nicht
    expect(regeln.zuege(s).map((z) => z.t)).toEqual(['loesen']);
    s = regeln.ziehe(s, { t: 'loesen', text: 'Oase' });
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
const NEU = ['vokalfeld', 'ueberraschung', 'risiko', 'superspiel', 'zeitsignal'] as const;
const OPTIONEN: Record<string, unknown>[] = [
  { vokalfeld: 'an' }, { ueberraschung: 'an' }, { risiko: 'frage' }, { risiko: 'verdeckt' }, { bonus: 'aus' }, { superspiel: 'an' }, { zeitsignal: 'an' }, { joker: 'aus' }, {}, { runden: 1 }, { runden: 5 },
  { zeitsignal: 'an', risiko: 'frage', superspiel: 'an', runden: 2 },
  { vokalfeld: 'an', ueberraschung: 'an', risiko: 'frage', bonus: 'an', superspiel: 'an' },
  { vokalfeld: 'an', ueberraschung: 'an', risiko: 'verdeckt', bonus: 'an', superspiel: 'an', joker: 'aus', runden: 2 },
  { betraege: '1991' }, { betraege: '1991', superspiel: 'an', zeitsignal: 'an' }, { betraege: '1991', superspiel: 'an', runden: 5, risiko: 'verdeckt' },
  VARIANTEN.vorlagen.sat1991!,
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
  it('jedes neue Feld steht auf „aus“, nur die Bonusrunde auf „an“ (gehört zu jeder Sendung); ohne Zutun gibt es nur die alten Feldarten', () => {
    for (const k of NEU) expect(VARIANTEN.felder[k]!.standard, k).toBe('aus');
    expect(VARIANTEN.felder.bonus!.standard).toBe('an');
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
  it('Vorlagen Fernsehen, kurz, lang, Sat.1 1991 (alle mit Extradreh und Bonusrunde); jede Abweichung macht die Partie „frei“', () => {
    const raetsel = R('Bodensee', 'See', 'Wald', 'Berg', 'Tal');
    expect(Object.keys(VARIANTEN.vorlagen)).toEqual(['fernsehen', 'fernsehkurz', 'fernsehlang', 'sat1991']);
    const sat = regeln.start(3, { raetsel: raetsel.slice(0, 3), regelsatz: VARIANTEN.vorlagen.sat1991 });
    expect(wertungsKlasse(sat)).toBe('sat1991'); expect(sat.folge).toEqual(['super', 'bonus']);
    expect(sat.regelsatz).toMatchObject({ runden: 3, joker: 'an', zeitsignal: 'aus', vokalfeld: 'aus', ueberraschung: 'aus', risiko: 'aus', betraege: '1991' });
    expect(wertungsKlasse(regeln.start(3, { raetsel: raetsel.slice(0, 3), regelsatz: { ...VARIANTEN.vorlagen.sat1991, betraege: '2016' } }))).toBe('frei');
    for (const v of Object.values(VARIANTEN.vorlagen)) { expect(v.bonus).toBe('an'); expect(v.joker).toBe('an'); }
    expect(wertungsKlasse(regeln.start(2, { raetsel: raetsel.slice(0, 3) }))).toBe('fernsehen');
    expect(wertungsKlasse(regeln.start(2, { raetsel, regelsatz: { runden: 5 } }))).toBe('fernsehlang');
    expect(wertungsKlasse(regeln.start(2, { raetsel: raetsel.slice(0, 3), regelsatz: { bonus: 'aus' } }))).toBe('frei'); // ohne Bonusrunde ist es keine Fernsehsendung
    for (const o of OPTIONEN.filter((x) => x !== VARIANTEN.vorlagen.sat1991 && Object.keys(x).some((k) => k !== 'runden'))) expect(wertungsKlasse(regeln.start(2, { raetsel: raetsel.slice(0, 3), regelsatz: o })), JSON.stringify(o)).toBe('frei');
  });
  it('Startzustand ohne Optionen: nur die Bonusrunde folgt, keine Preise; ohne Bonus endet die Partie sofort', () => {
    expect(regeln.start(2, { raetsel: R('Bodensee') }).folge).toEqual(['bonus']);
    const s = regeln.start(2, { raetsel: R('Bodensee'), regelsatz: { bonus: 'aus' } });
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
    expect(bisZusatz({ bonus: 'aus' }).phase).toBe('ende');
    const s = bisZusatz({ bonus: 'an' }); expect(s.phase).toBe('rundenende'); expect(regeln.ende(s)).toBeNull();
    const t = fuehre(s, { t: 'weiter' }); expect(t.phase).toBe('zusatz-start'); expect(t.aktiv).toBe(1); // Tagessieger
  });
  it('Tagessieger: meistes Geld; bei Gleichstand der Löser, sonst der Kleinste', () => {
    const s = bisZusatz({ bonus: 'an' }, 1); expect(tagessieger(s)).toBe(1);
    s.spieler[0]!.gesamt = s.spieler[1]!.gesamt; expect(tagessieger(s)).toBe(1); s.loeser = 0; expect(tagessieger(s)).toBe(0);
    s.spieler[0]!.gesamt += 1; s.loeser = 1; expect(tagessieger(s)).toBe(0);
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
    let s = regeln.start(3, { raetsel: R('Bodensee'), regelsatz: { superspiel: 'an', bonus: 'aus' } });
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
    let s = fuehre(regeln.start(2, { raetsel: R('Bodensee'), regelsatz: { superspiel: 'an', bonus: 'aus' } }), { t: 'loesen', text: 'Bodensee' }, { t: 'weiter' }, { t: 'zusatzstart', los: KEIN_LOS });
    const vor = s.spieler.map((p) => p.gesamt);
    s = fuehre(s, { t: 'superzeit' }, { t: 'superzeit' });
    expect(s.phase).toBe('ende'); expect(s.spieler.map((p) => p.gesamt)).toEqual(vor);
  });
  it('beide Zusatzrunden: erst Superspiel, dann Bonusrunde (Sat.1 1991); Rätsel der Partie und des Superspiels kommen nicht wieder vor', () => {
    let s = regeln.start(2, { raetsel: R('Bodensee'), regelsatz: { bonus: 'an', superspiel: 'an' } });
    s.aktiv = 1; s = fuehre(s, { t: 'loesen', text: 'Bodensee' }, { t: 'weiter' });
    expect(s.folge).toEqual(['super', 'bonus']); expect(s.aktiv).toBe(0); // Superspiel beginnt beim Ersten (eigene Festlegung)
    s = fuehre(s, { t: 'zusatzstart', los: KEIN_LOS });
    expect(s.zus!.art).toBe('super'); expect(s.zus!.raetsel.some((r) => r.text === 'Bodensee')).toBe(false);
    const superTexte = s.zus!.raetsel.map((r) => r.text);
    s = fuehre(s, { t: 'superloesen', text: s.zus!.raetsel[0]!.text }, { t: 'superzeit' }, { t: 'superzeit' });
    expect(s.phase).toBe('zusatz-start'); expect(s.letzte).toEqual({ art: 'super-ende', gewonnen: false, jeder: 0 });
    expect(s.aktiv).toBe(1); // Tagessieger: Gleichstand nach dem Superspiel, der Löser des letzten Rätsels spielt die Bonusrunde
    // gleiches Los wie das Superspiel: die Bonusrunde nimmt trotzdem keinen Begriff von dort
    s = fuehre(s, { t: 'zusatzstart', los: KEIN_LOS });
    expect(s.zus!.art).toBe('bonus'); expect(s.phase).toBe('bonus-wahl');
    expect([...superTexte, 'Bodensee']).not.toContain(s.zus!.raetsel[0]!.text);
    s = fuehre(s, { t: 'bonuswahl', k: ['B', 'D'], v: 'A' }, { t: 'bonusloesen', text: '' });
    expect(s.phase).toBe('ende');
  });
  it('Begriffe: gleiches Los gleiche Wahl; Pool groß genug und kurz', () => {
    expect(begriffe(KEIN_LOS, 5, []).map((r) => r.text)).toEqual(begriffe(KEIN_LOS, 5, []).map((r) => r.text));
    expect(new Set(KURZE.map((r) => r.kategorie)).size).toBeGreaterThanOrEqual(6); expect(KURZE.length).toBeGreaterThanOrEqual(60);
    for (const r of KURZE) { expect(tafel(r.text), r.text).not.toBeNull(); expect(r.text.split(/\s+/).length).toBeLessThanOrEqual(2); }
  });
  it('auf der Ratewand steht in der Zusatzrunde deren Rätsel', () => {
    const s = fuehre(bisZusatz({ superspiel: 'an', bonus: 'aus' }), { t: 'weiter' }, { t: 'zusatzstart', los: KEIN_LOS });
    expect(wand(s).raetsel).toBe(s.zus!.raetsel[0]); expect(wand(s).gerufen).toEqual(ERNSTL);
    expect(wand(bisZusatz({ superspiel: 'an', bonus: 'aus' })).raetsel.text).toBe('Bodensee');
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
  it('Laden = Nachrechnen mit der Vorlage Sat.1 1991 (Superspiel, dann Bonusrunde, Beträge 1991)', () => {
    const z = Strom.frisch(), raetsel = R('Aller Anfang ist schwer', 'Kölner Dom', 'Blauwal');
    const opt = { raetsel, beginner: 2, regelsatz: VARIANTEN.vorlagen.sat1991 };
    let s = regeln.start(3, opt); const kette: Z[] = [], arten = new Set<string>();
    while (!regeln.ende(s) && kette.length < 3000) { const zug = kiZug(s, 4, z); kette.push(zug); s = regeln.ziehe(s, zug); arten.add(s.letzte.art); }
    expect(regeln.ende(s)).not.toBeNull(); expect(arten.has('super-ende')).toBe(true); expect(arten.has('bonus-ergebnis')).toBe(true);
    const t = kette.reduce((x, y) => regeln.ziehe(x, y), regeln.start(3, JSON.parse(JSON.stringify(opt))));
    expect(t).toEqual(s); expect(wertungsKlasse(t)).toBe('sat1991');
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
    if (regelsatz.joker !== 'aus') for (const a of ['joker', 'extradreh', 'extradreh-nein']) expect(gesehen, a).toContain(a); // Jeton bekommen, eingesetzt und behalten
    else for (const a of ['joker', 'extradreh', 'extradreh-nein']) expect(gesehen, a).not.toContain(a);
    if (regelsatz.zeitsignal === 'an') expect(gesehen).toContain('zeitsignal');
    if (regelsatz.bonus !== 'aus') expect(gesehen).toContain('bonus-ergebnis');
  });
  it('zufällige erlaubte Züge (auch falsche Antworten, abgelaufene Zeiten, abgelehnte Felder) führen immer zu einem Ende', () => {
    const z = Strom.frisch(), opt = { vokalfeld: 'an', ueberraschung: 'an', risiko: 'verdeckt', bonus: 'an', superspiel: 'an' };
    for (let p = 0; p < 300; p++) {
      const n = 1 + z.zahl(3);
      let s: S = regeln.start(n, { raetsel: z.mische([...RAETSEL]).slice(0, 2), regelsatz: p % 2 ? opt : { ...opt, risiko: 'frage' } });
      for (let k = 0; k < 20000 && !regeln.ende(s); k++) {
        const moeglich = regeln.zuege(s).filter((x) => x.t !== 'loesen' || z.bruch() < 0.05); // „Lösen“ nur selten, damit die Partie lang genug bleibt
        let zug = moeglich.length ? moeglich[z.zahl(moeglich.length)]! : regeln.zuege(s)[0]!; // ohne Geld und Konsonanten bleibt nur das Lösen
        if (regeln.zufall!(s, zug)) zug = regeln.mitZufall!(s, zug, z);
        expect(regeln.erlaubt(s, zug), JSON.stringify(zug)).toBe(true);
        s = regeln.ziehe(s, zug);
      }
      expect(regeln.ende(s), `Partie ${p}`).not.toBeNull();
    }
  });
});

// ── Extradreh als Jeton (Fernsehen: verhindert jeden Spielerwechsel, der Spieler entscheidet) ──
describe('Glücksrad: Extradreh als Jeton mit Entscheidung', () => {
  const jetonFeld = rad(0).findIndex((f) => f.t === 'joker'), bank = rad(0).findIndex((f) => f.t === 'bankrott'), aus = rad(0).findIndex((f) => f.t === 'aussetzen');
  /** Spieler 0 hat einen Jeton und 600 Rundengeld (EILE MIT WEILE: 2 × L bei 300 je Treffer), ist vor dem Drehen am Zug */
  const mitJeton = (satz: Record<string, unknown> = {}) => {
    let s = mit(satz, 'Eile mit Weile', 'Bodensee');
    s = fuehre(s, { t: 'drehen', feld: jetonFeld }, { t: 'drehen', feld: geldNr(300) }, { t: 'konsonant', b: 'L' });
    expect(s.spieler[0]!.joker).toBe(1); expect(s.spieler[0]!.runde).toBe(600); expect(s.phase).toBe('drehen'); expect(s.aktiv).toBe(0);
    return s;
  };
  /** Nur die beiden Entscheidungen sind erlaubt, sonst nichts (kein Konsonant, kein Vokal, kein Lösen, kein Drehen) */
  const nurEntscheidung = (s: S) => {
    expect(s.phase).toBe('extradreh'); expect(s.aktiv).toBe(0);
    expect(regeln.zuege(s).map((z) => z.t).sort()).toEqual(['extradreh-ja', 'extradreh-nein']);
    for (const z of [{ t: 'konsonant', b: 'M' }, { t: 'vokal', b: 'E' }, { t: 'loesen', text: 'Eile mit Weile' }, { t: 'drehen', feld: 0 }, { t: 'weiter' }] as Z[]) expect(regeln.erlaubt(s, z), z.t).toBe(false);
  };
  const entscheide = (s: S, ja: boolean) => fuehre(s, { t: ja ? 'extradreh-ja' : 'extradreh-nein' });

  it('das Jeton-Feld gibt einen Jeton und der Spieler dreht weiter; mehrere Jetons sind möglich', () => {
    let s = mit({});
    s = fuehre(s, { t: 'drehen', feld: jetonFeld }); expect(s.spieler[0]!.joker).toBe(1); expect(s.aktiv).toBe(0); expect(s.phase).toBe('drehen');
    s = fuehre(s, { t: 'drehen', feld: jetonFeld }); expect(s.spieler[0]!.joker).toBe(2);
  });
  const faelle: [string, Wechselfall][] = [
    ['falscher Konsonant', (s) => fuehre(s, { t: 'drehen', feld: geldNr(300) }, { t: 'konsonant', b: 'Z' })],
    ['falscher Vokal', (s) => fuehre(s, { t: 'vokal', b: 'U' })],
    ['falsche Lösung', (s) => fuehre(s, { t: 'loesen', text: 'Falsch' })],
    ['Aussetzen', (s) => fuehre(s, { t: 'drehen', feld: aus })],
    ['Bankrott', (s) => fuehre(s, { t: 'drehen', feld: bank })],
  ];
  type Wechselfall = (s: S) => S;
  it.each(faelle)('%s: der Spieler entscheidet; Einsetzen = er bleibt dran und dreht, Behalten = der Nächste ist dran', (_n, ausloesen) => {
    const vor = mitJeton(), s = ausloesen(vor);
    nurEntscheidung(s); expect(s.wechsel).not.toBeNull();
    const ja = entscheide(s, true);
    expect(ja.aktiv).toBe(0); expect(ja.phase).toBe('drehen'); expect(ja.spieler[0]!.joker).toBe(0); expect(ja.letzte.art).toBe('extradreh'); expect(ja.wechsel).toBeNull();
    expect(regeln.erlaubt(ja, { t: 'drehen', feld: 0 })).toBe(true);
    const nein = entscheide(s, false);
    expect(nein.aktiv).toBe(1); expect(nein.phase).toBe('drehen'); expect(nein.spieler[0]!.joker).toBe(1); expect(nein.letzte.art).toBe('extradreh-nein'); expect(nein.wechsel).toBeNull();
  });
  it('Bankrott: das Rundengeld ist auch mit Extradreh verloren; Aussetzen und falsche Buchstaben kosten kein Geld', () => {
    const vor = mitJeton();
    expect(entscheide(fuehre(vor, { t: 'drehen', feld: bank }), true).spieler[0]!.runde).toBe(0);
    expect(fuehre(vor, { t: 'drehen', feld: bank }).spieler[0]!.runde).toBe(0); // schon vor der Entscheidung
    expect(entscheide(fuehre(vor, { t: 'drehen', feld: aus }), true).spieler[0]!.runde).toBe(600);
    expect(entscheide(fuehre(vor, { t: 'vokal', b: 'U' }), true).spieler[0]!.runde).toBe(600 - VOKAL_PREIS); // der Kauf bleibt bezahlt
  });
  it('ohne Jeton oder bei „Joker aus“ gibt es keine Entscheidung: der Wechsel geschieht sofort', () => {
    const s = fuehre(mit({}), { t: 'drehen', feld: bank }); expect(s.phase).toBe('drehen'); expect(s.aktiv).toBe(1);
    const t = fuehre(mit({ joker: 'aus' }), { t: 'drehen', feld: geldNr(300) }, { t: 'konsonant', b: 'Z' }); expect(t.aktiv).toBe(1); expect(t.phase).toBe('drehen');
  });
  it('mehrere Jetons: jede Entscheidung nur über einen; „Behalten“ hebt ihn für später auf', () => {
    let s = fuehre(mitJeton(), { t: 'drehen', feld: jetonFeld }); expect(s.spieler[0]!.joker).toBe(2);
    s = fuehre(s, { t: 'drehen', feld: aus }); nurEntscheidung(s);
    s = entscheide(s, true); expect(s.spieler[0]!.joker).toBe(1); expect(s.aktiv).toBe(0);
    s = fuehre(s, { t: 'drehen', feld: bank }); nurEntscheidung(s);
    s = entscheide(s, true); expect(s.spieler[0]!.joker).toBe(0);
    s = fuehre(s, { t: 'drehen', feld: bank }); expect(s.phase).toBe('drehen'); expect(s.aktiv).toBe(1); // kein Jeton mehr
  });
  it('Treffer und richtige Lösung lösen keine Entscheidung aus; der Jeton verfällt am Rundenende', () => {
    const vor = mitJeton();
    expect(fuehre(vor, { t: 'vokal', b: 'E' }).phase).toBe('drehen');
    const fertig = fuehre(vor, { t: 'loesen', text: 'Eile mit Weile' });
    expect(fertig.phase).toBe('rundenende'); expect(fertig.spieler.every((p) => p.joker === 0)).toBe(true);
  });
  it('Risiko: auch eine falsche Antwort und der Totalverlust lassen den Jeton zu', () => {
    const r = feldNr('risiko', { risiko: 'frage' });
    let s = mit({ risiko: 'frage' }, 'Eile mit Weile');
    s = fuehre(s, { t: 'drehen', feld: jetonFeld }, { t: 'drehen', feld: geldNr(300) }, { t: 'konsonant', b: 'L' }, { t: 'drehen', feld: r }, { t: 'risiko-setzen', betrag: 100, los: KEIN_LOS });
    s = fuehre(s, { t: 'antwort', wahl: (1 - FRAGEN[s.frage!.nr]!.richtig) as 0 | 1 }); nurEntscheidung(s); expect(s.wechsel).toBe('risiko');
    const v = feldNr('risiko', { risiko: 'verdeckt' });
    let t = mit({ risiko: 'verdeckt' }, 'Eile mit Weile');
    t = fuehre(t, { t: 'drehen', feld: jetonFeld }, { t: 'drehen', feld: v }, { t: 'annehmen', los: los(1, (l) => losStrom(l).zahl(AUSGAENGE.length)) });
    nurEntscheidung(t); expect(t.wechsel).toBe('risiko');
  });
  it('der Computer entscheidet nach Stufen: zwei Jetons setzt er ein, ohne Einsatz hebt Stufe 5 den Jeton auf, mit viel Rundengeld und fast gelöstem Rätsel setzt er ihn ein', () => {
    const z = Strom.frisch(), anteil = (s: S, st: number) => { let ja = 0; for (let i = 0; i < 400; i++) ja += kiZug(s, st, z).t === 'extradreh-ja' ? 1 : 0; return ja / 400; };
    const wenig = fuehre(mitJeton({}), { t: 'drehen', feld: bank }); // Rundengeld 0, kaum etwas aufgedeckt
    expect(wenig.phase).toBe('extradreh');
    expect(anteil(wenig, 5)).toBeLessThan(0.1);
    const mittel = anteil(wenig, 1); expect(mittel).toBeGreaterThan(0.35); expect(mittel).toBeLessThan(0.65); // Stufe 1: Münzwurf
    const viel = fuehre(mitJeton(), { t: 'drehen', feld: geldNr(300) }, { t: 'konsonant', b: 'Z' }); // 600 Rundengeld, falscher Konsonant
    viel.gerufen.push('E', 'I', 'M', 'T', 'W'); // fast aufgedeckt
    expect(anteil(viel, 5)).toBeGreaterThan(0.9);
    const zwei = fuehre(wenig); zwei.spieler[0]!.joker = 2; expect(anteil(zwei, 5)).toBe(1);
    expect(regeln.erlaubt(wenig, kiZug(wenig, 3, z))).toBe(true);
  });
  it('alte Partien: Kopf mit Regelversion 1 oder 2 wird sauber abgelehnt, nie halb nachgerechnet', async () => {
    const { Zugkette } = await import('../src/kern/zugkette');
    const kopf = { partie: 'p-alt', spiel: 'gluecksrad', regelVersion: 1, spieler: ['a', 'b'], optionen: { raetsel: R('Bodensee') }, mindestApp: 1 };
    expect(regeln.version).toBe(3);
    expect(() => new Zugkette(kopf, regeln)).toThrow('Regeln passen nicht zur Partie');
    expect(() => new Zugkette({ ...kopf, regelVersion: 2 }, regeln)).toThrow('Regeln passen nicht zur Partie'); // Vokal 250, Prämie 500, Bonus vor Superspiel
    expect(() => new Zugkette({ ...kopf, regelVersion: 3 }, regeln)).not.toThrow();
  });
});

// ── Zeitsignal (Regelsatzfeld, Fernsehen: letzter Dreh des Moderators, danach nur ein Buchstabe und Pflicht-Lösungsversuch) ──
describe('Glücksrad: Zeitsignal', () => {
  const geldBetraege = new Set(rad(0).flatMap((f) => (f.t === 'geld' ? [f.betrag] : [])));
  const signal = (s: S, l = KEIN_LOS) => fuehre(s, { t: 'zeitsignal', los: l });
  const start = (satz: Record<string, unknown> = { zeitsignal: 'an' }) => mit(satz, 'Eile mit Weile', 'Bodensee');
  it('nur mit Regelsatzfeld „an“, nur vor dem Drehen, nur einmal je Rätsel; der Betrag ist ein Geldfeld des Rades und kommt aus dem Los', () => {
    expect(regeln.erlaubt(start({}), { t: 'zeitsignal', los: KEIN_LOS })).toBe(false);
    expect(regeln.erlaubt(start(), { t: 'zeitsignal', los: 'x' })).toBe(false);
    const s = start(); expect(regeln.erlaubt(s, { t: 'zeitsignal', los: KEIN_LOS })).toBe(true);
    const mitten = fuehre(s, { t: 'drehen', feld: geldNr(300) }); expect(regeln.erlaubt(mitten, { t: 'zeitsignal', los: KEIN_LOS })).toBe(false);
    const a = signal(s); expect(a.signal).toBeGreaterThan(0); expect(a.betrag).toBe(a.signal); expect(a.phase).toBe('buchstabe'); expect(a.aktiv).toBe(0);
    expect(regeln.erlaubt(a, { t: 'zeitsignal', los: KEIN_LOS })).toBe(false);
    const sehen = new Set<number>();
    for (let i = 0; i < 300; i++) { const b = signal(s, i.toString(16).padStart(32, '0')); expect(geldBetraege.has(b.signal)).toBe(true); sehen.add(b.signal); }
    expect(sehen.size).toBeGreaterThan(5);
    expect(signal(s, 'a'.repeat(32)).signal).toBe(signal(s, 'a'.repeat(32)).signal);
  });
  it('Online: das Los kommt aus dem gemeinsamen Strom, das mitgeschickte zählt nicht', () => {
    const s = start(), samen = new Uint8Array(32).fill(3);
    expect(regeln.zufall!(s, { t: 'zeitsignal', los: KEIN_LOS })).toBe(true);
    const a = regeln.mitZufall!(s, { t: 'zeitsignal', los: KEIN_LOS }, new Strom(samen)), b = regeln.mitZufall!(s, { t: 'zeitsignal', los: 'f'.repeat(32) }, new Strom(samen));
    expect(a).toEqual(b); expect(regeln.erlaubt(s, a)).toBe(true);
  });
  it('danach: kein Drehen; Konsonant zum letzten Betrag, dann Pflicht zum Lösen; auch ein falscher Buchstabe befreit nicht davon', () => {
    const s = signal(start()), betrag = s.signal;
    expect(regeln.erlaubt(s, { t: 'drehen', feld: 0 })).toBe(false);
    const treffer = fuehre(s, { t: 'konsonant', b: 'L' });
    expect(treffer.spieler[0]!.runde).toBe(2 * betrag); expect(treffer.phase).toBe('pflicht'); expect(treffer.aktiv).toBe(0);
    expect(regeln.zuege(treffer).every((z) => z.t === 'loesen')).toBe(true);
    for (const z of [{ t: 'konsonant', b: 'M' }, { t: 'vokal', b: 'E' }, { t: 'drehen', feld: 0 }] as Z[]) expect(regeln.erlaubt(treffer, z), z.t).toBe(false);
    const fehl = fuehre(s, { t: 'konsonant', b: 'Z' }); expect(fehl.phase).toBe('pflicht'); expect(fehl.aktiv).toBe(0); expect(fehl.spieler[0]!.runde).toBe(0);
  });
  it('Vokal kaufen statt Konsonant: nur mit Geld, danach ebenfalls Pflicht zum Lösen', () => {
    const s = signal(start());
    expect(regeln.erlaubt(s, { t: 'vokal', b: 'E' })).toBe(false); // kein Geld
    s.spieler[0]!.runde = 500;
    const v = fuehre(s, { t: 'vokal', b: 'E' }); expect(v.phase).toBe('pflicht'); expect(v.spieler[0]!.runde).toBe(500 - VOKAL_PREIS);
    expect(fuehre(s, { t: 'vokal', b: 'U' }).phase).toBe('pflicht'); // auch ein falscher Vokal beendet den Zug nicht vor dem Lösen
  });
  it('falsche oder keine Lösung: der Nächste ist dran, wieder zum letzten Betrag; die richtige gewinnt die Runde und das Signal gilt nur für diese', () => {
    let s = fuehre(signal(start()), { t: 'konsonant', b: 'Z' });
    const falsch = fuehre(s, { t: 'loesen', text: 'Falsch' }), keine = fuehre(s, { t: 'loesen', text: '' });
    for (const n of [falsch, keine]) { expect(n.aktiv).toBe(1); expect(n.phase).toBe('buchstabe'); expect(n.betrag).toBe(n.signal); expect(n.signal).toBe(s.signal); }
    // reihum: nach dem letzten wieder der erste
    const rund = fuehre(falsch, { t: 'konsonant', b: 'Y' }, { t: 'loesen', text: '' });
    expect(rund.aktiv).toBe(0); expect(rund.phase).toBe('buchstabe');
    s = fuehre(falsch, { t: 'konsonant', b: 'M' }, { t: 'loesen', text: 'eile mit weile' });
    expect(s.phase).toBe('rundenende'); expect(s.letzte.art).toBe('geloest'); expect(s.signal).toBe(0); expect(s.wer).toBe(1);
    expect(fuehre(s, { t: 'weiter' }).phase).toBe('drehen'); // nächstes Rätsel ohne Signal
  });
  it('der Extradreh gilt nach dem Zeitsignal nicht (Festlegung: im Fernsehen unbelegt)', () => {
    let s = start();
    s = fuehre(s, { t: 'drehen', feld: rad(0).findIndex((f) => f.t === 'joker') }); s = signal(s);
    const n = fuehre(s, { t: 'konsonant', b: 'Z' }, { t: 'loesen', text: 'Falsch' });
    expect(n.phase).toBe('buchstabe'); expect(n.aktiv).toBe(1); expect(n.spieler[0]!.joker).toBe(1);
  });
  it('Sind alle Konsonanten schon genannt, bleibt nach dem Signal nur das Lösen', () => {
    const t = signal(start());
    expect(t.phase).toBe('buchstabe');
    const alle = { ...t, gerufen: [...KONSONANTEN_ALLE] } as S;
    const w = fuehre(alle, { t: 'loesen', text: 'x' });
    expect(w.phase).toBe('pflicht'); expect(w.aktiv).toBe(1);
  });
});
const KONSONANTEN_ALLE = 'BCDFGHJKLMNPQRSTVWXYZ'.split('');
