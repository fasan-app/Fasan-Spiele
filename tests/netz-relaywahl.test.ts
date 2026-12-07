// SPDX-License-Identifier: MPL-2.0
// Relay-Auswahl: reine Wahl und Messung gegen lokale Relays (nie gegen fremde). MPL-2.0
import { afterEach, describe, expect, it } from 'vitest';
import { messe, waehle, type Messung } from '../src/netz/relaywahl';
import { TestRelay } from './hilfen/relay';

const offen: TestRelay[] = [];
afterEach(async () => { for (const r of offen.splice(0)) await r.stoppen(); });
const m = (url: string, ok: boolean, ms: number): Messung => ({ url, ok, ms });

describe('waehle', () => {
  it('nimmt die schnellsten erreichbaren, höchstens n', () => {
    const r = waehle([m('wss://a', true, 300), m('wss://b', true, 50), m('wss://c', false, 10), m('wss://d', true, 120), m('wss://e', true, 90)], 3);
    expect(r).toEqual(['wss://b', 'wss://e', 'wss://d']);
  });
  it('gleiche Zeit: feste Reihenfolge nach Adresse', () => {
    expect(waehle([m('wss://b', true, 5), m('wss://a', true, 5)], 2)).toEqual(['wss://a', 'wss://b']);
  });
  it('zu wenige erreichbar: die Vorgabe füllt auf mindestens 3 auf, ohne Doppelte', () => {
    const r = waehle([m('wss://a', true, 5)], 5, ['wss://a', 'wss://x', 'wss://y', 'wss://z']);
    expect(r).toEqual(['wss://a', 'wss://x', 'wss://y']);
  });
  it('nichts erreichbar: Vorgabe', () => {
    expect(waehle([m('wss://a', false, 4000)], 5, ['wss://x', 'wss://y', 'wss://z'])).toEqual(['wss://x', 'wss://y', 'wss://z']);
  });
});

describe('messe', () => {
  it('erreichbares lokales Relay ist ok, totes Ziel und stummes Ziel nicht', async () => {
    const r = await new TestRelay().starten(); offen.push(r);
    const gut = await messe(r.url, { frist: 1500 });
    expect(gut.ok).toBe(true);
    expect(gut.ms).toBeLessThan(1500);
    const tot = await messe('ws://127.0.0.1:1', { frist: 800 });
    expect(tot.ok).toBe(false);
  });
});
