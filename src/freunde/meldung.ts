// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Meldung: lokales Meldeobjekt mit Beweisformat (A30). Es wird NICHTS gesendet; das Objekt bleibt im verschlüsselten Tresor
// des Geräts, bis eine spätere Stufe (kern/vertrauen/ereignisse.ts `meldung`) es an Prüfende weitergibt. Die Schnittstelle dazu ist
// `Beweis.siegel`: ein vom Gemeldeten selbst signiertes Ereignis (id im e-Tag der Vertrauens-Meldung), dazu der Paarschlüssel,
// mit dem sich sein Inhalt öffnen lässt. Warum so: Der Klartext einer Nachricht (NIP-17-Rumpf) ist unsigniert und damit abstreitbar.
// Das Siegel ist signiert; sein Inhalt ist mit dem Paarschlüssel beider (Meldender und Gemeldeter) verschlüsselt und authentifiziert (MAC).
// Wer den Paarschlüssel mitliefert, belegt: Der Gemeldete hat genau diesen Geheimtext signiert, und der entschlüsselt zu diesem Text.
// Ein Meldender kann nichts erfinden, weil er die Signatur des Gemeldeten nicht fälschen kann.
// Preis: Der Paarschlüssel öffnet ALLE Nachrichten dieses Paares. Darum nur an Prüfende geben, nie veröffentlichen (Grenze, ehrlich). MPL-2.0
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { gueltig } from '../netz/nostr';
import { konversationsSchluessel, nip44Entschluesseln } from '../netz/verschluesselung';
import { chatText } from './text';
import { KIND_SIEGEL, type Beweis, type ChatNachricht, type Pub, type Rumpf } from './typen';

/// Paarschlüssel (hex) zwischen mir und `pub`; nur für Beweise.
export const paarSchluessel = (priv: string, pub: Pub): string => bytesToHex(konversationsSchluessel(priv, pub));

/// Beweis aus einer empfangenen Textnachricht (braucht das gespeicherte Siegel). null, wenn keines da ist.
export function beweisBauen(konv: string, n: ChatNachricht): Beweis | null {
  if (n.von !== 'er' || n.art !== 'text' || !n.siegel) return null;
  return { v: 1, siegel: n.siegel, konv, klar: n.text };
}

export type BeweisErgebnis = { ok: true; von: Pub; an: Pub; text: string; kennung: string } | { ok: false; grund: 'form' | 'signatur' | 'inhalt' | 'text' };

/// Prüft einen Beweis ohne Geheimschlüssel: Signatur des Siegels, Entschlüsselung mit dem Paarschlüssel, Text stimmt überein.
export function beweisPruefen(b: unknown): BeweisErgebnis {
  try {
    const x = b as Beweis;
    if (!x || x.v !== 1 || typeof x.konv !== 'string' || !/^[0-9a-f]{64}$/.test(x.konv) || typeof x.klar !== 'string') return { ok: false, grund: 'form' };
    if (!gueltig(x.siegel) || x.siegel.kind !== KIND_SIEGEL) return { ok: false, grund: 'signatur' };
    let r: Rumpf;
    try { r = JSON.parse(nip44Entschluesseln(x.siegel.content, hexToBytes(x.konv))) as Rumpf; } catch { return { ok: false, grund: 'inhalt' }; }
    if (r.typ !== 'nachricht' || typeof r.text !== 'string' || chatText(r.text) !== x.klar) return { ok: false, grund: 'text' };
    return { ok: true, von: x.siegel.pubkey, an: r.an, text: r.text, kennung: x.siegel.id };
  } catch {
    return { ok: false, grund: 'form' };
  }
}
