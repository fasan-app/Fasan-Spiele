// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vertrauen (A30): Ereignisse bauen und prüfen. Jede Prüfung nutzt die Nostr-Signaturprüfung (gueltig). MPL-2.0
import { erstelle, gueltig, tagWert, type Ereignis } from '../../netz/nostr';
import { ART, TAG, type Schluessel, type Zeugnis } from './typen';
import { schnorr } from '@noble/curves/secp256k1.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

export const oeffentlich = (priv: string): Schluessel => bytesToHex(schnorr.getPublicKey(hexToBytes(priv)));

/// Meine Hälfte eines Partie-Zeugnisses. Die andere Seite signiert dieselbe Partie-Kennung mit mir im p-Tag.
export const zeugnisHaelfte = (priv: string, gegner: Schluessel, partie: string, zeit: number): Ereignis =>
  erstelle(priv, { kind: ART.zeugnis, tags: [['d', partie], ['p', gegner]], content: '', created_at: zeit });

export const buergschaft = (priv: string, eingeladener: Schluessel, zeit: number): Ereignis =>
  erstelle(priv, { kind: ART.buergschaft, tags: [['p', eingeladener]], content: '', created_at: zeit });

/// Meldung nur mit Beweis: ein vom Gemeldeten selbst signiertes Ereignis (z. B. sein Chat- oder Zugereignis), eingebettet.
export const meldung = (priv: string, beweis: Ereignis, artText: string, zeit: number): Ereignis =>
  erstelle(priv, { kind: ART.meldung, tags: [['p', beweis.pubkey], ['e', beweis.id]], content: JSON.stringify({ art: artText, beweis }), created_at: zeit });

/// Einspruch des Gemeldeten: schaltet Entlastungen frei.
export const einspruch = (priv: string, zeit: number): Ereignis => erstelle(priv, { kind: ART.einspruch, tags: [], content: '', created_at: zeit });

export const entlastung = (priv: string, fuer: Schluessel, zeit: number): Ereignis =>
  erstelle(priv, { kind: ART.entlastung, tags: [['p', fuer]], content: '', created_at: zeit });

const HEX64 = /^[0-9a-f]{64}$/;

export interface GepruftesZeugnis { x: Schluessel; y: Schluessel; partie: string; zeit: number; schluessel: string; ids: [string, string] }

/// Beide Signaturen, gleiche Partie, verschiedene Personen, gegenseitig genannt, Zeiten nah beieinander (höchstens ein Tag).
export function pruefeZeugnis(z: Zeugnis): GepruftesZeugnis | null {
  try {
    const { a, b } = z;
    if (!gueltig(a) || !gueltig(b)) return null;
    if (a.kind !== ART.zeugnis || b.kind !== ART.zeugnis || a.pubkey === b.pubkey) return null;
    const d = tagWert(a, 'd'), d2 = tagWert(b, 'd');
    if (!d || d !== d2 || d.length > 64) return null;
    if (tagWert(a, 'p') !== b.pubkey || tagWert(b, 'p') !== a.pubkey) return null;
    if (Math.abs(a.created_at - b.created_at) > TAG) return null;
    const [x, y] = a.pubkey < b.pubkey ? [a.pubkey, b.pubkey] : [b.pubkey, a.pubkey];
    return { x, y, partie: d, zeit: Math.max(a.created_at, b.created_at), schluessel: `${x}|${y}|${d}`, ids: [a.id, b.id] };
  } catch {
    return null;
  }
}

export interface GepruftBuergschaft { buerge: Schluessel; ziel: Schluessel; zeit: number; id: string }

export function pruefeBuergschaft(e: Ereignis): GepruftBuergschaft | null {
  try {
    if (!gueltig(e) || e.kind !== ART.buergschaft) return null;
    const ziel = tagWert(e, 'p');
    if (!ziel || !HEX64.test(ziel) || ziel === e.pubkey) return null;
    return { buerge: e.pubkey, ziel, zeit: e.created_at, id: e.id };
  } catch {
    return null;
  }
}

export interface GepruftMeldung { id: string; melder: Schluessel; ziel: Schluessel; beweis: string; zeit: number; art: string }

/// Gültig nur mit Beweis: eingebettetes, gültig signiertes Ereignis des Gemeldeten, dessen id im e-Tag steht. Selbstmeldung zählt nicht.
export function pruefeMeldung(e: Ereignis): GepruftMeldung | null {
  try {
    if (!gueltig(e) || e.kind !== ART.meldung) return null;
    const ziel = tagWert(e, 'p'), eid = tagWert(e, 'e');
    if (!ziel || !eid || ziel === e.pubkey) return null;
    const inhalt = JSON.parse(e.content) as { art?: unknown; beweis?: unknown };
    if (typeof inhalt.art !== 'string' || inhalt.art.length > 64) return null;
    const bw = inhalt.beweis;
    if (!gueltig(bw) || bw.pubkey !== ziel || bw.id !== eid) return null;
    return { id: e.id, melder: e.pubkey, ziel, beweis: eid, zeit: e.created_at, art: inhalt.art };
  } catch {
    return null;
  }
}

export interface GepruftZiel { id: string; autor: Schluessel; ziel: Schluessel | null; zeit: number }

/// Einspruch (ziel = null, gilt für den Autor selbst) und Entlastung (ziel = Entlasteter).
export function pruefeEinspruchOderEntlastung(e: Ereignis, art: number): GepruftZiel | null {
  try {
    if (!gueltig(e) || e.kind !== art) return null;
    if (art === ART.einspruch) return { id: e.id, autor: e.pubkey, ziel: null, zeit: e.created_at };
    const ziel = tagWert(e, 'p');
    if (!ziel || !HEX64.test(ziel) || ziel === e.pubkey) return null;
    return { id: e.id, autor: e.pubkey, ziel, zeit: e.created_at };
  } catch {
    return null;
  }
}

/// Wirksame Zeit: nie früher, als dieses Gerät das Ereignis gesehen hat.
export const wirksam = (zeit: number, ids: readonly string[], eingang?: ReadonlyMap<string, number>): number => {
  if (!eingang) return zeit;
  let t = zeit;
  for (const id of ids) { const e = eingang.get(id); if (e !== undefined && Number.isFinite(e) && e > t) t = e; }
  return t;
};
