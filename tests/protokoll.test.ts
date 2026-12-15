// SPDX-License-Identifier: MPL-2.0
import { beforeEach, describe, expect, it } from 'vitest';
import { _zuruecksetzen as speicherNull } from '../src/kern/speicher';
import { HOECHSTENS, protokolliere, protokollLeeren, protokollLesen, protokollText, _zuruecksetzen } from '../src/kern/protokoll';

beforeEach(() => { speicherNull(); _zuruecksetzen(); });

describe('Protokoll', () => {
  it('trägt ein und liest in Reihenfolge', async () => {
    protokolliere('gluecksrad', 'zug', 'seat=2 guess=AUS DER HAUT FAHREN');
    protokolliere('gluecksrad', 'ki', 'level=3');
    const z = await protokollLesen();
    expect(z.map((x) => x.art)).toEqual(['zug', 'ki']);
    expect(protokollText(z)).toContain('gluecksrad/zug seat=2 guess=AUS DER HAUT FAHREN');
  });
  it('kürzt Zeilenumbrüche und lange Texte', async () => {
    protokolliere('x', 'a', 'eins\nzwei   drei' + 'y'.repeat(400));
    const [z] = await protokollLesen();
    expect(z!.text.includes('\n')).toBe(false);
    expect(z!.text.length).toBeLessThanOrEqual(300);
  });
  it('hält höchstens HOECHSTENS Zeilen (Ring)', async () => {
    for (let i = 0; i < HOECHSTENS + 50; i++) protokolliere('x', 'n', String(i));
    const z = await protokollLesen();
    expect(z.length).toBe(HOECHSTENS);
    expect(z[z.length - 1]!.text).toBe(String(HOECHSTENS + 49));
  });
  it('leeren', async () => {
    protokolliere('x', 'a', 'b');
    await protokollLeeren();
    expect(await protokollLesen()).toEqual([]);
  });
});
