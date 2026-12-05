// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Konfliktlösung der Zugkette: 1000 Zufallsläufe mit Gabeln (zwei Geräte desselben Spielers ziehen gleichzeitig),
// Antworten auf beide Zweige, Doppeltes, beliebige Reihenfolge. Alle Empfänger müssen dieselbe Kette ausrechnen. MPL-2.0
import { describe, expect, it } from 'vitest';
import { summe } from '../src/kern/hash';
import { Strom } from '../src/kern/zufall';
import { Zugkette, type Glied, type Kopf } from '../src/kern/zugkette';
import { vierRegeln, type VierZustand } from '../src/spiele/vier/regeln';
import { waehleKette } from '../src/netz/kette';

const kopf = (p: string): Kopf => ({ partie: p, spiel: 'vier', regelVersion: 1, spieler: ['pa', 'pb'], optionen: {}, mindestApp: 1 });

/// Baut einen Zufallsbaum von Partien: Hauptlinie, an Zufallsstellen Gabeln, manche Zweige wachsen weiter.
function baum(st: Strom, k: Kopf): Glied<number>[] {
  const alle: Glied<number>[] = [];
  const spitzen: { kette: Zugkette<VierZustand, number> }[] = [{ kette: new Zugkette(k, vierRegeln) }];
  const schritte = 5 + st.zahl(40);
  for (let i = 0; i < schritte; i++) {
    const sp = spitzen[st.zahl(spitzen.length)]!;
    const z = sp.kette;
    const zuege = vierRegeln.zuege(z.zustand);
    if (!zuege.length) continue;
    const g = z.naechstes(z.amZug!, zuege[st.zahl(zuege.length)]!);
    // Gabel: mit kleiner Wahrscheinlichkeit zieht ein zweites Gerät desselben Spielers auf denselben Vorgänger
    if (st.zahl(6) === 0 && zuege.length > 1) {
      const kopie = Zugkette.laden(z.export(), vierRegeln);
      const anders = zuege.filter((x) => x !== g.zug);
      const g2 = kopie.naechstes(kopie.amZug!, anders[st.zahl(anders.length)]!);
      kopie.anhaengen(g2);
      alle.push(g2);
      spitzen.push({ kette: kopie });
    }
    z.anhaengen(g);
    alle.push(g);
  }
  return alle;
}

/// Erwartung unabhängig berechnet: alle Pfade aufzählen, längster gewinnt, bei Gleichstand lexikografisch kleinste Prüfsummen
/// an der ersten Abweichung.
function erwartet(k: Kopf, alle: Glied<number>[]): string[] {
  const start = new Zugkette(k, vierRegeln);
  const kinder = (vor: string) => [...new Map(alle.filter((g) => g.vor === vor).map((g) => [summe(g), g])).entries()];
  const pfade = (vor: string): string[][] => {
    const ks = kinder(vor);
    if (!ks.length) return [[]];
    return ks.flatMap(([h]) => pfade(h).map((p) => [h, ...p]));
  };
  const ps = pfade(start.kopfSumme);
  ps.sort((a, b) => {
    if (a.length !== b.length) return b.length - a.length;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! < b[i]! ? -1 : 1;
    return 0;
  });
  return ps[0]!;
}

