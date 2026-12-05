// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Partie-Zeugnis (A31, Ranglisten-Fundament). Reines Modul: kein Netz, keine Oberfläche, Zeit immer Parameter.
//
// Nach einer Online-Partie rechnet jedes Gerät aus der geprüften Zugkette dasselbe Ergebnis aus und signiert es mit dem
// Konto-Schlüssel (Ereignisart 7490, „Hälfte“). Der Inhalt ist kanonisches JSON und für alle Beteiligten Byte für Byte gleich;
// ein Zeugnis ist erst vollständig, wenn jeder Beteiligte genau diesen Inhalt signiert hat („gegenseitig“). Wer sich weigert oder
// etwas anderes signiert, bekommt kein Zeugnis – und damit weder Sieg noch Niederlage in einer Rangliste.
//
//   Inhalt: { v, spiel, klasse, partie, kette, zuege, ergebnis: [{ k: Schlüssel, a: s|u|n, p: Punkte }] }
//   - klasse: Wertungsklasse (kern/varianten.ts `klasse`, oder „standard“ für Spiele ohne Regelsatz, „frei“ nur für Vertrauens-Kanten)
//   - partie: Kennung der Partie, abgeleitet (SHA-256), verrät nicht den Raum
//   - kette: Prüfsumme des letzten Zuggliedes (Zugketten-Hash): bindet das Ergebnis an genau diese Partie
//   - Die Uhr steht nicht im Inhalt. `created_at` der Ereignisse ist nur eine Seitenangabe (Reihenfolge und Verfall der Wertung,
//     nie Sieger oder Gültigkeit); die Hälften müssen höchstens `maxSpanne` auseinanderliegen.
// Ereignisarten: 7490 Hälfte (öffentlich oder im Umschlag), 7491 Umschlag (netz/zeugnis.ts). 7470–7474 gehören dem Vertrauen,
// 7480–7489 den Freunden; 7492–7499 bleiben frei. MPL-2.0
import { kanonisch, summe } from '../hash';
import { erstelle, gueltig, tagWert, type Ereignis } from '../../netz/nostr';
import { FREI } from '../varianten';
import { TAG } from '../vertrauen/typen';
import type { Partie } from '../vertrauen/typen';
import { wirksam } from '../vertrauen/ereignisse';

export const ART_ZEUGNIS = 7490;
export const ART_UMSCHLAG = 7491;
/// Klasse für Spiele ohne Regelsatz (eine einzige Rangliste).
export const KLASSE_STANDARD = 'standard';
export const MAX_TEILNEHMER = 6;
/// Öffentlicher Merker: Tag „t“ = `fasan-rang/<spiel>/<klasse>` (nur Einzelbuchstaben-Tags werden von Relays verlässlich gefiltert).
export const rangTag = (spiel: string, klasse: string): string => `fasan-rang/${spiel}/${klasse}`;

export type Ausgang = 's' | 'u' | 'n';
export interface Eintrag { k: string; a: Ausgang; p: number }
export interface ZeugnisInhalt {
  v: 1;
  spiel: string;
  klasse: string;
  partie: string;
  kette: string;
  zuege: number;
  ergebnis: Eintrag[];
}

const HEX64 = /^[0-9a-f]{64}$/;
const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
const istObjekt = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const nurSchluessel = (o: Record<string, unknown>, erlaubt: readonly string[]) => Object.keys(o).length === erlaubt.length && erlaubt.every((k) => Object.hasOwn(o, k));

/// Kennung der Partie im Zeugnis: ein Hash, damit die Raum-Kennung nicht öffentlich wird.
export const partieKennung = (kopfPartie: string): string => summe(['fasan-spiele/zeugnis/partie/v1', kopfPartie]);

