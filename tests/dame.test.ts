// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Dame: Regelbeispiele, 1000 Partien, Laden = Nachrechnen, Computer Stufe 1–5, Online-Partie gegen das nachgebildete Relay.
import { afterEach, describe, expect, it } from 'vitest';
import { dameRegeln as R, DUNKEL, VARIANTEN, wertungsKlasse, schlagfelder, type DameZug, type DameZustand } from '../src/spiele/dame/regeln';
import { waehle } from '../src/spiele/dame/ki';
import { Strom } from '../src/kern/zufall';
import { summe } from '../src/kern/hash';
import { kontoAnlegen } from '../src/konto/konto';
import { OnlinePartie, type Ablage } from '../src/netz/partie';
import { neuerRaum } from '../src/netz/raum';
import { TestRelay, bis } from './hilfen/relay';

/** Stellung aus 8 Zeilen zu je 8 Zeichen: '.' leer, 'w'/'s' Mann von Spieler 0/1, 'W'/'S' Dame. Weiß (0) zieht nach oben. */
const stellung = (zeilen: string[], amZug = 0, satz: Record<string, string> = {}): DameZustand => {
  const m: Record<string, number> = { '.': -1, w: 0, s: 1, W: 2, S: 3 };
  const s = R.start(2, { regelsatz: satz });
  return { ...s, amZug, brett: zeilen.join('').split('').map((c) => m[c]!), verlauf: [], ohneSchlag: 0 };
};
const f = (r: number, c: number) => r * 8 + c;
const zug = (...felder: [number, number][]): DameZug => ({ pfad: felder.map(([r, c]) => f(r, c)) });
const leer = '........';

