// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vertrauen (A30): Vertrauensnetz aus Zeugnissen und Bürgschaften, Datenschutz-Ausschnitt, Personalized PageRank. MPL-2.0
import { pruefeBuergschaft, pruefeZeugnis, wirksam, type GepruftBuergschaft } from './ereignisse';
import { TAG, type Daten, type Parameter, type Partie, type Schluessel, type Zeugnis } from './typen';
import type { Ereignis } from '../../netz/nostr';

export interface Netz {
  /// Gerichtete, gewichtete Kanten (Partien in beide Richtungen, Bürgschaft vom Bürgen zum Eingeladenen).
  adj: Map<Schluessel, Map<Schluessel, number>>;
  /// Ungerichtete Partie-Kanten (Schlüssel „x|y“, x < y) mit Gewicht, zum Erkennen verbundener Meldender.
  partien: Map<string, number>;
  buergschaften: GepruftBuergschaft[]; // die gezählten, je mit Gewicht
  buergGewicht: Map<GepruftBuergschaft, number>;
  erstGesehen: Map<Schluessel, number>;
}

export const paarSchluessel = (u: Schluessel, v: Schluessel): string => (u < v ? `${u}|${v}` : `${v}|${u}`);
/// Form einer vorgeprüften Partie (Müll in der Eingabe darf nie werfen): zwei verschiedene Schlüssel, x < y, endliche Zeit.
const partieOk = (q: Partie): Partie | null =>
  q && typeof q.x === 'string' && typeof q.y === 'string' && q.x < q.y && typeof q.schluessel === 'string' && Number.isFinite(q.zeit) && Array.isArray(q.ids) ? q : null;
const tagNr = (t: number): number => Math.floor(t / TAG);
const halb = (alter: number, halbwert: number): number => Math.pow(0.5, Math.max(0, alter) / halbwert);

function addKante(adj: Netz['adj'], u: Schluessel, v: Schluessel, w: number): void {
  let m = adj.get(u);
  if (!m) adj.set(u, (m = new Map()));
  m.set(v, Math.min(1, (m.get(v) ?? 0) + w));
}

