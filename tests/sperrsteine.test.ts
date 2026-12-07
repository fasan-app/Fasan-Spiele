// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { regeln as R, FELDER, NACHBARN, ZIEL, AUSGANG, FIGUREN, SPERREN_START, feldBei, wege, zugListe, figurAuf, sperrbar, HAUS_X, type S, type Z } from '../src/spiele/sperrsteine/regeln';
import { kiZug } from '../src/spiele/sperrsteine/ki';
import { Strom } from '../src/kern/zufall';
import { Zugkette } from '../src/kern/zugkette';

function partie(n: number, stufen: number[], z: Strom): { s: S; zuege: Z[] } {
  let s = R.start(n, { beginner: z.zahl(n) });
  const zuege: Z[] = [];
  for (let i = 0; i < 100000 && !R.ende(s); i++) { const zug = kiZug(s, stufen[s.aktiv]!, z); s = R.ziehe(s, zug); zuege.push(zug); }
  return { s, zuege };
}

describe('Sperrsteine – Brett', () => {
  it('Nachbarschaft ist gegenseitig, ohne Schleifen; Ziel und Ausgänge existieren', () => {
    for (const [i, ns] of NACHBARN.entries()) { expect(ns).not.toContain(i); for (const n of ns) expect(NACHBARN[n]).toContain(i); }
    expect(ZIEL).toBeGreaterThanOrEqual(0);
    expect(AUSGANG.every((a) => a >= 0)).toBe(true);
    expect(HAUS_X).toHaveLength(4);
  });
  it('jedes Feld ist vom Ziel aus erreichbar, das Brett ist spiegelgleich', () => {
    const gesehen = new Set([ZIEL]); const rest = [ZIEL];
    while (rest.length) for (const n of NACHBARN[rest.pop()!]!) if (!gesehen.has(n)) { gesehen.add(n); rest.push(n); }
    expect(gesehen.size).toBe(FELDER.length);
    const mitte = Math.max(...FELDER.map((f) => f.x)) / 2;
    for (const f of FELDER) expect(feldBei(2 * mitte - f.x, f.y)).toBeGreaterThanOrEqual(0);
  });
  it('Wegenetz wie das Vorbild: 112 Felder, 17 in der untersten Reihe, 11 Sperrsteine, alle Häuser gleich weit vom Ziel', () => {
    expect(FELDER).toHaveLength(112);
    expect(FELDER.filter((f) => f.y === 0)).toHaveLength(17);
    expect(SPERREN_START).toHaveLength(11);
    const ab = new Map([[ZIEL, 0]]); const rest = [ZIEL];
    for (let i = 0; i < rest.length; i++) for (const n of NACHBARN[rest[i]!]!) if (!ab.has(n)) { ab.set(n, ab.get(rest[i]!)! + 1); rest.push(n); }
    const d = AUSGANG.map((a) => ab.get(a)!);
    expect(new Set(d).size).toBe(1); // wie im Vorbild: alle vier Häuser gleich weit vom Ziel (39 Felder)
  });
  it('Sperrsteine liegen nur auf sperrbaren Feldern, nie im Ziel oder in der Starthöhe', () => {
    for (const f of SPERREN_START) expect(sperrbar(f)).toBe(true);
    expect(sperrbar(ZIEL)).toBe(false);
    expect(new Set(SPERREN_START).size).toBe(SPERREN_START.length);
  });
});