describe('Dame: Regeln', () => {
  it('Aufstellung: 12 Steine je Seite auf dunklen Feldern, links unten dunkel, Weiß beginnt, 7 Anfangszüge', () => {
    const s = R.start(2);
    expect(DUNKEL).toHaveLength(32);
    expect(s.brett.filter((v) => v === 0)).toHaveLength(12);
    expect(s.brett.filter((v) => v === 1)).toHaveLength(12);
    expect(s.brett[f(7, 0)]).toBe(0);
    expect(s.amZug).toBe(0);
    expect(R.zuege(s)).toHaveLength(7);
  });
  it('Männer ziehen nur vorwärts, ein Feld', () => {
    const s = stellung([leer, leer, leer, leer, '...w....', leer, leer, leer]);
    expect(R.zuege(s).map((z) => z.pfad[1]).sort()).toEqual([f(3, 2), f(3, 4)]);
  });
  it('Schlagzwang: ein freier Zug ist verboten, solange geschlagen werden kann', () => {
    const s = stellung([leer, leer, leer, '..s.....', '...w....', leer, 'w.......', leer]);
    expect(R.erlaubt(s, zug([4, 3], [3, 2]))).toBe(false);
    expect(R.erlaubt(s, zug([6, 0], [5, 1]))).toBe(false);
    expect(R.zuege(s)).toEqual([zug([4, 3], [2, 1])]);
    const n = R.ziehe(s, zug([4, 3], [2, 1]));
    expect(n.brett[f(3, 2)]).toBe(-1);
    expect(n.genommen).toEqual([[f(3, 2), 1]]);
  });
  it('Männer schlagen nicht rückwärts (deutsche Regel), mit dem Feld „rückwärts“ schon', () => {
    const vorn = stellung([leer, leer, leer, '..s.....', '...w....', leer, leer, leer]);
    expect(R.zuege(vorn)).toEqual([zug([4, 3], [2, 1])]);
    const z = [leer, leer, leer, leer, leer, '..w.....', '...s....', leer];
    expect(R.zuege(stellung(z)).every((x) => !schlagfelder(stellung(z).brett, x.pfad).length)).toBe(true);
    const hinten = stellung(z, 0, { rueckwaerts: 'an' });
    expect(R.zuege(hinten)).toEqual([zug([5, 2], [7, 4])]);
  });
  it('Mehrfachsprung muss zu Ende gesprungen werden', () => {
    const s = stellung([leer, leer, leer, '..s.....', leer, '..s.....', '.w......', leer]);
    expect(R.zuege(s)).toEqual([zug([6, 1], [4, 3], [2, 1])]);
    expect(R.erlaubt(s, zug([6, 1], [4, 3]))).toBe(false);
    expect(R.ziehe(s, R.zuege(s)[0]!).genommen).toHaveLength(2);
  });
  it('Freie Wahl: kurzer und langer Weg sind beide erlaubt; „pflicht“ lässt nur den längsten', () => {
    const feld = [leer, leer, '....s...', leer, '..s.s...', '...w....', leer, leer];
    const frei = R.zuege(stellung(feld)).map((x) => x.pfad.length);
    expect(Math.min(...frei)).toBeLessThan(Math.max(...frei));
    const pflicht = R.zuege(stellung(feld, 0, { mehrheit: 'pflicht' }));
    expect(pflicht.every((x) => x.pfad.length === Math.max(...frei))).toBe(true);
  });
  it('Umwandlung zur Dame auf der letzten Reihe; im Mehrfachsprung endet der Zug dort', () => {
    const s = stellung(['........', '.w......', leer, leer, leer, leer, leer, 's.......']);
    expect(R.ziehe(s, zug([1, 1], [0, 0])).brett[f(0, 0)]).toBe(2);
    // Schlag in die letzte Reihe; ein weiterer Sprung (hier über (0,5)?) gäbe es erst als Dame, der Zug endet trotzdem
    const t = stellung(['.....s..', '..s.....', '.w......', leer, leer, leer, leer, 's.......']);
    expect(R.zuege(t)).toEqual([zug([2, 1], [0, 3])]);
    expect(R.ziehe(t, R.zuege(t)[0]!).brett[f(0, 3)]).toBe(2);
  });
  it('Flugdame zieht weit und schlägt aus der Ferne, Landefeld frei wählbar, geschlagene Steine blockieren bis Zugende', () => {
    const s = stellung(['W.......', leer, leer, leer, '....s...', leer, leer, leer]);
    // Dame (0,0), Gegner (4,4): Landung (5,5),(6,6),(7,7)
    const z = R.zuege(s);
    expect(z.map((x) => x.pfad.join('-')).sort()).toEqual([[0, f(5, 5)], [0, f(6, 6)], [0, f(7, 7)]].map((x) => x.join('-')).sort());
    expect(schlagfelder(s.brett, z[0]!.pfad)).toEqual([f(4, 4)]);
    const frei = stellung(['W.......', leer, leer, leer, leer, leer, leer, leer]);
    expect(R.zuege(frei)).toHaveLength(7);
    // zwei Gegner dicht hintereinander: nicht schlagbar
    const dicht = stellung(['W.......', leer, leer, leer, '....s...', '.....s..', leer, leer]);
    expect(R.zuege(dicht).every((x) => x.pfad.length === 2 && !schlagfelder(dicht.brett, x.pfad).length)).toBe(true);
    // Dame „einfach“: nur ein Feld
    const einfach = stellung(['W.......', leer, leer, leer, leer, leer, leer, leer], 0, { dame: 'einfach' });
    expect(R.zuege(einfach)).toHaveLength(1);
  });
  it('Kein Stein wird zweimal übersprungen', () => {
    const s = stellung([leer, leer, leer, '.W......', leer, '..s.s...', leer, '..s.s...']);
    for (const x of R.zuege(s)) { const g = schlagfelder(s.brett, x.pfad); expect(new Set(g).size).toBe(g.length); }
  });
  it('Pattsituation ist Verlust: wer nicht ziehen kann, verliert; ohne Steine ebenso', () => {
    const t = stellung([leer, leer, leer, '..s.....', '...w....', leer, leer, leer]);
    expect(R.ziehe(t, zug([4, 3], [2, 1])).ende).toEqual({ sieger: [0], grund: 'steine' });
    // Schwarz (0,0) ist durch (1,1) und (2,2) fest; Weiß zieht (7,0) -> (6,1), Schwarz hat sonst nichts
    const fest = stellung(['s.......', '.w......', '..w.....', leer, leer, leer, leer, 'w.......'], 0);
    expect(R.ziehe(fest, zug([7, 0], [6, 1])).ende).toEqual({ sieger: [0], grund: 'blockiert' });
  });
  it('Remis bei dreifacher Wiederholung und nach 25 Zügen je Seite nur mit Damen', () => {
    let s = stellung(['W.......', leer, leer, leer, leer, leer, leer, '.......S']);
    const hin = [zug([0, 0], [1, 1]), zug([7, 7], [6, 6]), zug([1, 1], [0, 0]), zug([6, 6], [7, 7])];
    let k = 0;
    while (!s.ende && k < 30) { s = R.ziehe(s, hin[k % 4]!); k++; }
    expect(s.ende).toEqual({ sieger: [], grund: 'wiederholung' });
    // ohne Wiederholung: Damen wandern, bis 50 Halbzüge erreicht sind
    let t = stellung(['W.......', leer, leer, leer, leer, leer, leer, '.......S']);
    t = { ...t, ohneSchlag: 49 };
    const n = R.ziehe(t, R.zuege(t)[0]!);
    expect(n.ende).toEqual({ sieger: [], grund: 'zuege' });
  });
  it('Regelsatz: Vorlagen, Klasse, unbekanntes Feld wird abgelehnt', () => {
    expect(wertungsKlasse(R.start(2))).toBe('deutsch');
    expect(wertungsKlasse(R.start(2, { regelsatz: { dame: 'einfach' } }))).toBe('einfach');
    expect(wertungsKlasse(R.start(2, { regelsatz: { mehrheit: 'pflicht' } }))).toBe('frei');
    expect(() => R.start(2, { regelsatz: { x: 1 } })).toThrow();
    expect(Object.keys(VARIANTEN.vorlagen)).toContain('international');
  });
});

