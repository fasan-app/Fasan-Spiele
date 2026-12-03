// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Speicher und Messung mit nachgebildeter IndexedDB. MPL-2.0
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { _zuruecksetzen, anhaengen, lesen, schreiben } from '../src/kern/speicher';
import { bilanz, median, type Ergebnis } from '../src/kern/messung';

describe('Speicher', () => {
  it('schreibt und liest; Proxys (wie Svelte-Zustand) werden als einfache Daten gespeichert', async () => {
    _zuruecksetzen();
    const proxy = new Proxy({ a: 1, b: [2, 3] }, {});
    await schreiben('x', proxy);
    expect(await lesen('x')).toEqual({ a: 1, b: [2, 3] });
    await anhaengen('l', new Proxy({ n: 1 }, {}));
    expect(await anhaengen('l', { n: 2 })).toEqual([{ n: 1 }, { n: 2 }]);
  });
});

describe('Messung', () => {
  const e = (art: Ergebnis['art'], wert: number, geraet = 'g1'): Ergebnis => ({ spiel: 'reaktion', art, wert, zeit: 0, geraet });
  it('Bilanz: Vortest gegen letzten Nachtest, nur dasselbe Gerät', () => {
    const l = [e('vortest', 400), e('training', 350), e('nachtest', 320), e('nachtest', 200, 'anderes')];
    const b = bilanz(l, 'g1', { einheit: 'ms', besser: 'kleiner' });
    expect(b.vorher).toBe(400); expect(b.nachher).toBe(320); expect(b.besser).toBe(true);
    expect(b.aenderung).toBeCloseTo(20);
    expect(b.bestes).toBe(320);
  });
  it('Median ist robust gegen Ausreißer', () => { expect(median([300, 310, 2000, 290, 305])).toBe(305); });
});
