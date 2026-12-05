// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Konflikte in der Zugkette deterministisch lösen. Online kommen Glieder in beliebiger Reihenfolge, doppelt oder
// gar nicht; zwei Geräte desselben Spielers können gleichzeitig auf denselben Vorgänger ziehen (Gabel). Jedes Gerät rechnet aus
// ALLEN bekannten gültigen Gliedern dieselbe Kette aus – ohne Uhr, ohne Reihenfolge des Eintreffens:
//
//   1. Gültig ist ein Glied nur auf seinem Vorgänger: richtige Nummer, Prüfsumme des Vorgängers, Spieler am Zug, Zug erlaubt
//      (wie kern/zugkette.ts), dazu Zusatzprüfung (Zufall: Festlegen/Aufdecken vollständig, sonst „warten“).
//   2. An einer Gabel gewinnt der Zweig, auf dem die längste gültige Kette wächst. So bleibt ein Zug, auf den schon jemand
//      geantwortet hat, immer erhalten.
//   3. Gleich lang: das Glied mit der kleineren Prüfsumme (SHA-256 über das kanonische JSON).
//
// Nichts wird gelöscht oder überschrieben: Alle Glieder bleiben auf den Relays und im Gerät. Was nicht auf der Kette liegt, wird
// als „verworfen“ gemeldet, damit das Gerät, das es gezogen hat, es anzeigen kann. Mit vollständiger Kenntnis kommen alle Geräte
// zum selben Ergebnis (Test: 1000 Zufallsläufe). Mit unvollständiger Kenntnis kann ein Gerät kurz eine andere Kette sehen; das
// endet, sobald die Ereignisse da sind (eventual consistency). MPL-2.0
import { summe } from '../kern/hash';
import { Zugkette, type Glied, type Kopf } from '../kern/zugkette';
import type { Regeln } from '../kern/regeln';

export type Zusatz<S, Z> = (s: S, g: Glied<Z>) => 'ok' | 'warten' | 'nein';

export interface Wahl<S, Z> {
  kette: Zugkette<S, Z>;
  /// gültige Glieder auf einem Zweig, der verloren hat
  verworfen: Glied<Z>[];
  /// Glieder, die auf ihre Zusatzprüfung warten (z. B. fehlendes Aufdecken)
  wartend: Glied<Z>[];
}

export function waehleKette<S, Z>(kopf: Kopf, regeln: Regeln<S, Z>, kandidaten: readonly Glied<Z>[], zusatz?: Zusatz<S, Z>): Wahl<S, Z> {
  const leer = new Zugkette(kopf, regeln);
  const nachVor = new Map<string, Map<string, Glied<Z>>>();
  for (const g of kandidaten) {
    if (g.partie !== kopf.partie) continue;
    const s = summe(g);
    const l = nachVor.get(g.vor) ?? new Map<string, Glied<Z>>();
    l.set(s, g);
    nachVor.set(g.vor, l);
  }
  const wartend: Glied<Z>[] = [];
  const gueltigeNicht = new Map<string, Glied<Z>>(); // alle gültigen Knoten (für verworfen)
  const bestes = new Map<string, { laenge: number; naechstes: string | null }>();

  // Tiefensuche ohne Rekursion (lange Partien), Ergebnis je Knoten: Länge der besten Fortsetzung und deren erstes Glied.
  type Knoten = { h: string; s: S; nr: number; kinder: { h: string; g: Glied<Z>; s: S }[] | null };
  const stapel: Knoten[] = [{ h: leer.kopfSumme, s: leer.zustand, nr: 0, kinder: null }];
  while (stapel.length) {
    const k = stapel[stapel.length - 1]!;
    if (k.kinder === null) {
      k.kinder = [];
      const ende = regeln.ende(k.s) !== null;
      for (const [h, g] of nachVor.get(k.h) ?? []) {
        if (ende || g.nr !== k.nr || g.von !== kopf.spieler[regeln.amZug(k.s)]) continue;
        let erlaubt = false;
        try { erlaubt = regeln.erlaubt(k.s, g.zug); } catch { erlaubt = false; }
        if (!erlaubt) continue;
        const z = zusatz ? zusatz(k.s, g) : 'ok';
        if (z === 'warten') { wartend.push(g); continue; }
        if (z === 'nein') continue;
        k.kinder.push({ h, g, s: regeln.ziehe(k.s, g.zug) });
        gueltigeNicht.set(h, g);
      }
      for (const c of k.kinder) if (!bestes.has(c.h)) stapel.push({ h: c.h, s: c.s, nr: k.nr + 1, kinder: null });
      continue;
    }
    stapel.pop();
    let best: { laenge: number; naechstes: string | null } = { laenge: 0, naechstes: null };
    for (const c of k.kinder) {
      const l = 1 + bestes.get(c.h)!.laenge;
      if (l > best.laenge || (l === best.laenge && best.naechstes !== null && c.h < best.naechstes)) best = { laenge: l, naechstes: c.h };
    }
    bestes.set(k.h, best);
  }

  const kette = leer;
  let h: string | null = bestes.get(leer.kopfSumme)?.naechstes ?? null;
  while (h !== null) {
    const g = gueltigeNicht.get(h)!;
    gueltigeNicht.delete(h);
    const r = kette.anhaengen(g);
    if (!r.ok) throw new Error(`Kette widersprüchlich bei ${g.nr}: ${r.grund}`); // darf nie geschehen (Test)
    h = bestes.get(h)!.naechstes;
  }
  const verworfen = [...gueltigeNicht.values()].sort((a, b) => a.nr - b.nr || (summe(a) < summe(b) ? -1 : 1));
  return { kette, verworfen, wartend };
}
