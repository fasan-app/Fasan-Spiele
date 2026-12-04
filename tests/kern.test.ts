// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Tests für Konto, Zufall und Zugkette. Nur erfundene Daten. MPL-2.0
import { describe, expect, it } from 'vitest';
import { ausWoertern, neueWoerter, woerterGueltig } from '../src/konto/schluessel';
import { Strom, festlegen, gemeinsamerSamen, passt, zufallsBytes } from '../src/kern/zufall';
import { Zugkette, type Kopf } from '../src/kern/zugkette';
import { kanonisch } from '../src/kern/hash';
import { vierRegeln } from '../src/spiele/vier/regeln';

describe('Konto (NIP-06, gleich wie Split)', () => {
  it('Testvektor aus nips/06.md', () => {
    const k = ausWoertern('leader monkey parrot ring guide accident before fence cannon height naive bean');
    expect(k.priv).toBe('7f7ff03d123792d6ac594bfa67bf6d0c0ab55b6b1fdb6249303fe861f1ccba9a');
    expect(k.pub).toBe('17162c921dc4d2518f9a101db33695df1afb56ab82f5ff3e5da6eec3ca5cd917');
  });
  it('Groß, Leerzeichen und Zeilenumbrüche egal; falsche Prüfsumme abgelehnt', () => {
    const a = ausWoertern('  Leader monkey parrot ring guide accident\nbefore fence cannon height naive bean ');
    expect(a.pub).toBe('17162c921dc4d2518f9a101db33695df1afb56ab82f5ff3e5da6eec3ca5cd917');
    expect(() => ausWoertern('leader monkey parrot ring guide accident before fence cannon height naive nonsense')).toThrow();
  });
  it('neue Wörter: 12 Stück, gültig, jedes Mal andere', () => {
    const w = neueWoerter();
    expect(w.split(' ')).toHaveLength(12);
    expect(woerterGueltig(w)).toBe(true);
    expect(neueWoerter()).not.toBe(w);
  });
});

describe('Zufall', () => {
  it('gleicher Samen, gleiche Würfe; Reihenfolge der Beiträge egal', () => {
    const a = { anna: zufallsBytes(), ben: zufallsBytes() };
    const s1 = gemeinsamerSamen(a, 'raum1/wurf7');
    const s2 = gemeinsamerSamen({ ben: a.ben, anna: a.anna }, 'raum1/wurf7');
    const w1 = Array.from({ length: 50 }, ((st) => () => st.wuerfel())(new Strom(s1)));
    const w2 = Array.from({ length: 50 }, ((st) => () => st.wuerfel())(new Strom(s2)));
    expect(w1).toEqual(w2);
    expect(gemeinsamerSamen(a, 'raum1/wurf8')).not.toEqual(s1);
  });
  it('Fingerabdruck bindet Beitrag und Zusammenhang', () => {
    const b = zufallsBytes();
    const f = festlegen(b, 'p1/3');
    expect(passt(b, 'p1/3', f)).toBe(true);
    expect(passt(b, 'p1/4', f)).toBe(false);
    expect(passt(zufallsBytes(), 'p1/3', f)).toBe(false);
  });
  it('Würfel gleich verteilt (Chi-Quadrat, 600 000 Würfe)', () => {
    const st = Strom.frisch();
    const n = 600_000, z = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) z[st.wuerfel() - 1]!++;
    const e = n / 6;
    const chi = z.reduce((a, o) => a + (o - e) ** 2 / e, 0);
    expect(chi).toBeLessThan(20.5); // 5 Freiheitsgrade, p ≈ 0,001
  });
  it('Zahlen in ungeraden Bereichen ohne Schieflage', () => {
    const st = Strom.frisch();
    const n = 300_000, z = Array(7).fill(0);
    for (let i = 0; i < n; i++) z[st.zahl(7)]++;
    const e = n / 7;
    expect(z.reduce((a: number, o: number) => a + (o - e) ** 2 / e, 0)).toBeLessThan(22.5); // 6 FG, p ≈ 0,001
  });
  it('Mischen behält alle Karten', () => {
    const m = Strom.frisch().mische([...Array(52).keys()]);
    expect([...m].sort((a, b) => a - b)).toEqual([...Array(52).keys()]);
  });
});

