// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Sperrsteine: der Stratege (Stufe 5, Nutzer 21.12.: „Logik hinter den Entscheidungen … gegen welchen Gegner, wann wie
// Sperrsteine setzen, maximal logisch und konsequent“). Er sieht nur das Brett wie ein Mensch, nie künftige Würfe. Jede Entscheidung
// folgt festen Regeln und hat einen Grund (für das Protokoll):
//
//  Lage    Für jeden Spieler zählt die vorderste Figur: Schritte bis zum Ziel, ein Sperrstein auf dem Weg kostet SPERRE Schritte (man
//          muss ihn genau treffen und verliert Würfe). Die zweite Figur zählt wenig (Ersatz, falls die erste geschlagen wird).
//  Ziel    Gefährlichster Gegner = der mit dem kürzesten Weg. Gegen ihn richten sich Sperrsteine und Schläge. Andere Gegner zählen nur
//          halb (bei mehr als zwei Spielern ist ihr Aufhalten auch dem Ziel-Gegner nützlich).
//  Zug     1. Sieg. 2. Sonst der Zug mit dem besten Wert: eigener Fortschritt + Schaden beim Ziel-Gegner (Schlagen, Sperrstein nehmen und
//          gegen ihn setzen) − Gefahr, auf dem neuen Feld geschlagen zu werden (wie viele Würfe eines Gegners genau dort landen, mal
//          was die Figur dabei verlöre).
//  Sperre  Vor die vorderste Figur des Ziel-Gegners, auf seinen kürzesten Weg, so dass er den Stein mit dem nächsten Wurf möglichst
//          nicht nehmen kann (sonst verpufft er), bevorzugt an Engstellen ohne Umweg, nie auf den eigenen Weg.
import { type S, type Z, AUSGANG, FELDER, NACHBARN, ZIEL, figurAuf, freieFelder, wege, zugListe } from './regeln';

export interface StrategeWerte { SPERRE: number; ZWEITE: number; NEBEN: number; GEFAHR: number; EIGEN: number; NAH: number; BEWEGLICH: number }
export let WERTE: StrategeWerte = { SPERRE: 3, ZWEITE: 0.1, NEBEN: 0.5, GEFAHR: 0, EIGEN: 0.8, NAH: 0.6, BEWEGLICH: 0.5 };
export const setzeWerte = (w: Partial<StrategeWerte>) => { WERTE = { ...WERTE, ...w }; cache.clear(); };

// ---- Abstände (Eimer-Dijkstra rückwärts vom Ziel, ganzzahlige Kosten) ----
const cache = new Map<string, Int32Array>();
export function abstand(sperren: readonly number[]): Int32Array {
  const k = sperren.join(',');
  let d = cache.get(k);
  if (d) return d;
  const n = FELDER.length, sp = new Set(sperren), eimer: number[][] = [[ZIEL]];
  d = new Int32Array(n).fill(1 << 29); d[ZIEL] = 0;
  for (let c = 0; c < eimer.length; c++) for (const u of eimer[c] ?? []) {
    if (d[u] !== c) continue;
    const kosten = 1 + (sp.has(u) && u !== ZIEL ? WERTE.SPERRE : 0);
    for (const v of NACHBARN[u]!) if (c + kosten < d[v]!) { d[v] = c + kosten; (eimer[c + kosten] ??= []).push(v); }
  }
  if (cache.size > 5000) cache.clear();
  cache.set(k, d);
  return d;
}
const start = (s: S, q: number) => AUSGANG[s.haus[q]!]!;
/** Schritte einer Figur bis zum Ziel (im Haus: bis zum Ausgang plus eins) */
const weit = (s: S, q: number, f: number, d: Int32Array) => (f < 0 ? d[start(s, q)]! + 1 : d[f]!);
/** Weg eines Spielers: vorderste Figur voll, zweite wenig */
export function weg(s: S, q: number, d = abstand(s.sperren)): number {
  let a = 1 << 29, b = 1 << 29;
  for (const f of s.fig[q]!) { const x = weit(s, q, f, d); if (x < a) { b = a; a = x; } else if (x < b) b = x; }
  return a + WERTE.ZWEITE * b;
}
/** Gefährlichster Gegner von p (kürzester Weg); bei Gleichstand der, der zuerst nach p dran ist (er handelt früher). */
export function zielGegner(s: S, p: number, d = abstand(s.sperren)): number {
  let best = -1, w = Infinity;
  for (let i = 1; i < s.n; i++) { const q = (p + i) % s.n, x = weg(s, q, d); if (x < w) { w = x; best = q; } }
  return best;
}
/** Wert der Lage für p: Vorsprung vor dem Ziel-Gegner, die übrigen Gegner halb */
function wert(s: S, p: number, d = abstand(s.sperren)): number {
  const z = zielGegner(s, p, d);
  let w = weg(s, z, d) - weg(s, p, d);
  for (let q = 0; q < s.n; q++) if (q !== p && q !== z) w += WERTE.NEBEN * Math.min(weg(s, q, d) - weg(s, z, d), 12) * 0.25;
  return w;
}
/** Beweglichkeit: wie weit komme ich im Mittel mit dem nächsten Wurf (bester Zug je Augenzahl)? Wer festsitzt (vor Sperrsteinen,
 *  nur eine Figur draußen), verliert Würfe – das zählt fast so viel wie der Weg selbst. */
