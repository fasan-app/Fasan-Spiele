// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Sperrsteine: Computerspieler in 5 Stufen. Ehrlich: Er sieht nur das Brett (Figuren, Sperrsteine, eigene Augen) wie
// ein Mensch, nie künftige Würfe. Stufe 1 zieht zufällig, Stufe 2 läuft nach vorn, Stufe 3 wägt ab (Schlagen, Abstand der Gegner),
// Stufe 4 meidet zusätzlich Felder, auf denen er geschlagen werden kann, Stufe 5 (Meister) blickt einen Wurf voraus und setzt
// Sperrsteine dorthin, wo sie den führenden Gegner am längsten aufhalten und dieser sie nicht gleich wieder nehmen kann. MPL-2.0
import type { Strom } from '../../kern/zufall';
import { type S, type Z, AUSGANG, FELDER, NACHBARN, ZIEL, figurAuf, freieFelder, wege, zugListe } from './regeln';

/** Namen der Stufen als Schlüssel der Sprachdateien */
export let VOR = 0.25, ERR = 0, SS = 3, EIG = 1.2; export const setzeVor = (v: number, e: number, ss: number, eig: number) => { VOR = v; ERR = e; SS = ss; EIG = eig; };
export const STUFEN = ['ki.stufe1', 'ki.stufe2', 'ki.stufe3', 'ki.stufe4', 'ki.stufe5'] as const;

/** Abstand jedes Feldes zum Ziel; einen Sperrstein zu betreten kostet `strafe` Schritte mehr (man muss genau landen, er wandert). */
export function abstaende(sperren: readonly number[], strafe: number): number[] {
  const n = FELDER.length, d = Array<number>(n).fill(Infinity), fertig = Array<boolean>(n).fill(false), sp = new Set(sperren);
  d[ZIEL] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!fertig[i] && d[i]! < Infinity && (u < 0 || d[i]! < d[u]!)) u = i;
    if (u < 0) return d;
    fertig[u] = true;
    const kosten = 1 + (sp.has(u) && u !== ZIEL ? strafe : 0);
    for (const v of NACHBARN[u]!) if (d[u]! + kosten < d[v]!) d[v] = d[u]! + kosten;
  }
}
/** Abstand einer Figur (im Haus: ein Schritt mehr bis zum Ausgang). */
const figAbstand = (s: S, p: number, f: number, d: number[]) => (f < 0 ? d[AUSGANG[s.haus[p]!]!]! + 1 : d[f]!);
/** Wie weit ist Spieler p vom Sieg entfernt? Die vorderste Figur zählt fast allein, die übrigen wenig (Ersatz, falls sie fällt). */
export function rest(s: S, p: number, d: number[]): number {
  const a = s.fig[p]!.map((f) => figAbstand(s, p, f, d)).sort((x, y) => x - y);
  return a[0]! + 0.04 * a.slice(1).reduce((x, y) => x + y, 0);
}
/** Gegner gewichtet: der gefährlichste voll, die anderen halb. */
function gegnerWert(s: S, p: number, d: number[]): number {
  const r = [...Array(s.n).keys()].filter((q) => q !== p).map((q) => rest(s, q, d)).sort((x, y) => x - y);
  return r.reduce((summe, x, i) => summe + x * (i === 0 ? 1 : 0.5), 0);
}

/** Felder, die Gegner mit einem Wurf erreichen können, mit der Zahl der Würfe (1–6), die es schaffen. */
function bedroht(s: S, p: number): Map<number, number> {
  const m = new Map<number, number>();
  for (let q = 0; q < s.n; q++) {
    if (q === p) continue;
    const proWurf = new Map<number, Set<number>>();
    for (const f of new Set(s.fig[q]!)) for (let a = 1; a <= 6; a++) for (const ziel of wege({ ...s, aktiv: q }, q, f, a).keys()) {
      const w = proWurf.get(ziel) ?? new Set<number>(); w.add(a); proWurf.set(ziel, w);
    }
    for (const [f, w] of proWurf) m.set(f, (m.get(f) ?? 0) + w.size);
  }
  return m;
}

const schein = (s: S, von: number, nach: number): S => {
  const t: S = { ...s, fig: s.fig.map((f) => f.slice()), sperren: s.sperren.filter((x) => x !== nach) };
  const g = figurAuf(t, nach);
  if (g) t.fig[g[0]]![g[1]] = -1;
  t.fig[s.aktiv]![t.fig[s.aktiv]!.indexOf(von)] = nach;
  return t;
};

