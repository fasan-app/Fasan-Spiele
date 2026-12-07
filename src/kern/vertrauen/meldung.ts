// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vertrauen (A30): Meldungen, unabhängige Stimmen, Stufen mit Ablauf, Einspruch, Bürgenhaftung. MPL-2.0
import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';
import { ART, type Parameter, type Schluessel, type Stufe } from './typen';
import { pruefeEinspruchOderEntlastung, pruefeMeldung, wirksam, type GepruftMeldung, type GepruftZiel } from './ereignisse';
import { paarSchluessel, type Netz } from './netz';
import { pruefeRaumMeldung } from './raummeldung';
import type { Ereignis } from '../../netz/nostr';

const halb = (alter: number, halbwert: number): number => Math.pow(0.5, Math.max(0, alter) / halbwert);

/// Schwellen je Betrachter leicht verschieden, aber fest: aus dem eigenen Schlüssel abgeleitet (±schwankung).
export function schwankungen(ich: Schluessel, p: Parameter): [number, number, number] {
  const f = (i: number): number => {
    const h = sha256(utf8ToBytes(`fasan-vertrauen:schwelle:${i}:${ich}`));
    const u = ((h[0]! << 8) | h[1]!) / 65535;
    return 1 + p.schwankung * (2 * u - 1);
  };
  return [f(1), f(2), f(3)];
}

export interface Meldelage {
  ich: Schluessel;
  p: Parameter;
  netz: Netz;
  /// Gewicht je Melder/Entlaster (schon mit Vertrauen, Abzug, Fehlmeldungen verrechnet).
  gewicht: (k: Schluessel) => number;
  meldungen: Map<Schluessel, GepruftMeldung[]>; // je Ziel, nach Zeit sortiert
  einsprueche: GepruftZiel[];
  entlastungen: Map<Schluessel, GepruftZiel[]>; // je Entlasteter
  /// Nur diese Meldungen zählen (Budget). null = alle.
  zugelassen: Set<string> | null;
  nachbarn: Map<Schluessel, Set<Schluessel>>; // Verbundenheit zum Erkennen abgesprochener Gruppen
  einstieg: Map<Schluessel, Schluessel>; // über welchen meiner direkten Partner jemand für mich erreichbar ist
  schwank: [number, number, number];
}

export function sammle(meldungen: readonly Ereignis[], einsprueche: readonly Ereignis[], entlastungen: readonly Ereignis[], jetzt: number, p: Parameter, eingang?: ReadonlyMap<string, number>) {
  const ms = new Map<Schluessel, GepruftMeldung[]>();
  const gesehen = new Set<string>();
  for (const e of meldungen) {
    const m0 = pruefeMeldung(e) ?? pruefeRaumMeldung(e);
    const m = m0 && { ...m0, zeit: wirksam(m0.zeit, [m0.id], eingang) };
    if (!m || m.zeit > jetzt || jetzt - m.zeit > p.meldeMaxAlter || gesehen.has(m.id)) continue;
    gesehen.add(m.id);
    (ms.get(m.ziel) ?? ms.set(m.ziel, []).get(m.ziel)!).push(m);
  }
  for (const l of ms.values()) l.sort((a, b) => a.zeit - b.zeit || (a.id < b.id ? -1 : 1));
  const es: GepruftZiel[] = [];
  for (const e of einsprueche) { const g0 = pruefeEinspruchOderEntlastung(e, ART.einspruch); const g = g0 && { ...g0, zeit: wirksam(g0.zeit, [g0.id], eingang) }; if (g && g.zeit <= jetzt) es.push(g); }
  const en = new Map<Schluessel, GepruftZiel[]>();
  for (const e of entlastungen) {
    const g0 = pruefeEinspruchOderEntlastung(e, ART.entlastung);
    const g = g0 && { ...g0, zeit: wirksam(g0.zeit, [g0.id], eingang) };
    if (!g || !g.ziel || g.zeit > jetzt || jetzt - g.zeit > p.meldeMaxAlter) continue;
    (en.get(g.ziel) ?? en.set(g.ziel, []).get(g.ziel)!).push(g);
  }
  return { meldungen: ms, einsprueche: es, entlastungen: en };
}

