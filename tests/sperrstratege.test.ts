// SPDX-License-Identifier: MPL-2.0
// Sperrsteine-Stratege (Stufe 5): Entscheidungen folgen festen Regeln – gegen den gefährlichsten Gegner, Sperrsteine auf dessen Weg,
// nicht auf den eigenen, Schlagen der gegnerischen Spitze vor bloßem Vorrücken. Nur erfundene Stellungen.
import { describe, expect, it } from 'vitest';
import { regeln, feldBei, type S } from '../src/spiele/sperrsteine/regeln';
import { abstand, strategeZug, weg, zielGegner } from '../src/spiele/sperrsteine/stratege';

function stellung(n: number, fig: number[][], aktiv: number, phase: S['phase'], augen = 0, sperren?: number[]): S {
  const s = regeln.start(n, { beginner: 0 }) as S;
  return { ...s, fig: fig.map((f) => [...f, ...Array(5 - f.length).fill(-1)]), aktiv, phase, augen, sperren: (sperren ?? s.sperren).slice().sort((a, b) => a - b) };
}

describe('Sperrsteine-Stratege', () => {
  it('zielt auf den Gegner, der dem Sieg am nächsten ist', () => {
    const s = stellung(3, [[], [feldBei(10, 8)], [feldBei(2, 2)]], 0, 'sperre');
    expect(zielGegner(s, 0)).toBe(1);
  });
  it('setzt den Sperrstein auf den Weg des führenden Gegners, nicht auf den des abgeschlagenen', () => {
    const s = stellung(3, [[], [feldBei(10, 8)], [feldBei(2, 2)]], 0, 'sperre');
    const e = strategeZug(s);
    expect(e.zug.t).toBe('sperre');
    const f = (e.zug as { feld: number }).feld, neu = [...s.sperren, f].sort((a, b) => a - b), t: S = { ...s, sperren: neu };
    const d0 = abstand(s.sperren), d1 = abstand(neu);
    const fuehrend = weg(t, 1, d1) - weg(s, 1, d0), hinten = weg(t, 2, d1) - weg(s, 2, d0);
    expect(fuehrend, e.grund).toBeGreaterThan(0);
    expect(fuehrend).toBeGreaterThanOrEqual(hinten);
    expect(e.grund).toContain('target=2');
  });
  it('blockiert sich nicht selbst, wenn es gleich gute Felder gibt', () => {
    const s = stellung(2, [[feldBei(16, 10)], [feldBei(8, 8)]], 0, 'sperre');
    const e = strategeZug(s), f = (e.zug as { feld: number }).feld, neu = [...s.sperren, f].sort((a, b) => a - b);
    expect(weg({ ...s, sperren: neu }, 0, abstand(neu)) - weg(s, 0, abstand(s.sperren)), e.grund).toBe(0);
  });
  it('schlägt die Spitze des Ziel-Gegners, statt nur vorzurücken', () => {
    // eigene Figur bei (4,6), Spitze von Spieler 2 bei (6,6): mit einer 2 geschlagen
    const s = stellung(2, [[feldBei(4, 6), feldBei(0, 2)], [feldBei(6, 6)]], 0, 'zug', 2);
    const e = strategeZug(s);
    expect(e.zug, e.grund).toEqual({ t: 'zug', von: feldBei(4, 6), nach: feldBei(6, 6) });
    expect(e.grund).toContain('hit=2(target)');
  });
  it('gewinnt, wenn es geht', () => {
    const s = stellung(2, [[feldBei(6, 12), feldBei(8, 2)], [feldBei(8, 8)]], 0, 'zug', 3, []);
    expect(strategeZug(s).zug).toEqual({ t: 'zug', von: feldBei(6, 12), nach: feldBei(8, 13) });
  });
});
