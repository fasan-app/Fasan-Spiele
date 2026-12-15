// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest';
import { klemme, OMEGA_MAX, OMEGA_MIN, RAUSCHEN, simuliere } from '../src/spiele/gluecksrad/physik';

describe('Glücksrad-Physik', () => {
  it('rollt aus und bleibt stehen, mit vielen Anschlägen', () => {
    const b = simuliere(9, 0, 900);
    console.log('dauer', b.dauer.toFixed(1), 'anschlaege', b.anschlaege.length, 'ende', b.ende.toFixed(1), 'feld', b.feld);
    expect(b.dauer).toBeGreaterThan(3);
    expect(b.dauer).toBeLessThan(20);
    expect(b.anschlaege.length).toBeGreaterThan(15);
  });
  it('der Schwung entscheidet: stärkerer Schwung dreht deutlich weiter, jedes Feld kommt vor', () => {
    const weit = (o: number) => Math.abs(simuliere(24, 0, o).ende);
    expect(weit(OMEGA_MIN)).toBeGreaterThan(360 * 2);
    expect(weit(1400)).toBeGreaterThan(weit(700) * 1.3);
    expect(weit(OMEGA_MAX)).toBeGreaterThan(weit(1400) * 1.2);
    const felder = new Set<number>();
    for (let o = 600; o < 2400; o += 7) felder.add(simuliere(24, 0, o).feld);
    expect(felder.size).toBe(24);
  }, 120_000);
  it('Rauschen von ±6 % macht das Feld bei normalem Schwung unvorhersagbar (mehr als ein Viertel der Felder)', () => {
    const felder = new Set<number>();
    for (let u = 0; u < 1; u += 0.02) felder.add(simuliere(24, 0, 1200 * (1 + (u - 0.5) * RAUSCHEN)).feld);
    expect(felder.size).toBeGreaterThan(6);
  }, 60_000);
  it('klemmt Gesten auf den zulässigen Bereich', () => {
    expect(klemme(50)).toBe(OMEGA_MIN);
    expect(klemme(99999)).toBe(OMEGA_MAX);
    expect(klemme(1234)).toBe(1234);
  });
  it('die Zunge schnalzt je Zapfen genau einmal ab und schwingt danach auf beide Seiten', () => {
    const b = simuliere(24, 0, 900);
    expect(b.anschlaege.filter((a) => a.art === 'schnapp').length).toBeGreaterThan(40);
    expect(Math.min(...b.zunge)).toBeLessThan(-0.05);
    expect(Math.max(...b.zunge)).toBeGreaterThan(0.5);
  });
  it('Zunge bleibt im Rahmen, Bahn endet in Ruhe, Auslauf wird langsamer', () => {
    const b = simuliere(12, 5, 1000), st = b.anschlaege.filter((a) => a.art === 'stift').map((a) => a.v);
    expect(Math.max(...b.zunge)).toBeLessThan(8);
    expect(st.at(-1)!).toBeLessThan(st[0]! / 2);
    expect(Math.abs(b.winkel.at(-1)! - b.winkel.at(-20)!)).toBeLessThan(0.5);
  });
  it('jeder zulässige Schwung macht mindestens zwei volle Umdrehungen (Original: mindestens eine)', () => {
    for (const start of [0, 17.3, 123.4, 311]) for (const omega of [OMEGA_MIN, 450, 900, OMEGA_MAX]) {
      const b = simuliere(24, start, omega);
      expect(Math.abs(b.ende - start), `${start}/${omega}`).toBeGreaterThanOrEqual(720);
      expect(b.dauer, `${start}/${omega}`).toBeLessThan(15);
    }
  }, 60_000);
  it('ist deterministisch', () => {
    expect(simuliere(9, 3, 880).ende).toBe(simuliere(9, 3, 880).ende);
  });
});