/// Verbundenheit: Partien mit Gewicht ab `unabhaengig` oder eine Bürgschaft zwischen zwei Schlüsseln.
export function verbundenheit(netz: Netz, p: Parameter): Map<Schluessel, Set<Schluessel>> {
  const nb = new Map<Schluessel, Set<Schluessel>>();
  const add = (u: Schluessel, v: Schluessel): void => {
    (nb.get(u) ?? nb.set(u, new Set()).get(u)!).add(v);
    (nb.get(v) ?? nb.set(v, new Set()).get(v)!).add(u);
  };
  for (const [k, w] of netz.partien) if (w >= p.unabhaengig) { const [x, y] = k.split('|') as [string, string]; add(x, y); }
  for (const b of netz.buergschaften) add(b.buerge, b.ziel);
  return nb;
}

/// Gruppiert Schlüssel in verbundene Gruppen (Union-Find) und gibt je Gruppe das größte Einzelgewicht zurück: eine Gruppe = eine Stimme.
export function stimmen(nachbarn: Map<Schluessel, Set<Schluessel>>, gew: Map<Schluessel, number>, einstieg?: Map<Schluessel, Schluessel>): number[] {
  const eltern = new Map<Schluessel, Schluessel>();
  const wurzel = (k: Schluessel): Schluessel => {
    let r = k;
    while (eltern.get(r) !== r) r = eltern.get(r)!;
    let c = k;
    while (eltern.get(c) !== r) { const n = eltern.get(c)!; eltern.set(c, r); c = n; }
    return r;
  };
  for (const k of gew.keys()) eltern.set(k, k);
  for (const k of gew.keys()) for (const v of nachbarn.get(k) ?? []) if (gew.has(v)) { const a = wurzel(k), b = wurzel(v); if (a !== b) eltern.set(a < b ? b : a, a < b ? a : b); }
  // Wer nur über denselben Partner von mir erreichbar ist, gehört zur selben Gruppe (verdeckte Kanten zwischen Fremden kenne ich nicht).
  if (einstieg) {
    const tor = new Map<Schluessel, Schluessel>();
    for (const k of gew.keys()) {
      const e = einstieg.get(k);
      if (e === undefined) continue;
      const andere = tor.get(e);
      if (andere === undefined) tor.set(e, k);
      else { const a = wurzel(k), b = wurzel(andere); if (a !== b) eltern.set(a < b ? b : a, a < b ? a : b); }
    }
  }
  const best = new Map<Schluessel, number>();
  for (const [k, w] of gew) { const r = wurzel(k); best.set(r, Math.max(best.get(r) ?? 0, w)); }
  return [...best.values()];
}

export interface Urteil { stufe: Stufe; last: number; stimmen: number }
export const KEIN_URTEIL: Urteil = { stufe: 0, last: 0, stimmen: 0 };

