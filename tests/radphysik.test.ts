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
  it('jeder Dreh macht mindestens eine volle Umdrehung (Original: sonst wird neu gedreht); die schwächste Geste, die bahnZu zulässt, reicht weit darüber', () => {
    // bahnZu klemmt jeden Wunsch auf 520–1500 °/s und weicht höchstens bis 0,8 · 520 aus: schwächere Gesten gibt es nicht
    for (const start of [0, 17.3, 123.4, 311]) for (const omega of [416, 450, 520, 900, 1500]) {
      const b = simuliere(24, start, omega);
      expect(Math.abs(b.ende - start), `${start}/${omega}`).toBeGreaterThanOrEqual(360);
    }
    for (let ziel = 0; ziel < 24; ziel += 5) {
      const b = bahnZu(24, ziel, 40, 1); // winziger Wunsch (schwacher Wisch)
      expect(Math.abs(b.ende - 40)).toBeGreaterThanOrEqual(360);
    }
  }, 60_000);
  it('ist deterministisch', () => {
    expect(simuliere(9, 3, 880).ende).toBe(simuliere(9, 3, 880).ende);
  });
});