function beweglich(s: S, p: number, d = abstand(s.sperren)): number {
  let summe = 0;
  for (let a = 1; a <= 6; a++) {
    let best = 0;
    for (const f of new Set(s.fig[p]!)) for (const ziel of wege({ ...s, aktiv: p }, p, f, a).keys())
      best = Math.max(best, ziel === ZIEL ? 30 : weit(s, p, f, d) - d[ziel]!);
    summe += best;
  }
  return summe / 6;
}
/** Vorderste Figur von q (Feld, -1 = Haus) */
function spitze(s: S, q: number, d: Int32Array): number {
  let f = -1, a = Infinity;
  for (const g of s.fig[q]!) { const x = weit(s, q, g, d); if (x < a) { a = x; f = g; } }
  return f;
}
/** Wie viele der 6 Würfe eines Gegners landen genau auf Feld f? (Summe über Gegner, höchstens 6 je Gegner) */
function treffer(s: S, p: number, f: number): number {
  let n = 0;
  for (let q = 0; q < s.n; q++) {
    if (q === p) continue;
    let k = 0;
    for (let a = 1; a <= 6; a++) {
      let ja = false;
      for (const g of new Set(s.fig[q]!)) if (wege({ ...s, aktiv: q }, q, g, a).has(f)) { ja = true; break; }
      if (ja) k++;
    }
    n += k;
  }
  return n;
}
/** Kürzester Weg (Felder) der Figur f von q Richtung Ziel, höchstens `max` Felder voraus */
function pfadVoraus(s: S, q: number, f: number, d: Int32Array, max: number): number[] {
  const aus: number[] = [];
  let u = f < 0 ? start(s, q) : f;
  if (f < 0) aus.push(u);
  while (u !== ZIEL && aus.length < max) {
    let n = -1; for (const v of NACHBARN[u]!) if (n < 0 || d[v]! < d[n]!) n = v;
    u = n; aus.push(u);
  }
  return aus;
}

export interface Entscheidung { zug: Z; grund: string }