describe('Sperrsteine – Regeln', () => {
  it('Start: 5 Figuren je Spieler im Haus, Wurf zuerst, Sperrsteine aufsteigend', () => {
    for (const n of [2, 3, 4]) {
      const s = R.start(n, {});
      expect(s.fig).toHaveLength(n);
      for (const f of s.fig) { expect(f).toHaveLength(FIGUREN); expect(f.every((x) => x === -1)).toBe(true); }
      expect(s.phase).toBe('wurf');
      expect([...s.sperren]).toEqual([...s.sperren].sort((a, b) => a - b));
      expect(new Set(s.haus).size).toBe(n);
    }
  });
  it('Würfe sind nur 1 bis 6; Zug und Sperre nur in ihrer Phase', () => {
    const s = R.start(2, {});
    expect(R.erlaubt(s, { t: 'wurf', augen: 0 })).toBe(false);
    expect(R.erlaubt(s, { t: 'wurf', augen: 7 })).toBe(false);
    expect(R.erlaubt(s, { t: 'wurf', augen: 1.5 })).toBe(false);
    expect(R.erlaubt(s, { t: 'wurf', augen: 6 })).toBe(true);
    expect(R.erlaubt(s, { t: 'zug', von: -1, nach: AUSGANG[s.haus[0]!]! })).toBe(false);
    expect(R.erlaubt(s, { t: 'sperre', feld: 5 })).toBe(false);
    expect(() => R.ziehe(s, { t: 'zug', von: -1, nach: 0 })).toThrow();
  });
  it('Auszug aus dem Haus: genau n Schritte ab dem Ausgang, der Ausgang zählt als erster', () => {
    const s = R.start(2, {});
    const a = AUSGANG[s.haus[0]!]!;
    expect([...wege(s, 0, -1, 1).keys()]).toEqual([a]);
    for (const [feld, weg] of wege(s, 0, -1, 4)) { expect(weg).toHaveLength(4); expect(weg[0]).toBe(a); expect(weg[3]).toBe(feld); }
  });
  it('Sperrsteine versperren den Weg und können nur als letztes Feld betreten werden', () => {
    const s = R.start(2, {});
    const a = AUSGANG[s.haus[0]!]!;
    s.sperren = [...s.sperren, a].sort((x, y) => x - y);
    const ziele = wege(s, 0, -1, 3);
    for (const weg of ziele.values()) expect(weg.slice(0, -1)).not.toContain(a);
  });
  it('Gegner schlagen, eigene Figur blockiert, Sperrstein nehmen und neu setzen', () => {
    let s = R.start(2, { beginner: 0 });
    const a = AUSGANG[s.haus[0]!]!, nachbar = NACHBARN[a]![0]!;
    s.fig[0]![0] = a; s.fig[1]![0] = nachbar; s.fig[0]![1] = -1;
    s.augen = 1; s.phase = 'zug';
    expect(zugListe(s).some((x) => x.von === a && x.nach === nachbar)).toBe(true);
    const n = R.ziehe(s, { t: 'zug', von: a, nach: nachbar });
    expect(n.fig[1]![0]).toBe(-1);
    expect(n.letzte).toMatchObject({ art: 'zug', geschlagen: 1 });
    // Sperrstein auf dem Zielfeld
    s = R.start(2, { beginner: 0 }); s.fig[0]![0] = a; s.augen = 1; s.phase = 'zug'; s.sperren = [nachbar].sort();
    const m = R.ziehe(s, { t: 'zug', von: a, nach: nachbar });
    expect(m.phase).toBe('sperre');
    expect(m.sperren).not.toContain(nachbar);
    expect(m.aktiv).toBe(0);
    const frei = R.zuege(m);
    expect(frei.length).toBeGreaterThan(0);
    const w = R.ziehe(m, frei[0]!);
    expect(w.sperren).toHaveLength(s.sperren.length);
    expect(w.aktiv).toBe(1);
  });
  it('kein Zug möglich: aussetzen, der nächste ist dran', () => {
    // Sperrstein auf dem Ausgang, alle Figuren im Haus: mit 2 oder mehr Augen führt kein Weg vorbei
    const s = R.start(2, { beginner: 0 });
    const a = AUSGANG[s.haus[0]!]!;
    s.sperren = [...s.sperren, a].sort((x, y) => x - y);
    for (const augen of [2, 3, 4, 5, 6]) {
      const n = R.ziehe(s, { t: 'wurf', augen });
      expect(n.letzte).toMatchObject({ art: 'aussetzen', augen });
      expect(n.phase).toBe('wurf');
      expect(n.aktiv).toBe(1);
    }
    // mit 1 Auge darf sie den Sperrstein nehmen
    const eins = R.ziehe(s, { t: 'wurf', augen: 1 });
    expect(eins.phase).toBe('zug');
    expect(zugListe(eins)).toEqual([{ von: -1, nach: a }]);
  });
  it('Sperrstein darf nicht ins Ziel, nicht auf Figuren, nicht doppelt', () => {
    const s = R.start(2, {}); s.phase = 'sperre';
    expect(R.erlaubt(s, { t: 'sperre', feld: ZIEL })).toBe(false);
    expect(R.erlaubt(s, { t: 'sperre', feld: s.sperren[0]! })).toBe(false);
    s.fig[1]![0] = AUSGANG[s.haus[1]!]!;
    expect(R.erlaubt(s, { t: 'sperre', feld: s.fig[1]![0]! })).toBe(false);
    expect(figurAuf(s, s.fig[1]![0]!)).toEqual([1, 0]);
  });
  it('Wer ins Ziel kommt, gewinnt', () => {
    const s = R.start(2, {}); const vor = NACHBARN[ZIEL]![0]!;
    s.fig[0]![0] = vor; s.augen = 1; s.phase = 'zug';
    const n = R.ziehe(s, { t: 'zug', von: vor, nach: ZIEL });
    expect(R.ende(n)).toEqual({ sieger: [0], grund: 'ziel' });
    expect(R.zuege(n)).toEqual([]);
  });
});

