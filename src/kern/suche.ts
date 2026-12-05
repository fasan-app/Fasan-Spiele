// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Suche für Computergegner in Brettspielen (Mühle, Dame …): Negamax mit Alpha-Beta über den reinen Regeln, iterative
// Vertiefung mit Zeitgrenze, Ruhesuche (unruhige Stellungen, z. B. Schlagzwang, werden weiter gerechnet), bester Zug der letzten Tiefe
// zuerst. Der Gegner sieht nur, was die Regeln zeigen: Zustand und erlaubte Züge. Zufall nur aus dem übergebenen Strom (Gleichstände
// und gewollte Fehler auf niedrigen Stufen). Kein Zugriff auf Oberfläche oder Uhr außer der übergebenen. MPL-2.0
import type { Regeln } from './regeln';
import type { Strom } from './zufall';

export interface Stufe { tiefe: number; ms: number; fehler: number }
/** Gemeinsame Stufen 1–5 (Anfänger … Meister). Stufe 5 rechnet bis zur Zeitgrenze so tief wie möglich. */
export const STUFEN: Stufe[] = [
  { tiefe: 1, ms: 50, fehler: 0.35 },
  { tiefe: 2, ms: 100, fehler: 0.15 },
  { tiefe: 3, ms: 250, fehler: 0.05 },
  { tiefe: 5, ms: 600, fehler: 0 },
  { tiefe: 40, ms: 1200, fehler: 0 },
];
export const SIEG = 1_000_000;

export interface SuchOptionen<S, Z> {
  /** Bewertung aus Sicht des Spielers `p` (positiv = gut für p). */
  bewerte: (s: S, p: number) => number;
  /** Unruhige Stellung (z. B. Schlag möglich): am Horizont noch ein paar Halbzüge weiter rechnen. */
  unruhig?: (s: S) => boolean;
  /** Größere Zahl = früher probieren (Schläge, Mühlen …). */
  ordnung?: (s: S, z: Z) => number;
  /** Stufenwerte überschreiben (Tests). */
  stufe?: Partial<Stufe>;
  uhr?: () => number;
}

class Zeitende extends Error {}

/** Bester Zug für die Stufe 1–5. */
export function besterZug<S, Z>(r: Regeln<S, Z>, s: S, stufeNr: number, strom: Strom, o: SuchOptionen<S, Z>): Z {
  const alle = r.zuege(s);
  if (!alle.length) throw new Error('kein Zug möglich');
  if (alle.length === 1) return alle[0]!;
  const st = { ...STUFEN[Math.max(1, Math.min(5, Math.round(stufeNr))) - 1]!, ...o.stufe };
  if (st.fehler > 0 && strom.bruch() < st.fehler) return alle[strom.zahl(alle.length)]!;
  const uhr = o.uhr ?? (() => performance.now());
  const grenze = uhr() + st.ms;
  let knoten = 0, pruefen = false;

  const geordnet = (z: S, zuege: Z[]) => (o.ordnung ? zuege.map((x) => [o.ordnung!(z, x), x] as const).sort((a, b) => b[0] - a[0]).map((x) => x[1]) : zuege);
  const wert = (z: S, tiefe: number, alpha: number, beta: number, ply: number, ruhe: number): number => {
    if (pruefen && (++knoten & 255) === 0 && uhr() > grenze) throw new Zeitende();
    const e = r.ende(z), p = r.amZug(z);
    if (e) return e.sieger.length === 0 ? 0 : e.sieger.includes(p) ? SIEG - ply : -SIEG + ply;
    if (tiefe <= 0 && (ruhe <= 0 || !o.unruhig?.(z))) return o.bewerte(z, p);
    let best = -Infinity;
    for (const x of geordnet(z, r.zuege(z))) {
      const n = r.ziehe(z, x);
      // Wer nach dem Zug wieder am Zug ist (kommt hier nicht vor, aber der Vertrag erlaubt es), behält das Vorzeichen.
      const v = r.amZug(n) === p ? wert(n, tiefe - 1, alpha, beta, ply + 1, tiefe <= 0 ? ruhe - 1 : ruhe)
        : -wert(n, tiefe - 1, -beta, -alpha, ply + 1, tiefe <= 0 ? ruhe - 1 : ruhe);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  };

  let reihe = geordnet(s, alle), gewaehlt = reihe[0]!;
  const p = r.amZug(s);
  for (let tiefe = 1; tiefe <= st.tiefe; tiefe++) {
    pruefen = tiefe > 1; // die erste Tiefe läuft immer ganz durch
    try {
      let best = -Infinity, kandidaten: Z[] = [];
      const werte = new Map<Z, number>();
      for (const x of reihe) {
        const n = r.ziehe(s, x);
        // Fenster knapp über dem bisher Besten: Gleichstände bleiben erkennbar, Schlechteres wird schnell verworfen.
        const v = r.amZug(n) === p ? wert(n, tiefe - 1, best - 1, Infinity, 1, 4) : -wert(n, tiefe - 1, -Infinity, -(best - 1), 1, 4);
        werte.set(x, v);
        if (v > best) { best = v; kandidaten = [x]; } else if (v === best) kandidaten.push(x);
      }
      gewaehlt = kandidaten[strom.zahl(kandidaten.length)]!;
      reihe = [...reihe].sort((a, b) => werte.get(b)! - werte.get(a)!);
      if (Math.abs(best) > SIEG / 2) break; // Ausgang steht fest
    } catch (e) {
      if (e instanceof Zeitende) break;
      throw e;
    }
  }
  return gewaehlt;
}
