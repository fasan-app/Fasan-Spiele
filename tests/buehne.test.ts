// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { midi, lesen, spur, urteil, naechste, sterne, multiplikator, BAHNEN, type Instrument, type Stufe } from '../src/spiele/buehne/noten';
import { LIEDER } from '../src/spiele/buehne/lieder';

describe('Bühne', () => {
  it('liest Töne deutsch', () => {
    expect(midi('C4')).toBe(60); expect(midi('A4')).toBe(69); expect(midi('H3')).toBe(59);
    expect(midi('Fis4')).toBe(66); expect(midi('Es4')).toBe(63); expect(midi('Dis5')).toBe(75);
    const t = lesen('C4 D4/ E4. r- G4~');
    expect(t.map((x) => [x.midi, x.beginn, x.laenge])).toEqual([[60, 0, 1], [62, 1, 0.5], [64, 1.5, 1.5], [null, 3, 2], [67, 5, 4]]);
  });
  it('alle Lieder sind lesbar und haben volle Takte bis auf Auftakte', () => {
    for (const l of LIEDER) {
      expect(l.melodie.length).toBeGreaterThan(8);
      const ende = Math.max(...l.melodie.map((t) => t.beginn + t.laenge));
      expect(ende).toBeGreaterThan(4);
    }
  });
  it('baut für jedes Lied, Instrument und jede Stufe eine gültige Spur', () => {
    for (const l of LIEDER) for (const i of ['gitarre', 'schlagzeug', 'klavier', 'geige'] as Instrument[]) for (const s of [0, 1, 2, 3] as Stufe[]) {
      const n = spur(l, i, s);
      expect(n.length).toBeGreaterThan(5);
      for (const x of n) { expect(x.bahn).toBeGreaterThanOrEqual(0); expect(x.bahn).toBeLessThan(BAHNEN[i][s]!); expect(x.zeit).toBeGreaterThanOrEqual(0); }
      for (let k = 1; k < n.length; k++) expect(n[k]!.zeit).toBeGreaterThanOrEqual(n[k - 1]!.zeit);
      if (s > 0) expect(n.length).toBeGreaterThanOrEqual(spur(l, i, (s - 1) as Stufe).length);
    }
  });
  it('höhere Töne liegen nie links von tieferen', () => {
    const n = spur(LIEDER.find((l) => l.id === 'freude')!, 'gitarre', 2);
    for (const a of n) for (const b of n) if (a.klang < b.klang) expect(a.bahn).toBeLessThanOrEqual(b.bahn);
  });
  it('bewertet Zeitabstände und findet die passende Note', () => {
    expect(urteil(0.02)).toBe('perfekt'); expect(urteil(-0.08)).toBe('gut'); expect(urteil(0.13)).toBe('knapp'); expect(urteil(0.2)).toBe('daneben');
    const noten = [{ bahn: 0, zeit: 1, halten: 0, klang: 60 }, { bahn: 1, zeit: 1.05, halten: 0, klang: 62 }, { bahn: 0, zeit: 1.1, halten: 0, klang: 60 }];
    expect(naechste(noten, [true, true, true], 0, 1.09)).toBe(2);
    expect(naechste(noten, [true, true, false], 0, 1.09)).toBe(0);
    expect(naechste(noten, [true, true, true], 1, 2)).toBe(-1);
    expect(multiplikator(0)).toBe(1); expect(multiplikator(35)).toBe(4);
    expect(sterne(1, 1)).toBe(5); expect(sterne(0.5, 0)).toBe(1);
  });
});