/// Urteil über `ziel` zum Zeitpunkt `tau` (nur Meldungen bis dahin). Die Last ist die Summe der Stimmen unabhängiger Gruppen, jede mit dem
/// größten Gewicht eines Mitglieds, abgezinst nach Alter. Stufe nur, wenn auch genug verschiedene Gruppen melden. Mit Einspruch des
/// Gemeldeten zählen Entlastungen (gleich berechnet) abgeschwächt dagegen. Alles läuft mit der Zeit von selbst ab.
export function urteil(l: Meldelage, ziel: Schluessel, tau: number): Urteil {
  if (ziel === l.ich) return KEIN_URTEIL;
  const alle = l.meldungen.get(ziel);
  if (!alle?.length) return KEIN_URTEIL;
  const p = l.p;
  const neuste = new Map<Schluessel, GepruftMeldung>();
  for (const m of alle) {
    if (m.zeit > tau || tau - m.zeit > p.meldeMaxAlter) continue;
    if (l.zugelassen && !l.zugelassen.has(m.id)) continue;
    neuste.set(m.melder, m); // sortiert nach Zeit: die neueste je Melder bleibt
  }
  const gew = new Map<Schluessel, number>();
  for (const m of neuste.values()) {
    const w = l.gewicht(m.melder) * halb(tau - m.zeit, p.meldeHalbwert);
    if (w > 1e-9) gew.set(m.melder, w);
  }
  const gruppen = stimmen(l.nachbarn, gew, l.einstieg);
  let last = gruppen.reduce((a, b) => a + b, 0);
  const zaehlen = gruppen.filter((w) => w >= 0.02).length;
  if (l.einsprueche.some((e) => e.autor === ziel && e.zeit <= tau)) {
    const eg = new Map<Schluessel, number>();
    for (const e of l.entlastungen.get(ziel) ?? []) {
      if (e.zeit > tau || tau - e.zeit > p.meldeMaxAlter) continue;
      const w = l.gewicht(e.autor) * halb(tau - e.zeit, p.meldeHalbwert);
      if (w > 1e-9) eg.set(e.autor, Math.max(eg.get(e.autor) ?? 0, w));
    }
    last = Math.max(0, last - p.entlastung * stimmen(l.nachbarn, eg, l.einstieg).reduce((a, b) => a + b, 0));
  }
  let stufe: Stufe = 0;
  for (let i = 0; i < 3; i++) if (last >= p.schwellen[i]! * l.schwank[i]! && zaehlen >= p.mindestStimmen[i]!) stufe = (i + 1) as Stufe;
  return { stufe, last, stimmen: zaehlen };
}

/// Meldebudget: Wer schon `meldeBudget` unbestätigte Meldungen im Fenster offen hat, dessen weitere zählen nicht. Bestätigte kosten nichts (Erstattung).
export function budgetFilter(alle: Map<Schluessel, GepruftMeldung[]>, bestaetigt: (m: GepruftMeldung) => boolean, p: Parameter): Set<string> {
  const je = new Map<Schluessel, GepruftMeldung[]>();
  for (const l of alle.values()) for (const m of l) (je.get(m.melder) ?? je.set(m.melder, []).get(m.melder)!).push(m);
  const ok = new Set<string>();
  for (const l of je.values()) {
    l.sort((a, b) => a.zeit - b.zeit || (a.id < b.id ? -1 : 1));
    const offen: number[] = [];
    for (const m of l) {
      const frei = bestaetigt(m);
      while (offen.length && m.zeit - offen[0]! > p.budgetFenster) offen.shift();
      if (frei) { ok.add(m.id); continue; }
      if (offen.length >= p.meldeBudget) continue;
      offen.push(m.zeit);
      ok.add(m.id);
    }
  }
  return ok;
}

export { paarSchluessel, halb };

/// Für jeden von mir erreichbaren Schlüssel: der Partner im ersten Schritt, über den der stärkste Weg läuft (Breitensuche, bei Gleichstand
/// der kleinere Schlüssel). Mich selbst und nicht erreichbare Schlüssel gibt es hier nicht.
export function einstiege(ich: Schluessel, netz: Netz): Map<Schluessel, Schluessel> {
  const dist = new Map<Schluessel, number>([[ich, 0]]);
  const tor = new Map<Schluessel, Schluessel>();
  let rand = [ich];
  for (let d = 1; rand.length; d++) {
    const kandidat = new Map<Schluessel, { von: Schluessel; w: number }>();
    for (const u of rand) for (const [v, w] of netz.adj.get(u) ?? []) {
      if (dist.has(v)) continue;
      const alt = kandidat.get(v);
      if (!alt || w > alt.w || (w === alt.w && u < alt.von)) kandidat.set(v, { von: u, w });
    }
    rand = [];
    for (const [v, c] of kandidat) { dist.set(v, d); tor.set(v, d === 1 ? v : tor.get(c.von)!); rand.push(v); }
  }
  return tor;
}