function waehleZug(s: S, st: number, z: Strom): Z {
  const liste = zugListe(s), p = s.aktiv;
  const sieg = liste.find((m) => m.nach === ZIEL);
  if (sieg && (st > 1 || z.bruch() < 0.6)) return { t: 'zug', ...sieg };
  if (st === 1) return { t: 'zug', ...liste[z.zahl(liste.length)]! };
  const strafe = st >= 4 ? 3 : st === 3 ? 2 : 0;
  const d = abstaende(s.sperren, strafe);
  const gefahr = st >= 4 ? bedroht(s, p) : null;
  let bester = liste[0]!, wert = -Infinity;
  for (const m of liste) {
    const t = schein(s, m.von, m.nach);
    let w: number;
    if (st === 2) w = -rest(t, p, d) + (z.bruch() < 0.3 ? z.bruch() * 6 : 0);
    else {
      w = -rest(t, p, d) + 0.6 * gegnerWert(t, p, d);
      if (figurAuf(s, m.nach)) w += 1.5; // Schlagen bringt Zeit
      if (s.sperren.includes(m.nach)) w += 1; // Sperrstein nehmen: Weg frei und selbst einen setzen
      if (gefahr) {
        const n = gefahr.get(m.nach) ?? 0, verlust = figAbstand(s, p, -1, d) - d[m.nach]!;
        w -= (n / 6) * Math.max(0, verlust) * 0.45;
        const altN = m.von >= 0 ? gefahr.get(m.von) ?? 0 : 0; // eine bedrohte Figur in Sicherheit bringen
        if (m.von >= 0) w += (altN / 6) * Math.max(0, figAbstand(s, p, -1, d) - d[m.von]!) * 0.3;
      }
      if (st >= 5 && VOR) w += VOR * vorschau(t, p, d);
      if (st === 3) w += z.bruch() * 0.8;
    }
    if (w > wert) { wert = w; bester = m; }
  }
  return { t: 'zug', ...bester };
}

/** Meister: wie gut stehe ich nach dem nächsten eigenen Wurf im Mittel (bestes Vorrücken je Augenzahl)? */
function vorschau(t: S, p: number, d: number[]): number {
  let summe = 0;
  for (let a = 1; a <= 6; a++) {
    let best = 0;
    for (const f of new Set(t.fig[p]!)) for (const ziel of wege({ ...t, aktiv: p }, p, f, a).keys())
      best = Math.max(best, ziel === ZIEL ? 30 : figAbstand(t, p, f, d) - d[ziel]!);
    summe += best;
  }
  return summe / 6;
}

function waehleSperre(s: S, st: number, z: Strom): Z {
  const frei = freieFelder(s), p = s.aktiv;
  if (st <= 2) {
    // Anfänger irgendwohin, Stufe 2 meist in die obere Hälfte
    const oben = frei.filter((f) => FELDER[f]!.y >= 6);
    const l = st === 2 && oben.length && z.bruch() < 0.7 ? oben : frei;
    return { t: 'sperre', feld: l[z.zahl(l.length)]! };
  }
  const strafe = st >= 5 ? SS : st >= 4 ? 3 : 2;
  const d0 = abstaende(s.sperren, strafe), ich0 = rest(s, p, d0), geg0 = gegnerWert(s, p, d0);
  // Meister: Felder, auf denen ein Gegner gleich im nächsten Zug landen kann, sind wenig wert (er nimmt den Stein sofort).
  const erreichbar = st >= 5 ? bedroht(s, p) : null;
  let best = frei[0]!, wert = -Infinity;
  for (const f of frei) {
    const d = abstaende([...s.sperren, f], strafe);
    let w = gegnerWert(s, p, d) - geg0 - (st >= 5 ? EIG : 1.2) * (rest(s, p, d) - ich0);
    if (erreichbar) w -= ((erreichbar.get(f) ?? 0) / 6) * ERR;
    if (st === 3) w += z.bruch() * 0.5;
    else w += z.bruch() * 0.01;
    if (w > wert) { wert = w; best = f; }
  }
  return { t: 'sperre', feld: best };
}

/** Nächster Zug des Computers für den aktiven Spieler. Den Wurf liefert hier der Strom (wie ein echter Würfel). */
export function kiZug(s: S, stufe: number, z: Strom): Z {
  const st = Math.max(1, Math.min(5, Math.round(stufe)));
  if (s.phase === 'wurf') return { t: 'wurf', augen: z.wuerfel() };
  if (s.phase === 'sperre') return waehleSperre(s, st, z);
  return waehleZug(s, st, z);
}
