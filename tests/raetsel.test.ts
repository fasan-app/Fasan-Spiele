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

import * as SN from '../src/spiele/schlange/regeln';
import * as FL from '../src/spiele/fluten/regeln';
import * as BL from '../src/spiele/bloecke/regeln';
import { WOERTER } from '../src/spiele/wortraten/woerter';
describe('Schlange, Fluten, Blöcke, Wörter', () => {
  it('Schlange: Umkehr ignoriert, Wand beendet, Äpfel nie im Körper', () => {
    let s = SN.start('cd'.repeat(16));
    s = SN.schritt(s, 3); // links = Umkehr → ignoriert
    expect(s.richtung).toBe(1);
    const st = Strom.frisch();
    for (let k = 0; k < 300 && !s.ende; k++) {
      s = SN.schritt(s, st.zahl(4) as SN.Richtung);
      expect(s.koerper.some(([x, y]) => x === s.apfel[0] && y === s.apfel[1]) && !s.ende).toBe(false);
    }
    let w = SN.start('ef'.repeat(16));
    for (let k = 0; k < 20; k++) w = SN.schritt(w);
    expect(w.ende).toBe(true);
  });
  it('Fluten: immer lösbar durch gierige Wahl irgendwann; Züge zählen', () => {
    const st = Strom.frisch();
    let s = FL.neu(st);
    s = { ...s, erlaubt: 999 };
    for (let k = 0; k < 400 && !FL.fertig(s); k++) s = FL.waehle(s, (s.feld[0]! + 1 + st.zahl(s.farben - 1)) % s.farben) ?? s;
    expect(FL.fertig(s)).toBe(true);
  });
  it('Blöcke: Einzelblock nicht wegnehmbar, Gruppen fallen, Spiel endet', () => {
    const st = Strom.frisch();
    let s = BL.neu(st);
    const vorher = BL.rest(s);
    for (let k = 0; k < 500 && !BL.vorbei(s); k++) {
      const x = st.zahl(s.spalten.length), y = st.zahl(s.spalten[x]!.length);
      s = BL.tippe(s, x, y) ?? s;
    }
    expect(BL.vorbei(s) || BL.rest(s) < vorher).toBe(true);
    expect(BL.tippe({ b: 2, h: 2, farben: 2, zuege: 0, spalten: [[{ f: 0, id: 0 }, { f: 1, id: 1 }], [{ f: 1, id: 2 }, { f: 0, id: 3 }]], punkte: 0 }, 0, 0)).toBeNull();
    const ids = s.spalten.flat().map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length); // Kennungen bleiben eindeutig
  });
  it('Wörter: nur Großbuchstaben A–Z, mind. 3 Zeichen, keine Doppelten', () => {
    expect(WOERTER.every((w) => /^[A-ZÄÖÜ]{3,}$/.test(w))).toBe(true);
    expect(new Set(WOERTER).size).toBe(WOERTER.length);
    expect(WOERTER).toContain('KÄSE'); expect(WOERTER).toContain('BAUER');
  });
});

import { tipp } from '../src/spiele/vier/tipps';
import { vierRegeln as vr } from '../src/spiele/vier/regeln';
describe('Vier-Trainer', () => {
  const nach = (zuege: number[]) => zuege.reduce((z, s) => vr.ziehe(z, s), vr.start(2));
  it('erkennt eigenen Sieg, Abwehr und die Mitte', () => {
    expect(tipp(nach([0, 6, 1, 6, 2, 5])).art).toBe('gewinn'); // Spieler 0 hat 0,1,2 unten
    expect(tipp(nach([0, 6, 1, 6, 2, 5])).spalte).toBe(3);
    expect(tipp(nach([0, 6, 1, 6, 2])).art).toBe('abwehr');
    expect(tipp(nach([0, 6, 1, 6, 2])).spalte).toBe(3);
    expect(tipp(vr.start(2)).spalte).toBe(3);
  });
});