describe('Zugkette: nie überschreiben', () => {
  const kopf: Kopf = { partie: 'p-test', spiel: 'vier', regelVersion: 1, spieler: ['anna', 'ben'], optionen: {}, mindestApp: 1 };
  const neu = () => new Zugkette(kopf, vierRegeln);

  it('normaler Ablauf, Laden rechnet nach', () => {
    const k = neu();
    for (const [i, c] of [3, 3, 4, 4, 5, 5, 6].entries()) expect(k.anhaengen(k.naechstes(i % 2 ? 'ben' : 'anna', c))).toEqual({ ok: true });
    expect(k.zustand.sieger).toBe(0);
    const k2 = Zugkette.laden(JSON.parse(JSON.stringify(k.export())), vierRegeln);
    expect(k2.letzteSumme).toBe(k.letzteSumme);
  });
  it('Gerät mit altem Stand (Tage offline) kann nichts überschreiben', () => {
    const anna = neu(), annaAlt = neu(), ben = neu();
    const z1 = anna.naechstes('anna', 3); anna.anhaengen(z1); ben.anhaengen(z1); annaAlt.anhaengen(z1);
    const z2 = ben.naechstes('ben', 3); ben.anhaengen(z2); anna.anhaengen(z2);
    // annaAlt kennt z2 nicht und hält Anna für nicht am Zug; ein Zug von dort hängt am alten Vorgänger
    const alt = annaAlt.naechstes('anna', 0);
    expect(anna.anhaengen({ ...alt, nr: 2 })).toEqual({ ok: false, grund: 'veraltet' });
    expect(anna.anhaengen(alt)).toEqual({ ok: false, grund: 'gabel' });
    expect(anna.laenge).toBe(2);
    expect(anna.gabeln).toHaveLength(1);
  });
  it('Handy und PC ziehen gleichzeitig: Gabel wird gemeldet, nichts verschwindet still', () => {
    const handy = neu(), pc = neu(), ben = neu();
    const a = handy.naechstes('anna', 2), b = pc.naechstes('anna', 5);
    handy.anhaengen(a); pc.anhaengen(b);
    expect(ben.anhaengen(a)).toEqual({ ok: true });
    expect(ben.anhaengen(b)).toEqual({ ok: false, grund: 'gabel' });
    expect(ben.gabeln[0]!.nr).toBe(0);
  });
  it('Reihenfolge des Eintreffens egal (Lücken füllen sich)', () => {
    const quelle = neu();
    const g = [3, 2, 3, 2].map((c, i) => { const x = quelle.naechstes(i % 2 ? 'ben' : 'anna', c); quelle.anhaengen(x); return x; });
    const ziel = neu();
    for (const x of [g[3]!, g[1]!, g[2]!, g[1]!]) ziel.anhaengen(x);
    expect(ziel.laenge).toBe(0);
    ziel.anhaengen(g[0]!);
    expect(ziel.letzteSumme).toBe(quelle.letzteSumme);
  });
  it('falscher Spieler, regelwidriger Zug, fremde Partie werden abgelehnt', () => {
    const k = neu();
    expect(k.anhaengen(k.naechstes('ben', 1))).toEqual({ ok: false, grund: 'nicht-am-zug' });
    expect(k.anhaengen(k.naechstes('anna', 9))).toEqual({ ok: false, grund: 'regelwidrig' });
    expect(k.anhaengen({ ...k.naechstes('anna', 1), partie: 'andere' })).toEqual({ ok: false, grund: 'fremd' });
  });
  it('kanonisches JSON ist unabhängig von der Schlüsselreihenfolge', () => {
    expect(kanonisch({ b: 1, a: [2, { d: 3, c: null }] })).toBe(kanonisch({ a: [2, { c: null, d: 3 }], b: 1 }));
  });
  it('1000 zufällige Partien: nie ein Fehler, jede endet regelgerecht', () => {
    const st = Strom.frisch();
    for (let p = 0; p < 1000; p++) {
      const k = neu();
      while (k.amZug) {
        const z = vierRegeln.zuege(k.zustand);
        expect(k.anhaengen(k.naechstes(k.amZug, z[st.zahl(z.length)]!))).toEqual({ ok: true });
      }
      expect(vierRegeln.ende(k.zustand)).not.toBeNull();
    }
  });
});

