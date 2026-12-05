// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { muehleRegeln as R, MUEHLEN, NACHBARN, PUNKTE, schlagbar, type MuehleZug, type MuehleZustand } from '../src/spiele/muehle/regeln';
import { waehle } from '../src/spiele/muehle/ki';
import { Strom } from '../src/kern/zufall';

/** Stellung aus einer Zeichenkette mit 24 Zeichen ('.', '0', '1'), Hand leer (Zugphase). */
const stellung = (t: string, amZug = 0, hand: [number, number] = [0, 0]): MuehleZustand => ({
  brett: [...t.replace(/\s/g, '')].map((c) => (c === '.' ? -1 : Number(c))), hand, amZug, ohneMuehle: 0, verlauf: [], letzter: null, ende: null,
});
const z = (von: number | null, nach: number, schlag: number | null = null): MuehleZug => ({ von, nach, schlag });

describe('Mühle', () => {
  it('Brett: 24 Punkte, 16 Mühlen, 32 Verbindungen, Lage im Raster eindeutig', () => {
    expect(PUNKTE).toHaveLength(24);
    expect(new Set(PUNKTE.map((p) => p.join(','))).size).toBe(24);
    expect(MUEHLEN).toHaveLength(16);
    expect(NACHBARN.reduce((n, x) => n + x.length, 0) / 2).toBe(32);
    for (const [i, ns] of NACHBARN.entries()) for (const n of ns) expect(NACHBARN[n]).toContain(i);
    // Mühlen liegen auf einer Geraden im Raster
    for (const m of MUEHLEN) { const [a, b, c] = m.map((i) => PUNKTE[i]!); expect((b![0] - a![0]) * (c![1] - a![1]) - (b![1] - a![1]) * (c![0] - a![0])).toBe(0); }
  });
  it('Setzphase: 9 Steine je Spieler, danach Ziehen zu Nachbarn', () => {
    let s = R.start(2);
    expect(R.zuege(s)).toHaveLength(24);
    // Steine so setzen, dass keine Mühle entsteht
    const folge = [0, 1, 3, 2, 5, 4, 7, 6, 9, 8, 11, 10, 13, 12, 15, 14, 16, 18];
    for (const n of folge) { expect(R.erlaubt(s, z(null, n))).toBe(true); s = R.ziehe(s, z(null, n)); }
    expect(s.hand).toEqual([0, 0]);
    for (const x of R.zuege(s)) { expect(x.von).not.toBeNull(); expect(NACHBARN[x.von!]).toContain(x.nach); }
  });
  it('Mühle schließen und schlagen: nur Steine außerhalb von Mühlen', () => {
    // Spieler 0 zieht 3→2 und schließt 0-1-2; Spieler 1 hat eine Mühle 16-17-18 und einen freien Stein 12
    const s = stellung('01.0....' + '....1...' + '111.....', 0);
    s.brett[1] = 0; // 0,1 gehören Spieler 0
    const mitSchlag = R.zuege(s).filter((x) => x.von === 3 && x.nach === 2);
    expect(mitSchlag.map((x) => x.schlag).sort()).toEqual([12]);
    expect(R.erlaubt(s, z(3, 2, 16))).toBe(false);
    expect(R.erlaubt(s, z(3, 2, null))).toBe(false); // Schlag ist Pflicht
    const n = R.ziehe(s, z(3, 2, 12));
    expect(n.brett[12]).toBe(-1); expect(n.ohneMuehle).toBe(0);
  });
  it('Stehen alle gegnerischen Steine in Mühlen, darf einer daraus genommen werden', () => {
    const b = stellung('........' + '........' + '111.....');
    expect(schlagbar(b.brett, 1).sort()).toEqual([16, 17, 18]);
  });
  it('Zwei Mühlen zugleich: trotzdem nur ein Stein', () => {
    // 0 setzt auf 2 und schließt 0-1-2 und 2-3-4
    const s = stellung('00.00...' + '1.1.1.1.' + '1.1.1...', 0, [1, 0]);
    const zuege = R.zuege(s).filter((x) => x.nach === 2);
    expect(zuege.every((x) => x.schlag !== null)).toBe(true);
    const n = R.ziehe(s, zuege[0]!);
    expect(n.brett.filter((v) => v === 1)).toHaveLength(6);
  });
  it('Springen bei drei Steinen, nur für diesen Spieler', () => {
    const s = stellung('0.0.0...' + '1.1.1.1.' + '........', 0);
    const ziele = new Set(R.zuege(s).filter((x) => x.von === 0).map((x) => x.nach));
    expect(ziele.size).toBe(24 - 7); // jeder freie Punkt
    const t = R.ziehe(s, R.zuege(s).find((x) => x.von === 0 && x.nach === 20 && x.schlag === null)!);
    for (const x of R.zuege(t)) expect(NACHBARN[x.von!]).toContain(x.nach); // Gegner mit 4 Steinen zieht normal
  });
  it('Verloren mit zwei Steinen und wenn blockiert', () => {
    // 0 zieht 15 → 7, schließt 6-7-0 und nimmt einen von drei Steinen
    const s = stellung('0.....0.' + '.1.1.1.0' + '........', 0);
    const zug = R.zuege(s).find((x) => x.von === 15 && x.nach === 7)!;
    expect(zug.schlag).not.toBeNull();
    expect(R.ziehe(s, zug).ende).toEqual({ sieger: [0], grund: 'steine' });
    // Blockiert: Spieler 1 auf den Ecken außen, Spieler 0 macht mit 15 → 7 den letzten Nachbarn zu
    const b = stellung('1010101.' + '.......0' + '........', 0);
    const n2 = R.ziehe(b, z(15, 7));
    expect(R.zuege({ ...n2, ende: null })).toHaveLength(0);
    expect(n2.ende).toEqual({ sieger: [0], grund: 'blockiert' });
  });
  it('Remis bei dreifacher Wiederholung', () => {
    let s = stellung('0.......' + '1.......' + '0.0.1.1.', 0);
    s.brett[2] = 0; s.brett[4] = 1; // genug Steine, keine Mühlen
    const hin = [z(0, 1), z(8, 15), z(1, 0), z(15, 8)];
    let k = 0;
    while (!s.ende && k < 20) { const x = hin[k % 4]!; expect(R.erlaubt(s, x), JSON.stringify(x)).toBe(true); s = R.ziehe(s, x); k++; }
    expect(s.ende).toEqual({ sieger: [], grund: 'wiederholung' });
    expect(k).toBe(9);
  });
  it('1000 Partien Computer gegen Computer: nur erlaubte Züge, alle enden; Laden = Nachrechnen', () => {
    const zz = Strom.frisch();
    let siege = 0, remis = 0;
    for (let p = 0; p < 1000; p++) {
      const a = 1 + zz.zahl(3), b = 1 + zz.zahl(3);
      const beginner = zz.zahl(2);
      let s = R.start(2, { beginner });
      const kette: MuehleZug[] = [];
      for (let k = 0; k < 2000 && !R.ende(s); k++) {
        const x = waehle(s, s.amZug === 0 ? a : b, zz, { stufe: { ms: 1e9, tiefe: Math.min(2, s.amZug === 0 ? a : b) } });
        expect(R.erlaubt(s, x)).toBe(true);
        kette.push(x); s = R.ziehe(s, x);
      }
      expect(R.ende(s), `Partie ${p} endete nicht`).not.toBeNull();
      if (R.ende(s)!.sieger.length) siege++; else remis++;
      if (p % 50 === 0) expect(kette.reduce((t, x) => R.ziehe(t, x), R.start(2, { beginner }))).toEqual(s);
    }
    expect(siege + remis).toBe(1000);
  }, 300_000);
  it('Laden = Nachrechnen: dieselben Züge ergeben denselben Stand', () => {
    const zz = Strom.frisch();
    let s = R.start(2, { beginner: 1 }); const kette: MuehleZug[] = [];
    while (!R.ende(s)) { const x = waehle(s, 2, zz, { stufe: { ms: 1e9 } }); kette.push(x); s = R.ziehe(s, x); }
    let t = R.start(2, { beginner: 1 });
    for (const x of kette) t = R.ziehe(t, x);
    expect(t).toEqual(s);
  });
  it('Meister schlägt Anfänger fast immer und nutzt eine Mühle, die bereitsteht', () => {
    const zz = Strom.frisch();
    // Mühle in einem Zug möglich: 0 zieht 3 → 2
    const s = stellung('00.0....' + '1.1.1.1.' + '....0.0.', 0);
    const x = waehle(s, 5, zz, { stufe: { ms: 1e9, tiefe: 2 } });
    expect(x.nach === 2 && x.schlag !== null).toBe(true);
    let gewonnen = 0;
    for (let p = 0; p < 6; p++) {
      let t = R.start(2, { beginner: p % 2 });
      while (!R.ende(t)) t = R.ziehe(t, waehle(t, t.amZug === 0 ? 4 : 1, zz, { stufe: { ms: 1e9, tiefe: t.amZug === 0 ? 3 : 1 } }));
      if (R.ende(t)!.sieger[0] === 0) gewonnen++;
    }
    expect(gewonnen).toBeGreaterThanOrEqual(5);
  }, 120_000);
});
