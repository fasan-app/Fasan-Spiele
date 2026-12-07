// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – aus einem Widerspruch im Raum (Buzzer-Rückruf `widerspruch`) die Meldung bauen. Die Kontobindung des Gemeldeten
// stammt aus seiner Begrüßung im Raum (partie.ts „hallo“). Fehlt sie oder stimmt sie nicht, gibt es keine Meldung (null).
// Es wird nichts gesendet; das Veröffentlichen entscheidet die App (Sicherer-Raum-Einstellungen, A30). MPL-2.0
import { pruefeRaumMeldung, raumMeldung } from '../kern/vertrauen/raummeldung';
import type { Signiert } from '../kern/reaktion';
import type { Ereignis } from './nostr';

export interface Mitglied { konto: string; bindung: string }

export function meldungAusWiderspruch(
  meldePriv: string, tag: string, w: { raumPub: string; a: Signiert; b: Signiert }, mitglied: Mitglied | undefined, zeit: number,
): Ereignis | null {
  if (!mitglied) return null;
  const e = raumMeldung(meldePriv, mitglied.konto, { tag, raumPub: w.raumPub, bindung: mitglied.bindung, a: w.a, b: w.b }, zeit);
  return pruefeRaumMeldung(e) ? e : null;
}
