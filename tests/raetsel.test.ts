// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Tests der Rätselregeln: Lösbarkeit, Regeln, Zufallsläufe ohne Fehler. MPL-2.0
import { describe, expect, it } from 'vitest';
import { Strom } from '../src/kern/zufall';
import * as L from '../src/spiele/lichter/regeln';
import * as Z from '../src/spiele/z2048/regeln';
import * as M from '../src/spiele/minen/regeln';
import * as S from '../src/spiele/schiebe/regeln';

describe('Lichter-Puzzle', () => {
  it('jede Aufgabe ist mit ihrer Lösung lösbar', () => {
    const st = Strom.frisch();
    for (let k = 0; k < 200; k++) {
      const a = L.neu(st);
      expect(a.an.some(Boolean)).toBe(true);
      expect(a.loesung.reduce((an, i) => L.druecke(an, i), a.an).every((x) => !x)).toBe(true);
    }
  });
});

describe('2048', () => {
  it('Reihen verschmelzen je Stein höchstens einmal', () => {
    expect(Z.reihe([2, 2, 4, 0])).toEqual({ r: [4, 4, 0, 0], p: 4 });
    expect(Z.reihe([2, 2, 2, 2])).toEqual({ r: [4, 4, 0, 0], p: 8 });
    expect(Z.reihe([4, 0, 4, 8])).toEqual({ r: [8, 8, 0, 0], p: 8 });
  });
  it('gleicher Samen + gleiche Züge = gleiche Partie; Zufallsläufe enden sauber', () => {
    const zuege: Z.Richtung[] = ['links', 'hoch', 'rechts', 'runter'];
    const lauf = (samen: string, st: Strom) => {
      let s = Z.start(samen);
      for (let k = 0; k < 3000 && !s.vorbei; k++) s = Z.schiebe(s, zuege[st.zahl(4)]!) ?? s;
      return s;
    };
    const a = lauf('ab'.repeat(16), new Strom(new Uint8Array(32).fill(1)));
    const b = lauf('ab'.repeat(16), new Strom(new Uint8Array(32).fill(1)));
    expect(a).toEqual(b);
    for (let k = 0; k < 50; k++) {
      const s = lauf(Math.random().toString(16).slice(2).padEnd(32, '0'), Strom.frisch());
      expect(s.feld.every((v) => v === 0 || (v & (v - 1)) === 0)).toBe(true);
    }
  });
});

describe('Minensuche', () => {
  it('erster Zug ist immer sicher und öffnet eine Fläche', () => {
    const st = Strom.frisch();
    for (let k = 0; k < 300; k++) {
      const i = st.zahl(81);
      const s = M.aufdecken(M.leer(9, 9, 10), i, st);
      expect(s.ende).not.toBe('verloren');
      expect(s.mine.filter(Boolean)).toHaveLength(10);
      expect(M.zahl(s, i)).toBe(0);
    }
  });
  it('Zufallsspiele enden gewonnen oder verloren, nie im Fehler', () => {
    const st = Strom.frisch();
    for (let k = 0; k < 200; k++) {
      let s = M.leer(9, 9, 10);
      while (!s.ende) {
        const zu = s.offen.flatMap((o, i) => (o ? [] : [i]));
        s = M.aufdecken(s, zu[st.zahl(zu.length)]!, st);
      }
    }
  });
});

describe('Schiebepuzzle', () => {
  it('gemischt, nicht gelöst; ungültige Tipps werden abgelehnt', () => {
    const s = S.neu(Strom.frisch());
    expect(S.geloest(s)).toBe(false);
    expect([...s.feld].sort((a, b) => a - b)).toEqual([...Array(16).keys()]);
    const l = s.feld.indexOf(0);
    const diagonal = l < 12 ? (l % 4 < 3 ? l + 5 : l + 3) : (l % 4 < 3 ? l - 3 : l - 5);
    expect(S.tippe(s, diagonal)).toBeNull();
  });
});

import { einmaleins, kopfrechnen } from '../src/spiele/rechnen/aufgaben';
describe('Rechenaufgaben', () => {
  it('Ergebnisse sind ganze Zahlen ≥ 0 und passen zum Text', () => {
    const st = Strom.frisch();
    for (let k = 0; k < 5000; k++) {
      for (const a of [einmaleins(st), kopfrechnen(st)]) {
        expect(Number.isInteger(a.loesung) && a.loesung >= 0).toBe(true);
        const [x, op, y] = a.text.split(' ');
        const r = op === '+' ? +x! + +y! : op === '−' ? +x! - +y! : op === '·' ? +x! * +y! : +x! / +y!;
        expect(r).toBe(a.loesung);
      }
    }
  });
});
