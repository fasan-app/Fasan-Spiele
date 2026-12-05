// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest';
import { bahnZu, feldVon, simuliere } from '../src/spiele/gluecksrad/physik';

describe('Glücksrad-Physik', () => {
  it('rollt aus und bleibt stehen, mit vielen Anschlägen', () => {
    const b = simuliere(9, 0, 900);
    console.log('dauer', b.dauer.toFixed(1), 'anschlaege', b.anschlaege.length, 'ende', b.ende.toFixed(1), 'feld', b.feld);
    expect(b.dauer).toBeGreaterThan(3);
    expect(b.dauer).toBeLessThan(20);
    expect(b.anschlaege.length).toBeGreaterThan(15);
  });
  it('trifft jedes Zielfeld, für mehrere Feldzahlen und Wünsche', () => {
    for (const n of [9, 12, 16]) for (let z = 0; z < n; z++) for (const wunsch of [650, 900, 1250]) {
      const b = bahnZu(n, z, 17.3, wunsch);
      expect(feldVon(b.ende, n)).toBe(z);
    }
  }, 120_000);
  it('Zunge bleibt im Rahmen, Bahn endet in Ruhe, Auslauf wird langsamer', () => {
    const b = simuliere(12, 5, 1000), st = b.anschlaege.filter((a) => a.art === 'stift').map((a) => a.v);
    expect(Math.max(...b.zunge)).toBeLessThan(8);
    expect(st.at(-1)!).toBeLessThan(st[0]! / 2);
    expect(Math.abs(b.winkel.at(-1)! - b.winkel.at(-20)!)).toBeLessThan(0.5);
  });
  it('ist deterministisch', () => {
    expect(simuliere(9, 3, 880).ende).toBe(simuliere(9, 3, 880).ende);
  });
});
