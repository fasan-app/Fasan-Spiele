// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Computergegner für Vier in einer Reihe, selbst gebaut: Negamax mit Alpha-Beta auf einem veränderlichen Brett
// (Ziehen/Zurücknehmen statt Kopieren), Zugreihenfolge von der Mitte und bester Zug aus der Tabelle zuerst, Transpositionstabelle
// (Zobrist), iterative Vertiefung mit Zeitgrenze. Bewertung über offene Vierer-Fenster. Stufen 1–5 über Tiefe/Zeit und gelegentliche
// menschliche Fehler auf niedrigen Stufen. Er sieht nur das Brett. MPL-2.0
import { REIHEN, SPALTEN, vierRegeln, type VierZustand } from './regeln';
import type { Strom } from '../../kern/zufall';

const MITTE = [3, 2, 4, 1, 5, 0, 6];
const STUFE: { tiefe: number; ms: number; fehler: number }[] = [
  { tiefe: 0, ms: 0, fehler: 0 },
  { tiefe: 1, ms: 50, fehler: 0.45 },
  { tiefe: 2, ms: 80, fehler: 0.2 },
  { tiefe: 5, ms: 150, fehler: 0.05 },
  { tiefe: 10, ms: 400, fehler: 0 },
  { tiefe: 42, ms: 900, fehler: 0 },
];
const SIEG = 1_000_000;

// Alle 69 Vierer-Fenster als Feldnummern (Feld = spalte * 6 + reihe)
const FENSTER: number[][] = [];
for (let c = 0; c < SPALTEN; c++) for (let r = 0; r < REIHEN; r++)
  for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
    const ec = c + 3 * dc, er = r + 3 * dr;
    if (ec < SPALTEN && er >= 0 && er < REIHEN) FENSTER.push([0, 1, 2, 3].map((i) => (c + i * dc) * REIHEN + r + i * dr));
  }
const FENSTER_JE_FELD: number[][] = Array.from({ length: 42 }, () => []);
FENSTER.forEach((f, i) => f.forEach((x) => FENSTER_JE_FELD[x]!.push(i)));

// Zobrist-Schlüssel, fest erzeugt (Determinismus: gleiche Stellung, gleicher Schlüssel)
const Z1 = new Uint32Array(84), Z2 = new Uint32Array(84);
let x = 0x9e3779b9;
const xs = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; };
for (let i = 0; i < 84; i++) { Z1[i] = xs(); Z2[i] = xs(); }

class Brett {
  f = new Int8Array(42).fill(-1);
  h = new Int8Array(SPALTEN);
  amZug = 0;
  zuege = 0;
  k1 = 0; k2 = 0;
  constructor(s: VierZustand) {
    for (let c = 0; c < SPALTEN; c++) for (let r = 0; r < REIHEN; r++) {
      const v = s.felder[c]![r]!;
      if (v >= 0) { this.f[c * REIHEN + r] = v; this.h[c] = r + 1; this.k1 ^= Z1[v * 42 + c * REIHEN + r]!; this.k2 ^= Z2[v * 42 + c * REIHEN + r]!; this.zuege++; }
    }
    this.amZug = s.amZug;
  }
  kann(c: number) { return this.h[c]! < REIHEN; }
  /// Würde der Spieler am Zug mit Spalte c gewinnen?
  gewinnt(c: number): boolean {
    const feld = c * REIHEN + this.h[c]!, p = this.amZug;
    for (const i of FENSTER_JE_FELD[feld]!) {
      let n = 0;
      for (const y of FENSTER[i]!) if (y === feld || this.f[y] === p) n++;
      if (n === 4) return true;
    }
    return false;
  }
  ziehe(c: number) {
    const feld = c * REIHEN + this.h[c]!;
    this.f[feld] = this.amZug; this.h[c]!++;
    this.k1 ^= Z1[this.amZug * 42 + feld]!; this.k2 ^= Z2[this.amZug * 42 + feld]!;
    this.amZug = 1 - this.amZug; this.zuege++;
  }
  zurueck(c: number) {
    this.h[c]!--; const feld = c * REIHEN + this.h[c]!;
    this.amZug = 1 - this.amZug; this.zuege--;
    this.k1 ^= Z1[this.amZug * 42 + feld]!; this.k2 ^= Z2[this.amZug * 42 + feld]!;
    this.f[feld] = -1;
  }
  get schluessel() { return this.k1 * 2097152 + (this.k2 & 0x1fffff); }
  bewerte(): number {
    const ich = this.amZug;
    let w = 0;
    for (let r = 0; r < REIHEN; r++) { const v = this.f[3 * REIHEN + r]; w += v === ich ? 3 : v === -1 ? 0 : -3; }
    for (const fe of FENSTER) {
      let a = 0, b = 0;
      for (const y of fe) { const v = this.f[y]; if (v === ich) a++; else if (v !== -1) b++; }
      if (a && b) continue;
      if (a === 3) w += 40; else if (a === 2) w += 5;
      else if (b === 3) w -= 45; else if (b === 2) w -= 5;
    }
    return w;
  }
}

