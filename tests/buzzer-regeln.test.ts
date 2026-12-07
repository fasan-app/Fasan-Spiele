// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Rahmen-Regeln des Buzzers: jeder Mitspieler darf die Runde beenden (fällt Platz 0 aus, endet sie trotzdem).
import { describe, expect, it } from 'vitest';
import { Zugkette, type Kopf } from '../src/kern/zugkette';
import { buzzerRegeln } from '../src/spiele/buzzer/regeln';

const spieler = ['a'.repeat(64), 'b'.repeat(64), 'c'.repeat(64)];
const kopf: Kopf = { partie: 'raum/1', spiel: 'buzzer', regelVersion: 1, spieler, optionen: {}, mindestApp: 1 };

describe('Buzzer-Rahmen', () => {
  it('jeder Mitspieler darf „fertig“ ziehen, auch nicht Platz 0', () => {
    for (const von of spieler) {
      const k = new Zugkette(kopf, buzzerRegeln);
      expect(k.anhaengen(k.naechstes(von, 'fertig'))).toEqual({ ok: true });
      expect(buzzerRegeln.ende(k.zustand)).not.toBeNull();
    }
  });
  it('Fremde dürfen nicht, nach dem Ende geht nichts mehr', () => {
    const k = new Zugkette(kopf, buzzerRegeln);
    expect(k.anhaengen(k.naechstes('d'.repeat(64), 'fertig')).ok).toBe(false);
    expect(k.anhaengen(k.naechstes(spieler[1]!, 'fertig'))).toEqual({ ok: true });
    expect(k.anhaengen(k.naechstes(spieler[2]!, 'fertig')).ok).toBe(false);
  });
});