describe('Konfliktlösung', () => {
  it('ohne Gabel: genau die Partie, egal in welcher Reihenfolge', () => {
    const k = kopf('lin');
    const z = new Zugkette(k, vierRegeln);
    const st = new Strom(new Uint8Array(32).fill(7));
    const gl: Glied<number>[] = [];
    while (!vierRegeln.ende(z.zustand)) { const zz = vierRegeln.zuege(z.zustand); const g = z.naechstes(z.amZug!, zz[st.zahl(zz.length)]!); z.anhaengen(g); gl.push(g); }
    const w = waehleKette(k, vierRegeln, st.mische([...gl, ...gl]));
    expect(w.kette.export().glieder).toEqual(gl);
    expect(w.verworfen).toEqual([]);
  });
  it('Gabel ohne Antwort: kleinere Prüfsumme gewinnt; mit Antwort: der beantwortete Zug bleibt', () => {
    const k = kopf('gabel');
    const z = new Zugkette(k, vierRegeln);
    z.anhaengen(z.naechstes('pa', 3));
    const a = z.naechstes('pb', 0), b = z.naechstes('pb', 6);
    const klein = summe(a) < summe(b) ? a : b, gross = klein === a ? b : a;
    const w1 = waehleKette(k, vierRegeln, [z.alle[0]!, a, b]);
    expect(w1.kette.alle[1]).toEqual(klein);
    expect(w1.verworfen).toEqual([gross]);
    // jemand hat auf den „größeren“ geantwortet: dieser Zweig ist länger und gewinnt
    const zg = Zugkette.laden({ kopf: k, glieder: [z.alle[0]!, gross] }, vierRegeln);
    const antwort = zg.naechstes('pa', 2);
    const w2 = waehleKette(k, vierRegeln, [antwort, klein, gross, z.alle[0]!]);
    expect(w2.kette.alle.map((g) => g.zug)).toEqual([3, gross.zug, 2]);
    expect(w2.verworfen).toEqual([klein]);
  });
  it('fremde, falsche und regelwidrige Glieder zählen nie', () => {
    const k = kopf('falsch');
    const z = new Zugkette(k, vierRegeln);
    const g0 = z.naechstes('pa', 3);
    const kaputt: Glied<number>[] = [
      { ...g0, von: 'pb' }, // nicht am Zug
      { ...g0, zug: 9 }, // regelwidrig
      { ...g0, nr: 1 }, // falsche Nummer
      { ...g0, vor: 'x' }, // falscher Vorgänger
      { ...g0, partie: 'andere' }, // fremd
      { ...g0, von: 'eindringling' },
    ];
    const w = waehleKette(k, vierRegeln, kaputt);
    expect(w.kette.laenge).toBe(0);
    expect(waehleKette(k, vierRegeln, [...kaputt, g0]).kette.alle).toEqual([g0]);
  });
  it('Zusatzprüfung „warten“ hält ein Glied zurück, bis sie „ok“ sagt', () => {
    const k = kopf('warten');
    const z = new Zugkette(k, vierRegeln);
    const g0 = z.naechstes('pa', 3);
    let frei = false;
    const w = waehleKette(k, vierRegeln, [g0], () => (frei ? 'ok' : 'warten'));
    expect(w.kette.laenge).toBe(0);
    expect(w.wartend).toEqual([g0]);
    frei = true;
    expect(waehleKette(k, vierRegeln, [g0], () => (frei ? 'ok' : 'warten')).kette.laenge).toBe(1);
  });
  it('1000 Zufallsläufe: Gabeln, Doppeltes, Reihenfolge – alle Empfänger gleich, gleich der Erwartung, Kette gültig', () => {
    const st = new Strom(new Uint8Array(32).fill(42));
    let gabeln = 0, antworten = 0;
    for (let lauf = 0; lauf < 1000; lauf++) {
      const k = kopf(`p${lauf}`);
      const alle = baum(st, k);
      const soll = erwartet(k, alle);
      const ergebnisse = [0, 1, 2].map(() => {
        // jeder Empfänger: andere Reihenfolge, einiges doppelt; zwischendurch mit Teilwissen rechnen (darf nicht werfen)
        const post = st.mische([...alle, ...alle.filter(() => st.zahl(3) === 0)]);
        const teil = post.slice(0, st.zahl(post.length + 1));
        waehleKette(k, vierRegeln, teil);
        const w = waehleKette(k, vierRegeln, post);
        Zugkette.laden(w.kette.export(), vierRegeln); // Laden = Nachrechnen
        return { ids: w.kette.alle.map((g) => summe(g)), verworfen: w.verworfen.length };
      });
      expect(ergebnisse[1]).toEqual(ergebnisse[0]);
      expect(ergebnisse[2]).toEqual(ergebnisse[0]);
      expect(ergebnisse[0]!.ids).toEqual(soll);
      const einzigartig = new Set(alle.map((g) => summe(g))).size;
      expect(ergebnisse[0]!.ids.length + ergebnisse[0]!.verworfen).toBe(einzigartig);
      if (einzigartig > soll.length) gabeln++;
      if (alle.some((g) => g.vor !== new Zugkette(k, vierRegeln).kopfSumme && !soll.includes(g.vor) && alle.some((x) => summe(x) === g.vor))) antworten++;
    }
    // die Läufe müssen die schwierigen Fälle wirklich enthalten
    expect(gabeln).toBeGreaterThan(300);
    expect(antworten).toBeGreaterThan(50);
  });
});
