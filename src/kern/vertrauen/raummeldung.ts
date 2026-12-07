// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vertrauen (A30/A29): Meldung eines Widerspruchs aus einem Raum. Beweis, den jeder nachprüfen kann: zwei vom
// Raum-Schlüssel des Gemeldeten signierte Datensätze gleicher Art und Runde mit verschiedenem Inhalt, dazu die Kontobindung
// (das Konto hat „dieser Raum-Schlüssel gehört mir“ für genau diesen Raum signiert). Nur dieser Grund ist ohne Vertrauen in den
// Melder prüfbar; Statistik und Laufzeit-Verdacht bleiben lokale Hinweise (Entscheidung Nutzer 07.12.). Reines Modul. MPL-2.0
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { signaturOk, type Signiert } from '../reaktion';
import { bindungPasst } from '../../netz/raum';
import { erstelle, gueltig, tagWert, type Ereignis } from '../../netz/nostr';
import { ART, type Schluessel } from './typen';
import type { GepruftMeldung } from './ereignisse';

/// Nur diese Arten haben genau einen Datensatz je Absender und Runde (beim Signal zählt zusätzlich der Versuch).
const EINMALIG = new Set(['start', 'startauf', 'signal', 'druck', 'zeit']);

export interface RaumBeweis {
  tag: string; // Raum-Kennung
  raumPub: string; // Raum-Schlüssel des Gemeldeten
  bindung: string; // Signatur des Kontos über (tag, raumPub)
  a: Signiert;
  b: Signiert;
}

const inhalt = (r: Signiert): string => { const { sig: _s, ...rest } = r; return JSON.stringify(Object.entries(rest).sort(([x], [y]) => (x < y ? -1 : 1))); };
const platz = (r: Signiert): string => `${r.art}:${r.zus}:${(r as { versuch?: number }).versuch ?? 0}`;

/// Prüft den Widerspruch: gleicher Absender, gleicher Platz, beide Signaturen gültig, Inhalt verschieden.
export function widerspruchGilt(a: Signiert, b: Signiert, raumPub: string): boolean {
  return a.von === raumPub && b.von === raumPub && EINMALIG.has(a.art) && platz(a) === platz(b) && inhalt(a) !== inhalt(b) && signaturOk(a) && signaturOk(b);
}

/// Beweis-Kennung: unabhängig von der Reihenfolge der beiden Datensätze (gleiche Meldung = gleiche Kennung).
export const beweisId = (a: Signiert, b: Signiert): string => bytesToHex(sha256(utf8ToBytes([a.sig, b.sig].sort().join(':'))));

/// Meldung des Kontos `priv` über das Konto `ziel`. Der Aufrufer kennt `ziel` und `bindung` aus der Begrüßung des Raums.
export function raumMeldung(priv: string, ziel: Schluessel, beweis: RaumBeweis, zeit: number): Ereignis {
  return erstelle(priv, {
    kind: ART.meldung, tags: [['p', ziel], ['e', beweisId(beweis.a, beweis.b)]],
    content: JSON.stringify({ art: 'widerspruch', raum: beweis }), created_at: zeit,
  });
}

/// Gültig nur, wenn der Widerspruch und die Bindung des Gemeldeten stimmen. Selbstmeldung zählt nicht.
export function pruefeRaumMeldung(e: Ereignis): GepruftMeldung | null {
  try {
    if (!gueltig(e) || e.kind !== ART.meldung) return null;
    const ziel = tagWert(e, 'p'), eid = tagWert(e, 'e');
    if (!ziel || !eid || ziel === e.pubkey) return null;
    const x = JSON.parse(e.content) as { art?: unknown; raum?: Partial<RaumBeweis> };
    const r = x.raum;
    if (x.art !== 'widerspruch' || !r || typeof r.tag !== 'string' || typeof r.raumPub !== 'string' || typeof r.bindung !== 'string' || !r.a || !r.b) return null;
    if (!widerspruchGilt(r.a, r.b, r.raumPub) || beweisId(r.a, r.b) !== eid) return null;
    if (!bindungPasst(ziel, { tag: r.tag }, r.raumPub, r.bindung)) return null;
    return { id: e.id, melder: e.pubkey, ziel, beweis: eid, zeit: e.created_at, art: 'widerspruch' };
  } catch {
    return null;
  }
}
