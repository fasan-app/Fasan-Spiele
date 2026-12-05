// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – automatische, serverlose Vertrauens-Moderation (A30). Reines Modul ohne Oberfläche, Zeit immer als Parameter.
// Kurzfassung (Einzelheiten und Grenzen: docs/recherche/vertrauen.md):
//  1. Vertrauen wird je Betrachter berechnet (Personalized PageRank, Start bei mir). Kein globaler Wert, kein Moderator.
//  2. Kanten nur aus gegenseitig signierten Partien mit verschiedenen Personen; Wachstum je Tag gedeckelt; Verfall mit der Zeit.
//  3. Bürgschaft durch Einladung; wird der Eingeladene gestuft, verliert der Bürge anteilig, bis die Stufe abläuft.
//  4. Meldungen nur mit Beweis, verbundene Meldende zählen als eine Stimme, gewichtet mit meinem Vertrauen in sie; Meldebudget;
//     Fehlmeldungen senken das Gewicht des Melders.
//  5. Stufen 0..3 mit Ablauf (Zerfall der Meldungen), Einspruch mit Entlastung; Schwellen je Betrachter leicht verschieden.
//  6. Neue Schlüssel haben Probezeit (neu), bis genug Vertrauen aus echten Partien da ist.
//  7. Datenschutz: teilen() gibt nur eigene Kanten heraus, ausschnitt() beschränkt auf zwei Schritte. MPL-2.0
import { baueNetz, ppr, ausschnitt, teilen } from './vertrauen/netz';
import { budgetFilter, einstiege, halb, sammle, schwankungen, urteil, verbundenheit, type Meldelage, type Urteil } from './vertrauen/meldung';
import { STANDARD, leereDaten, rechteFuer, TAG, type Daten, type Einstufung, type Parameter, type Schluessel, type Stufe } from './vertrauen/typen';

export * from './vertrauen/typen';
export * from './vertrauen/ereignisse';
export { ausschnitt, teilen, baueNetz, ppr } from './vertrauen/netz';

export interface Ergebnis {
  ich: Schluessel;
  jetzt: number;
  /// Einstufung aus Sicht des Betrachters. Unbekannte Schlüssel sind „neu“ mit Vertrauen 0.
  einstufung(k: Schluessel): Einstufung;
  bekannt: ReadonlyMap<Schluessel, Einstufung>;
}

function einst(k: Schluessel, stufe: Stufe, neu: boolean, vertrauen: number, u: Urteil): Einstufung {
  return { schluessel: k, stufe, neu, vertrauen, meldelast: u.last, stimmen: u.stimmen, rechte: rechteFuer(stufe, neu) };
}