/// Baut das Netz zum Zeitpunkt `jetzt`. Zeugnisse aus der Zukunft oder zu alt zählen nicht; doppelte (gleiche Partie) zählen einmal;
/// pro Paar und pro Person ist das Wachstum je Tag gedeckelt; der Wert jeder Partie verfällt mit der Zeit.
export function baueNetz(daten: Pick<Daten, 'zeugnisse' | 'buergschaften' | 'eingang' | 'partien'>, jetzt: number, p: Parameter): Netz {
  const netz: Netz = { adj: new Map(), partien: new Map(), buergschaften: [], buergGewicht: new Map(), erstGesehen: new Map() };
  if (!Number.isFinite(jetzt)) return netz;
  const gesehen = new Set<string>();
  const alle: Partie[] = [];
  const nimm = (g0: Partie | null): void => {
    const g = g0 && { ...g0, zeit: wirksam(g0.zeit, g0.ids, daten.eingang) };
    if (g && g.zeit <= jetzt && jetzt - g.zeit <= p.maxAlter) alle.push(g);
  };
  for (const z of daten.zeugnisse) nimm(pruefeZeugnis(z));
  for (const q of daten.partien ?? []) nimm(partieOk(q));
  // Erst sortieren, dann Doppelte (gleiche Partie) entfernen: die früheste zählt, unabhängig von der Eingabereihenfolge.
  alle.sort((a, b) => a.zeit - b.zeit || (a.schluessel < b.schluessel ? -1 : a.schluessel > b.schluessel ? 1 : 0));
  const ok = alle.filter((g) => !gesehen.has(g.schluessel) && !!gesehen.add(g.schluessel));
  const paarTag = new Map<string, number>(), personTag = new Map<string, number>();
  const summe = new Map<string, number>();
  const sehen = (k: Schluessel, t: number): void => { const alt = netz.erstGesehen.get(k); if (alt === undefined || t < alt) netz.erstGesehen.set(k, t); };
  for (const g of ok) {
    const tn = tagNr(g.zeit), pk = `${paarSchluessel(g.x, g.y)}#${tn}`, xk = `${g.x}#${tn}`, yk = `${g.y}#${tn}`;
    if ((paarTag.get(pk) ?? 0) >= p.paarProTag || (personTag.get(xk) ?? 0) >= p.personProTag || (personTag.get(yk) ?? 0) >= p.personProTag) continue;
    paarTag.set(pk, (paarTag.get(pk) ?? 0) + 1);
    personTag.set(xk, (personTag.get(xk) ?? 0) + 1);
    personTag.set(yk, (personTag.get(yk) ?? 0) + 1);
    const k = paarSchluessel(g.x, g.y);
    summe.set(k, (summe.get(k) ?? 0) + halb(jetzt - g.zeit, p.halbwertPartie));
    sehen(g.x, g.zeit); sehen(g.y, g.zeit);
  }
  for (const [k, s] of summe) {
    const w = Math.min(1, s / p.kanteSaettigung);
    if (!(w > 0)) continue;
    const [x, y] = k.split('|') as [string, string];
    netz.partien.set(k, w);
    addKante(netz.adj, x, y, w);
    addKante(netz.adj, y, x, w);
  }
  // Bürgschaften: je Bürge die neuesten buergenMax, je Paar eine.
  const bs = new Map<Schluessel, GepruftBuergschaft[]>();
  const paare = new Set<string>();
  const alleB: GepruftBuergschaft[] = [];
  for (const e of daten.buergschaften) {
    const b0 = pruefeBuergschaft(e);
    const b = b0 && { ...b0, zeit: wirksam(b0.zeit, [b0.id], daten.eingang) };
    if (!b || b.zeit > jetzt || jetzt - b.zeit > p.maxAlter) continue;
    alleB.push(b);
  }
  alleB.sort((a, b) => b.zeit - a.zeit || (a.ziel < b.ziel ? -1 : a.ziel > b.ziel ? 1 : a.buerge < b.buerge ? -1 : a.buerge > b.buerge ? 1 : 0));
  for (const b of alleB) {
    const k = `${b.buerge}>${b.ziel}`;
    if (paare.has(k)) continue; // je Paar zählt die neueste
    paare.add(k);
    const l = bs.get(b.buerge) ?? [];
    if (l.length >= p.buergenMax) continue;
    l.push(b);
    bs.set(b.buerge, l);
    const w = p.buergGewicht * halb(jetzt - b.zeit, p.halbwertBuergschaft);
    netz.buergschaften.push(b);
    netz.buergGewicht.set(b, w);
    addKante(netz.adj, b.buerge, b.ziel, w);
    sehen(b.buerge, b.zeit); sehen(b.ziel, b.zeit);
  }
  return netz;
}

/// Personalized PageRank: Start und Rücksprung immer beim Betrachter. Ein Knoten gibt höchstens seine Masse weiter,
/// geteilt durch max(Summe seiner Kantengewichte, minAusgang): wer wenig Kanten hat, verliert den Rest (kein Überschuss durch Einzelkante).
export function ppr(ich: Schluessel, adj: Netz['adj'], p: Parameter): Map<Schluessel, number> {
  const knoten = new Set<Schluessel>([ich]);
  for (const [u, m] of adj) { knoten.add(u); for (const v of m.keys()) knoten.add(v); }
  const liste = [...knoten].sort();
  const idx = new Map(liste.map((k, i) => [k, i] as const));
  const n = liste.length;
  const aus: { v: number; w: number }[][] = liste.map(() => []);
  const faktor = new Float64Array(n);
  for (const [u, m] of adj) {
    const i = idx.get(u)!;
    let s = 0;
    for (const [v, w] of m) { aus[i]!.push({ v: idx.get(v)!, w }); s += w; }
    faktor[i] = 1 / Math.max(s, p.minAusgang);
  }
  const start = idx.get(ich)!;
  let x = new Float64Array(n);
  x[start] = 1;
  for (let r = 0; r < p.runden; r++) {
    const y = new Float64Array(n);
    y[start] = 1 - p.daempfung;
    for (let i = 0; i < n; i++) {
      const m = x[i]!;
      if (m === 0) continue;
      const f = m * p.daempfung * faktor[i]!;
      for (const k of aus[i]!) y[k.v] = y[k.v]! + f * k.w;
    }
    x = y;
  }
  return new Map(liste.map((k, i) => [k, x[i]!] as const));
}