class Zeitende extends Error {}

export function waehle(s: VierZustand, stufe: number, strom: Strom, uhr: () => number = () => performance.now()): number {
  const zuege = vierRegeln.zuege(s);
  if (zuege.length === 1) return zuege[0]!;
  const b = new Brett(s);
  const st = STUFE[stufe] ?? STUFE[3]!;
  if (stufe >= 2) {
    for (const c of zuege) if (b.gewinnt(c)) return c;
    b.amZug = 1 - b.amZug;
    const droht = zuege.filter((c) => b.gewinnt(c));
    b.amZug = 1 - b.amZug;
    if (droht.length) return droht[0]!;
  }
  if (strom.bruch() < st.fehler) return zuege[strom.zahl(zuege.length)]!;

  const tabelle = new Map<number, { tiefe: number; wert: number; art: 0 | 1 | 2; zug: number }>(); // art: 0 genau, 1 untere, 2 obere Grenze
  const ende = uhr() + st.ms;
  let knoten = 0;

  const suche = (tiefe: number, alpha: number, beta: number): number => {
    if ((++knoten & 1023) === 0 && uhr() > ende) throw new Zeitende();
    if (b.zuege === 42) return 0;
    for (let c = 0; c < SPALTEN; c++) if (b.kann(c) && b.gewinnt(c)) return SIEG - b.zuege;
    if (tiefe === 0) return b.bewerte();
    const a0 = alpha, key = b.schluessel, t = tabelle.get(key);
    if (t && t.tiefe >= tiefe) {
      if (t.art === 0) return t.wert;
      if (t.art === 1 && t.wert > alpha) alpha = t.wert;
      else if (t.art === 2 && t.wert < beta) beta = t.wert;
      if (alpha >= beta) return t.wert;
    }
    const reihe = t ? [t.zug, ...MITTE.filter((c) => c !== t.zug)] : MITTE;
    let best = -Infinity, bestZug = reihe[0]!;
    for (const c of reihe) {
      if (!b.kann(c)) continue;
      b.ziehe(c);
      const v = -suche(tiefe - 1, -beta, -alpha);
      b.zurueck(c);
      if (v > best) { best = v; bestZug = c; }
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    tabelle.set(key, { tiefe, wert: best, art: best <= a0 ? 2 : best >= beta ? 1 : 0, zug: bestZug });
    return best;
  };

  let gewaehlt = zuege.includes(3) ? 3 : zuege[0]!;
  for (let tiefe = 1; tiefe <= Math.min(st.tiefe, 42 - b.zuege); tiefe++) {
    try {
      let best = -Infinity, kandidaten: number[] = [];
      for (const c of MITTE) {
        if (!b.kann(c)) continue;
        b.ziehe(c);
        const v = -suche(tiefe - 1, -Infinity, Infinity);
        b.zurueck(c);
        if (v > best) { best = v; kandidaten = [c]; } else if (v === best) kandidaten.push(c);
      }
      gewaehlt = kandidaten[strom.zahl(kandidaten.length)]!;
      if (Math.abs(best) > SIEG / 2) break; // Ausgang feststehend
    } catch (e) {
      if (e instanceof Zeitende) break;
      throw e;
    }
  }
  return gewaehlt;
}