/// Berechnet die Einstufungen aller bekannten Schlüssel aus Sicht von `ich` zum Zeitpunkt `jetzt` (Sekunden). Wirft nie.
/// Ablauf: (1) Netz und PPR; (2) erstes Urteil mit Grundgewichten; (3) daraus Bürgen-Abzüge, Bestätigungen, Fehlmeldungen und Budget;
/// (4) zweites, endgültiges Urteil mit den berichtigten Gewichten. Keine Rückkopplung darüber hinaus (siehe docs/recherche/vertrauen.md).
export function berechne(ich: Schluessel, daten: Daten = leereDaten(), jetzt: number, eigene: Partial<Parameter> = {}): Ergebnis {
  const p: Parameter = { ...STANDARD, ...eigene };
  const bekannt = new Map<Schluessel, Einstufung>();
  const leer: Urteil = { stufe: 0, last: 0, stimmen: 0 };
  const selbst = einst(ich, 0, false, 1, leer);
  const erg = (): Ergebnis => ({ ich, jetzt, bekannt, einstufung: (k) => (k === ich ? selbst : bekannt.get(k) ?? einst(k, 0, true, 0, leer)) });
  if (!Number.isFinite(jetzt)) return erg();
  const d = ausschnitt(ich, daten, p.schritte);
  const netz = baueNetz(d, jetzt, p);
  const rang = ppr(ich, netz.adj, p);
  // Bezugswert: Mittel (Median) der Werte meiner direkten, stärkeren Partner. Ohne solche Partner traue ich niemandem.
  const eigeneKanten = [...(netz.adj.get(ich) ?? new Map<Schluessel, number>())].filter(([, w]) => w >= 0.2).map(([k]) => rang.get(k) ?? 0).sort((a, b) => a - b);
  const bezug = eigeneKanten.length ? eigeneKanten[Math.floor(eigeneKanten.length / 2)]! : Infinity;
  const grund = new Map<Schluessel, number>();
  for (const [k, v] of rang) grund.set(k, k === ich ? 1 : Math.min(1, v / bezug));
  const g = sammle(daten.meldungen, daten.einsprueche, daten.entlastungen, jetzt, p, daten.eingang);
  const nachbarn = verbundenheit(netz, p);
  const einstieg = einstiege(ich, netz);
  const schwank = schwankungen(ich, p);
  const lage = (gewicht: (k: Schluessel) => number, zugelassen: Set<string> | null): Meldelage =>
    ({ ich, p, netz, gewicht, meldungen: g.meldungen, einsprueche: g.einsprueche, entlastungen: g.entlastungen, zugelassen, nachbarn, einstieg, schwank });
  // (2) erstes Urteil
  const l1 = lage((k) => grund.get(k) ?? 0, null);
  const u1 = new Map<Schluessel, Urteil>();
  for (const z of g.meldungen.keys()) u1.set(z, urteil(l1, z, jetzt));
  // (3) Abzüge für Bürgen, Bestätigung, Fehlmeldungen, Budget
  const abzug = new Map<Schluessel, number>();
  for (const b of netz.buergschaften) {
    const s = u1.get(b.ziel)?.stufe ?? 0;
    if (!s) continue;
    const a = p.buergenAnteil * (s / 3) * (netz.buergGewicht.get(b)! / p.buergGewicht);
    abzug.set(b.buerge, Math.min(p.abzugMax, (abzug.get(b.buerge) ?? 0) + a));
  }
  const cache = new Map<string, number>();
  const stufeBei = (z: Schluessel, tau: number): number => {
    const key = `${z}@${tau}`;
    let s = cache.get(key);
    if (s === undefined) cache.set(key, (s = urteil(l1, z, tau).stufe));
    return s;
  };
  const bestaetigt = (m: { ziel: Schluessel; zeit: number }): boolean => (u1.get(m.ziel)?.stufe ?? 0) > 0 || stufeBei(m.ziel, Math.min(jetzt, m.zeit + p.frist)) > 0;
  const fehl = new Map<Schluessel, number>();
  for (const l of g.meldungen.values()) for (const m of l) {
    if (m.zeit + p.frist > jetzt || bestaetigt(m)) continue;
    fehl.set(m.melder, (fehl.get(m.melder) ?? 0) + halb(jetzt - m.zeit - p.frist, p.fehlHalbwert));
  }
  const zugelassen = budgetFilter(g.meldungen, bestaetigt, p);
  const vertrauen = (k: Schluessel): number => (grund.get(k) ?? 0) * (1 - (abzug.get(k) ?? 0));
  const gewicht = (k: Schluessel): number => vertrauen(k) / (1 + p.fehlStrafe * (fehl.get(k) ?? 0));
  // (4) endgültiges Urteil
  const l2 = lage(gewicht, zugelassen);
  const alleSchluessel = new Set<Schluessel>([...grund.keys(), ...g.meldungen.keys()]);
  for (const l of g.meldungen.values()) for (const m of l) alleSchluessel.add(m.melder);
  for (const k of alleSchluessel) {
    if (k === ich) continue;
    const u = g.meldungen.has(k) ? urteil(l2, k, jetzt) : leer;
    const v = vertrauen(k);
    bekannt.set(k, einst(k, u.stufe, v < p.neuSchwelle, v, u));
  }
  return erg();
}

/// Frühester Zeitpunkt (Sekunden), ab dem `ziel` ohne neue Meldungen höchstens Stufe `unter` hat; null, wenn schon jetzt darunter.
/// Sucht schrittweise in Tagen bis zum Ende der Meldefrist. Zeigt dem Betroffenen, wann die Strafe abläuft.
export function ablaufZeit(ich: Schluessel, daten: Daten, ziel: Schluessel, jetzt: number, unter: Stufe = 1, eigene: Partial<Parameter> = {}): number | null {
  const p = { ...STANDARD, ...eigene };
  if (berechne(ich, daten, jetzt, p).einstufung(ziel).stufe < unter) return null;
  for (let t = jetzt + TAG; t <= jetzt + p.meldeMaxAlter + 2 * TAG; t += TAG) {
    if (berechne(ich, daten, t, p).einstufung(ziel).stufe < unter) return t;
  }
  return null;
}
