// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest';
import { neuerRekord } from '../src/ui/rueckmeldung';

describe('Fanfare nur bei Rekord', () => {
  it('besser als früher zählt', () => expect(neuerRekord(120, 100)).toBe(true));
  it('gleich oder schlechter zählt nicht', () => { expect(neuerRekord(100, 100)).toBe(false); expect(neuerRekord(20, 100)).toBe(false); });
  it('die allererste Partie wird nicht gefeiert', () => expect(neuerRekord(50, 0)).toBe(false));
});