/** Bester Sperrstein für p: gegen den Ziel-Gegner, außer Reichweite, an Engstellen, nie auf den eigenen Weg. */
export function sperreWaehlen(s: S, p: number): { feld: number; grund: string; wert: number } {
  const d0 = abstand(s.sperren), z = zielGegner(s, p, d0), frei = new Set(freieFelder(s));
  const ziel0 = weg(s, z, d0), ich0 = weg(s, p, d0);
  const kandidaten = new Set<number>();
  for (const g of new Set(s.fig[z]!)) for (const f of pfadVoraus(s, z, g, d0, 18)) if (frei.has(f)) kandidaten.add(f);
  if (!kandidaten.size) for (const f of frei) kandidaten.add(f);
  let best = -1, bw = -Infinity, grund = '';
  const kopf = spitze(s, z, d0), kopfWeit = weit(s, z, kopf, d0);
  for (const f of kandidaten) {
    const neu = [...s.sperren, f].sort((a, b) => a - b), d = abstand(neu), t: S = { ...s, sperren: neu };
    const schaden = weg(t, z, d) - ziel0, selbst = weg(t, p, d) - ich0;
    // Andere Gegner: ein Stein, der auch sie aufhält, ist etwas mehr wert
    let neben = 0; for (let q = 0; q < s.n; q++) if (q !== p && q !== z) neben += (weg(t, q, d) - weg(s, q, d0)) * WERTE.NEBEN * 0.5;
    // Kann der Ziel-Gegner (oder ein anderer) ihn gleich nehmen, verpufft er zum Teil (und der andere setzt ihn neu)
    const nehmbar = treffer(t, p, f) / 6;
    // Nah vor seiner Spitze wirkt er sofort; ganz weit vorn kann er ihn umgehen oder später nehmen
    const abstandVorn = kopfWeit - d0[f]!;
    const nah = abstandVorn >= 1 && abstandVorn <= 12 ? WERTE.NAH : 0;
    const w = schaden * (1 - Math.min(0.9, nehmbar)) + neben - WERTE.EIGEN * selbst + nah;
    if (w > bw) { bw = w; best = f; grund = `target=${z + 1} delay=${schaden} own=${selbst} reach=${(nehmbar * 6).toFixed(0)}of6 ahead=${abstandVorn}`; }
  }
  return { feld: best, grund, wert: bw };
}

const nachZug = (s: S, von: number, nach: number): { t: S; geschlagen: number | null; sperre: boolean } => {
  const t: S = { ...s, fig: s.fig.map((f) => f.slice()), sperren: s.sperren.slice() };
  const g = figurAuf(t, nach);
  if (g) t.fig[g[0]]![g[1]] = -1;
  t.fig[s.aktiv]![t.fig[s.aktiv]!.indexOf(von)] = nach;
  const i = t.sperren.indexOf(nach);
  if (i >= 0) t.sperren.splice(i, 1);
  return { t, geschlagen: g ? g[0] : null, sperre: i >= 0 };
};

/** Zug des Strategen mit Grund */
export function strategeZug(s: S): Entscheidung {
  const p = s.aktiv;
  if (s.phase === 'sperre') { const w = sperreWaehlen(s, p); return { zug: { t: 'sperre', feld: w.feld }, grund: `block ${w.grund}` }; }
  const liste = zugListe(s);
  const sieg = liste.find((m) => m.nach === ZIEL);
  if (sieg) return { zug: { t: 'zug', ...sieg }, grund: 'win' };
  const d0 = abstand(s.sperren), z = zielGegner(s, p, d0), basis = wert(s, p, d0);
  let best = liste[0]!, bw = -Infinity, grund = '';
  for (const m of liste) {
    const { t, geschlagen, sperre } = nachZug(s, m.von, m.nach);
    let w: number, extra = '';
    if (sperre) {
      // Stein genommen: er kommt sofort gegen den Ziel-Gegner wieder aufs Brett
      const sw = sperreWaehlen({ ...t, phase: 'sperre' }, p);
      const t2: S = { ...t, sperren: [...t.sperren, sw.feld].sort((a, b) => a - b) };
      w = wert(t2, p) - basis; extra = ` takes-block→${sw.feld}`;
    } else w = wert(t, p) - basis;
    if (WERTE.BEWEGLICH) w += WERTE.BEWEGLICH * beweglich(t, p);
    // Gefahr: wie oft landet ein Gegnerwurf genau hier, mal was die Figur verlöre (Weg bis zurück ins Haus)
    const verlust = weit(t, p, -1, abstand(t.sperren)) - weit(t, p, m.nach, abstand(t.sperren));
    const gefahr = (treffer(t, p, m.nach) / 6) * Math.max(0, verlust) * WERTE.GEFAHR * 0.5;
    w -= gefahr;
    if (w > bw) {
      bw = w; best = m;
      grund = `${geschlagen !== null ? `hit=${geschlagen + 1}${geschlagen === z ? '(target)' : ''} ` : ''}target=${z + 1} gain=${w.toFixed(1)} risk=${gefahr.toFixed(1)}${extra}`;
    }
  }
  return { zug: { t: 'zug', ...best }, grund };
}