describe('Dame: Partien', () => {
  it('1000 Partien Computer gegen Computer: nur erlaubte Züge, alle enden; Laden = Nachrechnen', () => {
    const zz = Strom.frisch();
    let siege = 0, remis = 0;
    for (let p = 0; p < 1000; p++) {
      const a = 1 + zz.zahl(3), b = 1 + zz.zahl(3), beginner = zz.zahl(2);
      const satz = p % 10 === 0 ? { dame: 'einfach' } : p % 10 === 1 ? { rueckwaerts: 'an', mehrheit: 'pflicht' } : {};
      let s = R.start(2, { beginner, regelsatz: satz });
      const kette: DameZug[] = [];
      for (let k = 0; k < 3000 && !R.ende(s); k++) {
        const x = p % 3 === 0 ? R.zuege(s)[zz.zahl(R.zuege(s).length)]! : waehle(s, s.amZug === 0 ? a : b, zz, { stufe: { ms: 1e9, tiefe: 1 } });
        expect(R.erlaubt(s, x)).toBe(true);
        kette.push(x); s = R.ziehe(s, x);
      }
      expect(R.ende(s), `Partie ${p} endete nicht`).not.toBeNull();
      if (R.ende(s)!.sieger.length) siege++; else remis++;
      if (p % 50 === 0) expect(kette.reduce((t, x) => R.ziehe(t, x), R.start(2, { beginner, regelsatz: satz }))).toEqual(s);
    }
    expect(siege + remis).toBe(1000);
  }, 300_000);
  it('Computer Stufe 1–5 spielt gültig und nutzt einen Schlag', () => {
    const zz = Strom.frisch();
    for (let st = 1; st <= 5; st++) {
      let s = R.start(2);
      for (let k = 0; k < 14 && !R.ende(s); k++) { const x = waehle(s, st, zz, { stufe: { ms: 150 } }); expect(R.erlaubt(s, x)).toBe(true); s = R.ziehe(s, x); }
    }
    const s = stellung([leer, leer, leer, '..s.....', '...w....', leer, leer, 'w.......']);
    expect(waehle(s, 5, zz, { stufe: { ms: 200 } })).toEqual(zug([4, 3], [2, 1]));
  }, 60_000);
  it('Meister schlägt Anfänger', () => {
    const zz = Strom.frisch();
    let gewonnen = 0;
    for (let p = 0; p < 4; p++) {
      let t = R.start(2);
      for (let k = 0; k < 400 && !R.ende(t); k++) t = R.ziehe(t, waehle(t, t.amZug === p % 2 ? 4 : 1, zz, { stufe: { ms: 1e9, tiefe: t.amZug === p % 2 ? 3 : 1 } }));
      if (R.ende(t)?.sieger[0] === p % 2) gewonnen++;
    }
    expect(gewonnen).toBeGreaterThanOrEqual(3);
  }, 120_000);
});

