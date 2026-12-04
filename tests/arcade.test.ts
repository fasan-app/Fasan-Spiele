// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { leereEingabe, zufall, type Arcade } from '../src/spiele/arcade/motor';
import { Rekorder, nachrechnen, Abspieler, kurz, lang } from '../src/spiele/arcade/aufnahme';
import { Mauerbrecher } from '../src/spiele/arcade/mauerbrecher';
import { Paddel } from '../src/spiele/arcade/paddel';
import { Weltraum } from '../src/spiele/arcade/weltraum';
import { Stadtschutz } from '../src/spiele/arcade/stadtschutz';
import { Flattern, Wuestenlauf } from '../src/spiele/arcade/flattern';

const SPIELE: [string, (o: number, s: number) => Arcade][] = [
  ['Mauerbrecher', (o, s) => new Mauerbrecher(o, s)], ['Paddel', (o, s) => new Paddel(o, s)], ['Weltraum', (o, s) => new Weltraum(o, s)],
  ['Stadtschutz', (o, s) => new Stadtschutz(o, s)], ['Flattern', (o, s) => new Flattern(o, s)], ['Wüstenlauf', (o, s) => new Wuestenlauf(o, s)],
];

/** Spielt mit zufälligen Eingaben; gibt den Verlauf der Punkte zurück. */
function lauf(neu: (o: number, s: number) => Arcade, stufe: number, samen: number, schritte: number) {
  const sp = neu(stufe, samen), r = zufall(samen * 7 + 1), e = leereEingabe(), verlauf: number[] = [];
  for (let i = 0; i < schritte && !sp.vorbei; i++) {
    if (i % 30 === 0) { e.gedrueckt = r() < 0.6; e.x = e.gedrueckt ? r() * sp.W : null; e.y = e.gedrueckt ? r() * sp.H : null; e.tipp = e.gedrueckt; }
    else e.tipp = false;
    e.links = r() < 0.05; e.rechts = r() < 0.05;
    sp.schritt(1 / 120, e);
    sp.klaenge.length = 0;
    expect(Number.isFinite(sp.punkte)).toBe(true);
    if (i % 200 === 0) verlauf.push(sp.punkte);
  }
  return verlauf;
}

describe('Arcade', () => {
  for (const [name, neu] of SPIELE) {
    it(`${name}: 200 Zufallsläufe ohne Fehler, Punkte nie negativ`, () => {
      for (let k = 0; k < 200; k++) {
        const v = lauf(neu, k % 3, k + 1, 3000);
        expect(v.every((p) => p >= 0)).toBe(true);
      }
    }, 30_000); // rechenlastig: unter paralleler Last sonst über 5 s
    it(`${name}: gleicher Samen, gleicher Ablauf`, () => {
      expect(lauf(neu, 1, 42, 4000)).toEqual(lauf(neu, 1, 42, 4000));
    });
  }
  it('Wiederholung: Nachrechnen aus den Eingaben ergibt exakt dieselbe Partie', () => {
    for (const [, neu] of SPIELE) for (let k = 1; k <= 20; k++) {
      const sp = neu(k % 3, k * 13), rek = new Rekorder(), r = zufall(k), e = leereEingabe();
      for (let i = 0; i < 6000 && !sp.vorbei; i++) {
        if (i % 17 === 0) { e.gedrueckt = r() < 0.6; e.x = e.gedrueckt ? r() * sp.W : null; e.y = e.gedrueckt ? r() * sp.H : null; }
        e.tipp = i % 17 === 0 && e.gedrueckt; e.wisch = r() < 0.01 ? 'l' : null;
        rek.merke(e); sp.schritt(1 / 120, e); sp.klaenge.length = 0;
      }
      const a = { v: 1 as const, id: 'x', option: k % 3, samen: k * 13, schritte: rek.schritt, punkte: sp.punkte, zeit: 0, aenderungen: rek.aenderungen };
      expect(nachrechnen(neu, a).punkte).toBe(sp.punkte);
      const ab = new Abspieler(neu, a); ab.gehe(a.schritte); ab.gehe(a.schritte >> 1); ab.gehe(a.schritte);
      expect(ab.spiel.punkte).toBe(sp.punkte);
    }
    const e = { ...leereEingabe(), x: 12.5, y: 3, gedrueckt: true, aktion: true, wisch: 'o' as const };
    expect(lang(kurz(e))).toEqual(e);
  });
  it('Paddel: der Computer ist schlagbar, aber nicht wehrlos', () => {
    // perfekter Spieler, der immer unter dem Ball steht
    let gewonnen = 0;
    for (let s = 1; s <= 10; s++) {
      const p = new Paddel(1, s), e = leereEingabe();
      for (let i = 0; i < 120 * 300 && !p.vorbei; i++) { e.x = (p as unknown as { ball: { x: number } }).ball.x; p.schritt(1 / 120, e); }
      if (p.punkte >= 1000) gewonnen++;
    }
    expect(gewonnen).toBeGreaterThan(5);
  });
});