/// Streng prüfen und normalisieren. Null bei jeder Abweichung (unbekannte Felder, falsche Reihenfolge, doppelte Schlüssel, …).
export function inhaltPruefen(roh: unknown): ZeugnisInhalt | null {
  try {
    if (!istObjekt(roh) || !nurSchluessel(roh, ['v', 'spiel', 'klasse', 'partie', 'kette', 'zuege', 'ergebnis'])) return null;
    const { v, spiel, klasse, partie, kette, zuege, ergebnis } = roh;
    if (v !== 1 || typeof spiel !== 'string' || !NAME.test(spiel) || typeof klasse !== 'string' || !NAME.test(klasse)) return null;
    if (typeof partie !== 'string' || !HEX64.test(partie) || typeof kette !== 'string' || !HEX64.test(kette)) return null;
    if (!Number.isInteger(zuege) || (zuege as number) < 1 || (zuege as number) > 100000) return null;
    if (!Array.isArray(ergebnis) || ergebnis.length < 2 || ergebnis.length > MAX_TEILNEHMER) return null;
    const aus: Eintrag[] = [];
    for (const e of ergebnis) {
      if (!istObjekt(e) || !nurSchluessel(e, ['k', 'a', 'p'])) return null;
      if (typeof e.k !== 'string' || !HEX64.test(e.k) || (e.a !== 's' && e.a !== 'u' && e.a !== 'n')) return null;
      if (!Number.isInteger(e.p) || (e.p as number) < 0 || (e.p as number) > 10_000_000) return null;
      aus.push({ k: e.k, a: e.a, p: e.p as number });
    }
    for (let i = 1; i < aus.length; i++) if (!(aus[i - 1]!.k < aus[i]!.k)) return null; // aufsteigend, keine Doppelten
    const s = aus.filter((e) => e.a === 's').length, u = aus.filter((e) => e.a === 'u').length, n = aus.filter((e) => e.a === 'n').length;
    if (!((u === aus.length) || (u === 0 && s >= 1 && n >= 1))) return null; // entweder alle unentschieden oder Sieger und Verlierer
    return { v: 1, spiel, klasse, partie, kette, zuege: zuege as number, ergebnis: aus };
  } catch {
    return null;
  }
}

/// Ausgänge je Platz aus der Siegerliste der Regeln (kern/regeln.ts `Ende.sieger`): leer oder alle = unentschieden.
export function ausgaenge(sieger: readonly number[], anzahl: number): Ausgang[] {
  const s = new Set(sieger.filter((i) => Number.isInteger(i) && i >= 0 && i < anzahl));
  if (s.size === 0 || s.size >= anzahl) return Array.from({ length: anzahl }, () => 'u');
  return Array.from({ length: anzahl }, (_, i) => (s.has(i) ? 's' : 'n'));
}

export interface ZeugnisEingabe {
  spiel: string; klasse: string;
  /// `kopf.partie` der Zugkette
  partie: string;
  /// Prüfsumme des letzten Zuggliedes
  kette: string;
  zuege: number;
  teilnehmer: { konto: string; ausgang: Ausgang; punkte: number }[];
}

/// Der Inhalt, den jeder Beteiligte aus derselben Zugkette gleich bekommt. Null, wenn er ungültig wäre.
export function inhaltBauen(e: ZeugnisEingabe): ZeugnisInhalt | null {
  const ergebnis = e.teilnehmer.map((x) => ({ k: x.konto, a: x.ausgang, p: Math.max(0, Math.min(10_000_000, Math.round(Number.isFinite(x.punkte) ? x.punkte : 0))) }))
    .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
  return inhaltPruefen({ v: 1, spiel: e.spiel, klasse: e.klasse, partie: partieKennung(e.partie), kette: e.kette, zuege: e.zuege, ergebnis });
}

/// Zeugnis-Kennung: Prüfsumme des kanonischen Inhalts. Gleich für alle Beteiligten, wenn sie dasselbe sehen.
export const zeugnisId = (i: ZeugnisInhalt): string => summe(i);

/// Meine Hälfte. Öffentlich oder im Umschlag; `zeit` ist nur die Seitenangabe.
export function haelfte(priv: string, inhalt: ZeugnisInhalt, zeit?: number): Ereignis {
  const i = inhaltPruefen(inhalt);
  if (!i) throw new Error('Zeugnis-Inhalt ungültig');
  return erstelle(priv, { kind: ART_ZEUGNIS, tags: [['d', i.partie], ['t', rangTag(i.spiel, i.klasse)]], content: kanonisch(i), created_at: zeit });
}

export interface GepruftHaelfte { id: string; signer: string; inhalt: ZeugnisInhalt; zid: string; zeit: number }

/// Hälfte prüfen: Signatur, Art, kanonische Form des Inhalts (kein anderer Text mit gleicher Bedeutung), Unterzeichner steht im
/// Ergebnis, Tag d passt. Wirft nie.
export function pruefeHaelfte(e: unknown): GepruftHaelfte | null {
  try {
    if (!gueltig(e) || e.kind !== ART_ZEUGNIS || e.content.length > 3000 || e.created_at < 0) return null;
    const inhalt = inhaltPruefen(JSON.parse(e.content));
    if (!inhalt || kanonisch(inhalt) !== e.content) return null;
    if (!inhalt.ergebnis.some((x) => x.k === e.pubkey) || tagWert(e, 'd') !== inhalt.partie) return null;
    return { id: e.id, signer: e.pubkey, inhalt, zid: zeugnisId(inhalt), zeit: e.created_at };
  } catch {
    return null;
  }
}