// ── Datenschutz ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/// Was ich anderen von mir gebe: nur meine eigenen Zeugnisse (ich bin Beteiligter) und Bürgschaften, an denen ich beteiligt bin.
/// Fremde Kanten gebe ich nie weiter. So sieht ein Betrachter höchstens zwei Schritte: seine eigenen Kanten und die seiner Partner.
export function teilen(ich: Schluessel, daten: Pick<Daten, 'zeugnisse' | 'buergschaften' | 'partien'>): { zeugnisse: Zeugnis[]; partien: Partie[]; buergschaften: Ereignis[] } {
  return {
    zeugnisse: daten.zeugnisse.filter((z) => z?.a?.pubkey === ich || z?.b?.pubkey === ich),
    partien: (daten.partien ?? []).filter((q) => q?.x === ich || q?.y === ich),
    buergschaften: daten.buergschaften.filter((e) => e?.pubkey === ich || (Array.isArray(e?.tags) && e.tags.some((t) => t?.[0] === 'p' && t[1] === ich))),
  };
}

/// Beschränkt Daten auf Kanten bis `schritte` Schritte vom Betrachter (Abstand der Kante = Abstand ihres näheren Endpunkts + 1).
/// Meldungen, Einsprüche und Entlastungen bleiben unverändert (sie sind für Räume bestimmt, enthalten aber nur Melder, Ziel, Beweis).
export function ausschnitt<D extends Pick<Daten, 'zeugnisse' | 'buergschaften' | 'partien'>>(ich: Schluessel, daten: D, schritte: number): D {
  if (!Number.isFinite(schritte)) return daten;
  const nachbarn = new Map<Schluessel, Set<Schluessel>>();
  const verb = (u: Schluessel, v: Schluessel): void => {
    (nachbarn.get(u) ?? nachbarn.set(u, new Set()).get(u)!).add(v);
    (nachbarn.get(v) ?? nachbarn.set(v, new Set()).get(v)!).add(u);
  };
  for (const z of daten.zeugnisse) { if (pruefeZeugnis(z)) verb(z.a.pubkey, z.b.pubkey); }
  for (const q of daten.partien ?? []) { if (partieOk(q)) verb(q.x, q.y); }
  for (const e of daten.buergschaften) { const b = pruefeBuergschaft(e); if (b) verb(b.buerge, b.ziel); }
  const abstand = new Map<Schluessel, number>([[ich, 0]]);
  let rand = [ich];
  for (let d = 1; d < schritte && rand.length; d++) {
    const neu: Schluessel[] = [];
    for (const u of rand) for (const v of nachbarn.get(u) ?? []) if (!abstand.has(v)) { abstand.set(v, d); neu.push(v); }
    rand = neu;
  }
  const nah = (u: Schluessel, v: Schluessel): boolean => abstand.has(u) || abstand.has(v);
  return {
    ...daten,
    zeugnisse: daten.zeugnisse.filter((z) => { const g = pruefeZeugnis(z); return !!g && nah(g.x, g.y); }),
    ...(daten.partien ? { partien: daten.partien.filter((q) => !!partieOk(q) && nah(q.x, q.y)) } : {}),
    buergschaften: daten.buergschaften.filter((e) => { const b = pruefeBuergschaft(e); return !!b && nah(b.buerge, b.ziel); }),
  };
}