class MapAblage implements Ablage {
  m = new Map<string, unknown>();
  async lesen<T>(k: string) { return structuredClone(this.m.get(k)) as T | undefined; }
  async schreiben(k: string, v: unknown) { this.m.set(k, structuredClone(v)); }
}
const aufraeumen: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const g of aufraeumen.splice(0).reverse()) await g(); });

describe('Dame: online über das nachgebildete Relay', () => {
  it('ganze Partie mit zwei Konten, Relay sieht nichts Lesbares', async () => {
    const relay = await new TestRelay().starten();
    aufraeumen.push(() => relay.stoppen());
    const anna = kontoAnlegen('Testperson Amsel', 1), ben = kontoAnlegen('Testperson Buche', 2);
    const raum = neuerRaum('dame', [relay.url]);
    const RO = { pause: 20, hoechstePause: 200, okFrist: 2000, verbindeFrist: 500 };
    const mk = (konto: typeof anna) => { const p = new OnlinePartie<DameZustand, DameZug>({ raum, konto, regeln: R, ablage: new MapAblage(), relayOptionen: RO, takt: 0 }); aufraeumen.push(() => p.schliessen()); return p; };
    const a = mk(anna), b = mk(ben);
    await bis(() => a.aktuell.abgeglichen && b.aktuell.abgeglichen && a.aktuell.mitglieder.length === 2 && b.aktuell.mitglieder.length === 2, 3000, 'Abgleich');
    expect((await a.neuePartie({}, [a.ich.pub, b.ich.pub])).ok).toBe(true);
    await bis(() => b.aktuell.laenge === 0 && !!b.aktuell.kopf, 3000, 'Partie bei Ben');
    const st = new Strom(new Uint8Array(32).fill(5));
    for (let n = 0; n < 400 && !a.aktuell.ende; n++) {
      const s = a.aktuell, wer = s.amZug === a.ich.pub ? a : b;
      const zuege = R.zuege(s.zustand!);
      expect(await wer.zug(zuege[st.zahl(zuege.length)]!)).toEqual({ ok: true });
      await bis(() => a.aktuell.laenge === s.laenge + 1 && b.aktuell.laenge === s.laenge + 1 && summe(a.aktuell.zustand) === summe(b.aktuell.zustand), 3000, `Zug ${s.laenge}`);
    }
    expect(a.aktuell.ende).not.toBeNull();
    expect(b.aktuell.ende).toEqual(a.aktuell.ende);
    const roh = JSON.stringify(relay.gesehen);
    for (const geheim of ['Amsel', 'Buche', anna.pub, ben.pub, '"dame"', 'pfad']) expect(roh).not.toContain(geheim);
  }, 120_000);
});
