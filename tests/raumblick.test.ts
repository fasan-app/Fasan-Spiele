// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { Strom } from '../src/kern/zufall';
import { baue, DREHUNGEN, drehe, spiegle, deckungsgleich, form, ansicht, drehAufgabe, ansichtAufgabe, type Figur } from '../src/spiele/raumblick/figuren';

describe('Raumblick', () => {
  const z = Strom.ausText('ab'.repeat(32));
  it('hat genau 24 Würfeldrehungen, alle mit Determinante 1', () => {
    expect(DREHUNGEN.length).toBe(24);
    for (const m of DREHUNGEN) {
      const d = m[0]![0]! * (m[1]![1]! * m[2]![2]! - m[1]![2]! * m[2]![1]!) - m[0]![1]! * (m[1]![0]! * m[2]![2]! - m[1]![2]! * m[2]![0]!) + m[0]![2]! * (m[1]![0]! * m[2]![1]! - m[1]![1]! * m[2]![0]!);
      expect(d).toBe(1);
    }
  });
  it('baut zusammenhängende, räumliche Figuren ohne Überlappung', () => {
    for (let i = 0; i < 300; i++) {
      const f = baue(z);
      expect(new Set(f.map((p) => p.join())).size).toBe(f.length);
      for (let k = 1; k < f.length; k++) expect(f[k]!.reduce((s, v, j) => s + Math.abs(v - f[k - 1]![j]!), 0)).toBe(1);
    }
  });
  it('Drehung bleibt deckungsgleich, Spiegelbild meistens nicht', () => {
    let chiral = 0;
    for (let i = 0; i < 200; i++) {
      const f = baue(z);
      expect(deckungsgleich(f, drehe(f, DREHUNGEN[i % 24]!))).toBe(true);
      if (!deckungsgleich(f, spiegle(f))) chiral++;
    }
    expect(chiral).toBeGreaterThan(150);
  });
  it('Aufgaben haben genau eine richtige Antwort', () => {
    for (let i = 0; i < 300; i++) {
      const a = drehAufgabe(z, i % 2 === 0);
      const passend = (a.optionen as Figur[]).filter((o) => deckungsgleich(o, a.vorlage));
      expect(passend.length).toBe(1);
      expect(deckungsgleich(a.optionen[a.richtig] as Figur, a.vorlage)).toBe(true);
      const b = ansichtAufgabe(z, i % 2 === 0);
      const echt = ansicht(b.vorlage, b.seite!).join(';');
      expect((b.optionen as string[][]).filter((o) => o.join(';') === echt).length).toBe(1);
      expect((b.optionen[b.richtig] as string[]).join(';')).toBe(echt);
    }
  });
  it('Ansichten: vorn und hinten sind Spiegelbilder', () => {
    const f = baue(z), v = ansicht(f, 'vorn'), h = ansicht(f, 'hinten');
    const w = Math.max(...v.map((c) => Number(c.split(',')[0])));
    expect(h).toEqual(v.map((c) => { const [a, b] = c.split(',').map(Number); return `${w - a!},${b}`; }).sort());
    expect(form(f)).toBe(form(f));
  });
});
