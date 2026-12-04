// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Raumblick, reine Logik: Würfelfiguren (wie in Tests zum räumlichen Vorstellen, Shepard & Metzler 1971; Aufgabentyp
// „Ansicht erkennen“ ähnlich den Schlauchfiguren im Test für medizinische Studiengänge). Figuren drehen, spiegeln, ansehen. MPL-2.0
import type { Strom } from '../../kern/zufall';

export type P = [number, number, number];
export type Figur = P[];

const RICHTUNGEN: P[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const schluessel = (p: P) => p.join(',');

/** Eine Figur aus Armen (Längen), jeder Arm rechtwinklig zum vorigen, ohne sich selbst zu berühren; Mittelpunkt bei 0. */
export function baue(z: Strom, arme: number[] = [3, 2, 3, 2]): Figur {
  for (;;) {
    const f: Figur = [[0, 0, 0]], belegt = new Set([schluessel([0, 0, 0])]);
    let vorher: P | null = null, ok = true;
    for (const laenge of arme) {
      const moeglich = RICHTUNGEN.filter((r) => !vorher || r.every((v, i) => v * vorher![i]! === 0));
      const r = moeglich[z.zahl(moeglich.length)]!;
      for (let k = 0; k < laenge; k++) {
        const l = f[f.length - 1]!, n: P = [l[0] + r[0], l[1] + r[1], l[2] + r[2]];
        if (belegt.has(schluessel(n))) { ok = false; break; }
        f.push(n); belegt.add(schluessel(n));
      }
      if (!ok) break;
      vorher = r;
    }
    // echt räumlich: mindestens zwei Ebenen in jeder Achse, sonst wäre es nur eine flache Figur
    if (ok && [0, 1, 2].every((a) => new Set(f.map((p) => p[a])).size > 1)) return f;
  }
}

/** Die 24 Drehungen eines Würfels als Matrizen (Zeilen). */
export const DREHUNGEN: number[][][] = (() => {
  const basis = (m: number[][]) => m;
  const rx = [[1, 0, 0], [0, 0, -1], [0, 1, 0]], ry = [[0, 0, 1], [0, 1, 0], [-1, 0, 0]];
  const mal = (a: number[][], b: number[][]) => a.map((z) => b[0]!.map((_, j) => z.reduce((s, v, k) => s + v * b[k]![j]!, 0)));
  const alle = new Map<string, number[][]>(), offen = [basis([[1, 0, 0], [0, 1, 0], [0, 0, 1]])];
  while (offen.length) {
    const m = offen.pop()!, k = m.flat().join(',');
    if (alle.has(k)) continue;
    alle.set(k, m); offen.push(mal(rx, m), mal(ry, m));
  }
  return [...alle.values()];
})();

export const drehe = (f: Figur, m: number[][]): Figur => f.map((p) => m.map((z) => z[0]! * p[0] + z[1]! * p[1] + z[2]! * p[2]) as P);
export const spiegle = (f: Figur): Figur => f.map(([x, y, z]) => [-x, y, z]);

/** Normalform: verschoben, dass das Minimum bei 0 liegt, sortiert – gleich = gleiche Lage. */
export function form(f: Figur): string {
  const m = [0, 1, 2].map((a) => Math.min(...f.map((p) => p[a]!)));
  return f.map((p) => p.map((v, i) => v - m[i]!).join(',')).sort().join(';');
}
/** Gleich bis auf Drehung? */
export const deckungsgleich = (a: Figur, b: Figur): boolean => { const fb = form(b); return DREHUNGEN.some((m) => form(drehe(a, m)) === fb); };

/** Ansicht: Umriss der Figur, von einer Seite gesehen (belegte Zellen). */
export type Seite = 'oben' | 'vorn' | 'rechts' | 'links' | 'hinten' | 'unten';
export function ansicht(f: Figur, von: Seite): string[] {
  // Blickrichtungen passend zur Schrägansicht: „vorn“ ist die links unten sichtbare Seite (+x), „rechts“ die rechts unten (+y).
  // Zurückgegeben: [Spalte, Zeile] wie man es von dieser Seite sieht (oben/unten: die Vorderseite zeigt nach unten im Bild).
  const proj = (p: P): [number, number] => {
    const [x, y, z] = p;
    switch (von) {
      case 'vorn': return [y, -z]; case 'hinten': return [-y, -z];
      case 'rechts': return [-x, -z]; case 'links': return [x, -z];
      case 'oben': return [y, x]; case 'unten': return [-y, x];
    }
  };
  const pts = f.map(proj), mx = Math.min(...pts.map((p) => p[0])), my = Math.min(...pts.map((p) => p[1]));
  return [...new Set(pts.map(([a, b]) => `${a - mx},${b - my}`))].sort();
}
export const ansichtGleich = (a: string[], b: string[]) => a.join(';') === b.join(';');

export interface Aufgabe { art: 'drehen' | 'ansicht'; vorlage: Figur; optionen: (Figur | string[])[]; richtig: number; seite?: Seite }

/** Drehen: Welche der vier Figuren ist dieselbe wie die Vorlage (nur gedreht)? Schwer: alle Ablenker sind Spiegelbilder. */
export function drehAufgabe(z: Strom, schwer: boolean, arme?: number[]): Aufgabe {
  const a = baue(z, arme);
  if (deckungsgleich(a, spiegle(a))) return drehAufgabe(z, schwer, arme); // symmetrisch: Spiegel wäre kein Ablenker
  const zufaelligGedreht = (f: Figur) => drehe(f, DREHUNGEN[z.zahl(24)]!);
  const optionen: Figur[] = [zufaelligGedreht(a)];
  while (optionen.length < 4) {
    const k = schwer || optionen.length === 1 ? zufaelligGedreht(spiegle(a)) : zufaelligGedreht(baue(z, arme));
    if (!deckungsgleich(k, a) && !optionen.slice(1).some((o) => form(o) === form(k))) optionen.push(k);
  }
  const mischung = z.mische([0, 1, 2, 3]);
  return { art: 'drehen', vorlage: zufaelligGedreht(a), optionen: mischung.map((i) => optionen[i]!), richtig: mischung.indexOf(0) };
}

/** Ansicht: Wie sieht die Figur von `seite` aus? Ablenker: andere Seiten und gespiegelte Ansichten, alle verschieden. */
export function ansichtAufgabe(z: Strom, schwer: boolean): Aufgabe {
  const f = drehe(baue(z, schwer ? [3, 2, 2, 2] : [2, 2, 2]), DREHUNGEN[z.zahl(24)]!);
  const seiten: Seite[] = schwer ? ['oben', 'vorn', 'rechts', 'links', 'hinten', 'unten'] : ['oben', 'vorn', 'rechts'];
  const seite = seiten[z.zahl(seiten.length)]!, echt = ansicht(f, seite);
  const kandidaten = [...(['oben', 'vorn', 'rechts', 'links', 'hinten', 'unten'] as Seite[]).filter((s) => s !== seite).map((s) => ansicht(f, s)),
    ansicht(spiegle(f), seite), ansicht(spiegle(f), seite === 'oben' ? 'vorn' : 'oben')];
  const optionen: string[][] = [echt];
  for (const k of z.mische(kandidaten)) if (optionen.length < 4 && !optionen.some((o) => ansichtGleich(o, k))) optionen.push(k);
  if (optionen.length < 4) return ansichtAufgabe(z, schwer);
  const mischung = z.mische([0, 1, 2, 3]);
  return { art: 'ansicht', vorlage: f, seite, optionen: mischung.map((i) => optionen[i]!), richtig: mischung.indexOf(0) };
}