describe('Sperrsteine – Partien', () => {
  it('1000 zufällige Partien mit 2 bis 4 Spielern enden ohne Fehler, Figuren und Sperrsteine bleiben heil', () => {
    const z = Strom.frisch();
    for (let i = 0; i < 1000; i++) {
      const n = 2 + (i % 3);
      const { s } = partie(n, Array.from({ length: n }, () => 1 + z.zahl(5)), z);
      expect(R.ende(s)).not.toBeNull();
      const belegt = s.fig.flat().filter((f) => f >= 0);
      expect(new Set(belegt).size).toBe(belegt.length);
      expect(belegt.every((f) => !s.sperren.includes(f) || f === ZIEL)).toBe(true);
      expect(new Set(s.sperren).size).toBe(s.sperren.length);
      expect(s.sperren).toHaveLength(SPERREN_START.length);
    }
  }, 300000);
  it('Laden = Nachrechnen: die Zugkette ergibt denselben Stand', () => {
    const z = Strom.frisch();
    for (let i = 0; i < 20; i++) {
      const n = 2 + (i % 3);
      const kopf = { partie: `p${i}`, spiel: R.id, regelVersion: R.version, spieler: Array.from({ length: n }, (_, k) => `s${k}`), optionen: {}, mindestApp: 1 };
      const k = new Zugkette<S, Z>(kopf, R);
      while (!R.ende(k.zustand)) { const wer = k.amZug!; const r = k.anhaengen(k.naechstes(wer, kiZug(k.zustand, 1 + z.zahl(5), z))); expect(r.ok).toBe(true); }
      const neu = Zugkette.laden(JSON.parse(JSON.stringify(k.export())), R);
      expect(neu.zustand).toEqual(k.zustand);
    }
  }, 60000);
  it('stärkere Stufen gewinnen öfter gegen schwächere', () => {
    const z = Strom.frisch(); let stark = 0; const N = 150;
    for (let i = 0; i < N; i++) { const a = i % 2; const { s } = partie(2, a ? [1, 5] : [5, 1], z); if (s.sieger === (a ? 1 : 0)) stark++; }
    expect(stark / N).toBeGreaterThan(0.6);
  }, 120000);
});