import { waehle } from '../src/spiele/vier/ki';
describe('Vier: Computergegner', () => {
  const k0 = () => new Zugkette({ partie: 'p-ki', spiel: 'vier', regelVersion: 1, spieler: ['a', 'b'], optionen: {}, mindestApp: 1 }, vierRegeln);
  it('nimmt einen sofortigen Sieg und blockt einen sofortigen Verlust (ab Stufe 2)', () => {
    const k = k0();
    for (const [i, c] of [0, 6, 1, 6, 2].entries()) k.anhaengen(k.naechstes(i % 2 ? 'b' : 'a', c));
    // b am Zug, a droht 0-1-2-3
    expect(waehle(k.zustand, 2, Strom.frisch())).toBe(3);
    const k2 = k0();
    for (const [i, c] of [0, 6, 1, 6, 0, 6].entries()) k2.anhaengen(k2.naechstes(i % 2 ? 'b' : 'a', c));
    expect(waehle(k2.zustand, 2, Strom.frisch())).toBe(6); // a blockt b
  });
  it('macht nur erlaubte Züge; Stufe 3 schlägt Stufe 1 (fester Samen, ohne Uhr: gleiches Ergebnis auf jedem Rechner)', () => {
    const st = new Strom(new Uint8Array(32).fill(7));
    const ohneUhr = () => 0;
    let siege5 = 0;
    for (let p = 0; p < 10; p++) {
      const k = k0();
      const stufen = p % 2 ? [3, 1] : [1, 3];
      while (k.amZug) {
        const z = waehle(k.zustand, stufen[k.zustand.amZug]!, st, ohneUhr);
        expect(k.anhaengen(k.naechstes(k.amZug, z))).toEqual({ ok: true });
      }
      const s = k.zustand.sieger;
      if (s !== null && stufen[s] === 3) siege5++;
    }
    expect(siege5).toBeGreaterThanOrEqual(9);
  }, 120000);
});

describe('Vier: Stufe 5 bleibt in der Zeit', () => {
  it('ein Zug aus der Startstellung dauert höchstens etwa 1 s', () => {
    const t = performance.now();
    waehle(vierRegeln.start(2), 5, Strom.frisch());
    expect(performance.now() - t).toBeLessThan(1300);
  });
});

import { bedenkzeit, fallDauer, fallWeg, hoehe } from '../src/spiele/vier/bewegung';
describe('Vier: Bewegung und Bedenkzeit', () => {
  it('Fallen beginnt oben, endet genau im Ziel, Rückprall klein', () => {
    for (const r of [0, 3, 5]) {
      expect(fallWeg(0, r)).toBeCloseTo(-hoehe(r));
      expect(fallWeg(1, r)).toBeCloseTo(0);
      const max = Math.max(...Array.from({ length: 101 }, (_, i) => -fallWeg(0.66 + i * 0.0034, r)));
      expect(max).toBeLessThanOrEqual(22.01);
    }
    expect(fallDauer(0)).toBeGreaterThan(fallDauer(5)); // tiefer = länger
  });
  it('Bedenkzeit menschlich: nie unter 350 ms, kurz bei Zwangszug', () => {
    expect(bedenkzeit(1, 10, 0)).toBe(350);
    expect(bedenkzeit(7, 10, 1)).toBeGreaterThan(1500);
    expect(bedenkzeit(7, 0, 0)).toBe(450);
  });
});
