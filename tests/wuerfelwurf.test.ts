// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest';
import { dreh, obenAuf, wurfBahn, type M3 } from '../src/ui/wuerfelwurf';

const zufall = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const winkelZwischen = (a: M3, b: M3) => { const spur = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] + a[7] * b[7] + a[8] * b[8]; return Math.acos(Math.max(-1, Math.min(1, (spur - 1) / 2))); };

describe('Würfelwurf', () => {
  it('bleibt immer auf der vorgegebenen Zahl liegen, flach und in Ruhe', () => {
    for (let seed = 1; seed < 200; seed++) for (let a = 1; a <= 6; a++) {
      const b = wurfBahn(a, 40, 300, 600, 180, 250, zufall(seed * 7 + a));
      const letzt = b.bilder.at(-1)!;
      expect(obenAuf(letzt.m)).toBe(a);
      expect(Math.max(Math.abs(letzt.m[6]), Math.abs(letzt.m[7]), Math.abs(letzt.m[8]))).toBeCloseTo(1, 6); // eine Fläche liegt genau oben
      expect(letzt.h).toBeCloseTo(0, 6);
    }
  });
  it('keine Sprünge: Lage und Drehung ändern sich je Bild stetig, nie unter dem Tisch', () => {
    for (let seed = 1; seed < 60; seed++) {
      const b = wurfBahn(1 + (seed % 6), 40, 300, 600, 180, 250, zufall(seed));
      for (let i = 1; i < b.bilder.length; i++) {
        const p = b.bilder[i - 1]!, q = b.bilder[i]!;
        expect(winkelZwischen(p.m, q.m)).toBeLessThan(0.5); // höchstens ~29° je Bild bei 60 Bildern/s
        expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(40);
        expect(q.h).toBeGreaterThanOrEqual(-1e-9);
      }
    }
  });
  it('springt mehrmals mit abnehmender Wucht und dauert wie ein echter Wurf', () => {
    const b = wurfBahn(4, 40, 300, 600, 180, 250, zufall(3));
    const boden = b.aufschlaege.filter((x) => x.art === 'boden');
    expect(boden.length).toBe(4);
    for (let i = 1; i < boden.length; i++) expect(boden[i]!.staerke).toBeLessThan(boden[i - 1]!.staerke);
    expect(b.dauer).toBeGreaterThan(0.8);
    expect(b.dauer).toBeLessThan(2);
  });
  it('aus der Hand: beginnt genau in der gehaltenen Lage und Höhe, endet trotzdem auf der Zahl', () => {
    for (let seed = 1; seed < 60; seed++) {
      const m = dreh(0.6, 0.8, 0, seed * 0.37), b = wurfBahn(1 + (seed % 6), 40, 200, 300, 120, 150, zufall(seed), 60, { m, h: 50, hub: 0.3 });
      expect(winkelZwischen(b.bilder[0]!.m, m)).toBeLessThan(1e-6);
      expect(b.bilder[0]!.h).toBeCloseTo(50, 6);
      expect(obenAuf(b.bilder.at(-1)!.m)).toBe(1 + (seed % 6));
      for (let i = 1; i < b.bilder.length; i++) expect(winkelZwischen(b.bilder[i - 1]!.m, b.bilder[i]!.m)).toBeLessThan(0.6);
    }
  });
});