/// Ein vollständiges, gegenseitig signiertes Zeugnis.
export interface Zeugnis {
  id: string;
  inhalt: ZeugnisInhalt;
  /// wirksame Zeit (Seitenangabe): die späteste der Hälften, nie früher als dieses Gerät sie sah
  zeit: number;
  /// Kennungen der Hälften (sortiert nach Unterzeichner)
  haelften: string[];
}

export interface SammelOptionen {
  /// wann dieses Gerät ein Ereignis zuerst sah (id → Sekunden), gegen Rückdatieren (wie kern/vertrauen)
  eingang?: ReadonlyMap<string, number>;
  /// so weit dürfen die Zeiten der Hälften auseinanderliegen (Sekunden); Standard 7 Tage
  maxSpanne?: number;
}

const vor = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/// Macht aus beliebig vielen, beliebig geordneten Hälften die vollständigen Zeugnisse. Ergebnis hängt nur von der MENGE der Hälften ab
/// (nicht von Reihenfolge, Doppelten oder Müll): sortiert nach (Zeit, Kennung). Regeln:
///  - ungültige Hälften zählen nicht; je Unterzeichner und Inhalt zählt die früheste Hälfte;
///  - vollständig = jeder im Ergebnis genannte Schlüssel hat genau diesen Inhalt signiert, Zeiten höchstens `maxSpanne` auseinander;
///  - dieselbe Partie (gleiche Kennung und gleiche Beteiligte) oder dieselbe Zugkette zählt nur einmal (das früheste Zeugnis).
export function sammle(haelften: readonly unknown[], o: SammelOptionen = {}): Zeugnis[] {
  const spanne = o.maxSpanne ?? 7 * TAG;
  const nachZid = new Map<string, Map<string, GepruftHaelfte>>();
  for (const roh of haelften) {
    const h = pruefeHaelfte(roh);
    if (!h) continue;
    const z = { ...h, zeit: wirksam(h.zeit, [h.id], o.eingang) };
    const je = nachZid.get(h.zid) ?? new Map<string, GepruftHaelfte>();
    const alt = je.get(h.signer);
    if (!alt || z.zeit < alt.zeit || (z.zeit === alt.zeit && z.id < alt.id)) je.set(h.signer, z);
    nachZid.set(h.zid, je);
  }
  const fertig: Zeugnis[] = [];
  for (const [zid, je] of nachZid) {
    const inhalt = [...je.values()][0]!.inhalt;
    if (!inhalt.ergebnis.every((e) => je.has(e.k))) continue;
    const hs = inhalt.ergebnis.map((e) => je.get(e.k)!);
    const zeiten = hs.map((h) => h.zeit);
    if (Math.max(...zeiten) - Math.min(...zeiten) > spanne) continue;
    fertig.push({ id: zid, inhalt, zeit: Math.max(...zeiten), haelften: hs.map((h) => h.id) });
  }
  fertig.sort((a, b) => a.zeit - b.zeit || vor(a.id, b.id));
  const gesehen = new Set<string>();
  const aus: Zeugnis[] = [];
  for (const z of fertig) {
    const leute = z.inhalt.ergebnis.map((e) => e.k).join(',');
    const k1 = `p|${z.inhalt.partie}|${leute}`, k2 = `k|${z.inhalt.kette}|${leute}`;
    if (gesehen.has(k1) || gesehen.has(k2)) continue;
    gesehen.add(k1); gesehen.add(k2);
    aus.push(z);
  }
  return aus;
}

/// Kanten für das Vertrauensnetz (kern/vertrauen.ts `Daten.partien`): je Paar von Beteiligten eine Partie. Auch „frei“ zählt als Kante,
/// weil es hier nur um „echte Partie mit einem anderen Schlüssel“ geht, nicht um Wertung.
export function alsPartien(zeugnisse: readonly Zeugnis[]): Partie[] {
  const aus: Partie[] = [];
  for (const z of zeugnisse) {
    const ks = z.inhalt.ergebnis.map((e) => e.k);
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const x = ks[i]!, y = ks[j]!; // aufsteigend, also x < y
      aus.push({ x, y, partie: z.inhalt.partie, zeit: z.zeit, schluessel: `${x}|${y}|${z.inhalt.partie}`, ids: [z.haelften[i]!, z.haelften[j]!] });
    }
  }
  return aus;
}

export const istGewertet = (klasse: string): boolean => klasse !== FREI;
