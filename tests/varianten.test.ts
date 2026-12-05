// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Regelsätze und Wertung nach Klasse. MPL-2.0
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { bereinige, klasse, gewertet, FREI, type Varianten } from '../src/kern/varianten';
import { _zuruecksetzen } from '../src/kern/speicher';
import { bilanz, buchen } from '../src/kern/wertung';

const V: Varianten = {
  felder: { runden: { werte: [1, 3, 5], standard: 3 }, joker: { werte: ['an', 'aus'], standard: 'an' } },
  vorlagen: { standard: { runden: 3, joker: 'an' }, kurz: { runden: 1, joker: 'an' } },
};

describe('Regelsätze', () => {
  it('ergänzt Standardwerte und lässt Gültiges unverändert', () => {
    expect(bereinige(V, undefined)).toEqual({ runden: 3, joker: 'an' });
    expect(bereinige(V, { runden: 5 })).toEqual({ runden: 5, joker: 'an' });
  });
  it('lehnt Unbekanntes und Ungültiges ab, auch Fremdes wie __proto__ und falsche Typen', () => {
    expect(() => bereinige(V, { runden: 4 })).toThrow();
    expect(() => bereinige(V, { runden: '3' })).toThrow();
    expect(() => bereinige(V, { zusatz: 1 })).toThrow();
    expect(() => bereinige(V, JSON.parse('{"__proto__": 1}'))).toThrow();
    expect(() => bereinige(V, 'x')).toThrow();
    expect(() => bereinige(V, [])).toThrow();
  });
  it('Klasse: genau eine Vorlage zählt, jede andere Mischung ist frei', () => {
    expect(klasse(V, bereinige(V, {}))).toBe('standard');
    expect(klasse(V, bereinige(V, { runden: 1 }))).toBe('kurz');
    expect(klasse(V, bereinige(V, { runden: 5 }))).toBe(FREI);
    expect(klasse(V, bereinige(V, { joker: 'aus' }))).toBe(FREI);
    expect(gewertet('standard')).toBe(true); expect(gewertet(FREI)).toBe(false);
  });
  it('Wertung: getrennt je Klasse, frei wird nie gebucht', async () => {
    _zuruecksetzen();
    expect(await buchen('gluecksrad', FREI, 'sieg', 900)).toBeNull();
    await buchen('gluecksrad', 'standard', 'sieg', 1200); await buchen('gluecksrad', 'standard', 'niederlage', 300); await buchen('gluecksrad', 'kurz', 'unentschieden', 50);
    expect(await bilanz('gluecksrad', 'standard')).toEqual({ siege: 1, unentschieden: 0, niederlagen: 1, punkte: 1500, partien: 2 });
    expect(await bilanz('gluecksrad', 'kurz')).toEqual({ siege: 0, unentschieden: 1, niederlagen: 0, punkte: 50, partien: 1 });
    expect(await bilanz('gluecksrad', FREI)).toEqual({ siege: 0, unentschieden: 0, niederlagen: 0, punkte: 0, partien: 0 });
  });
});
