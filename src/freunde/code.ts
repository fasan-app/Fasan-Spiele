// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Freundescode: öffentlicher Konto-Schlüssel, optional die Relays, auf denen man zu erreichen ist, und drei Bytes
// Prüfsumme gegen abgeschnittene Links (wie netz/raum.ts). Der Code ist nicht geheim (nur der öffentliche Schlüssel), wer ihn hat, kann
// eine Anfrage senden; ohne Zustimmung wird daraus nie eine Freundschaft. Link: <Basis>#/freund/<Code>. MPL-2.0
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { ausBase64url, base64url } from '../netz/verschluesselung';
import { STANDARD_RELAYS } from '../netz/nostr';
import { relaysPruefen } from '../netz/relays';
import { GRENZEN, type Pub } from './typen';

const gleich = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export function freundescode(pub: Pub, relays: readonly string[] = STANDARD_RELAYS): string {
  const b: number[] = [1];
  const standard = gleich(relays, STANDARD_RELAYS);
  b.push(standard ? 0 : 1, ...hexToBytes(pub));
  if (!standard) {
    const r = relays.slice(0, GRENZEN.relaysMax);
    b.push(r.length);
    for (const u of r) { const x = utf8ToBytes(u).subarray(0, 100); b.push(x.length, ...x); }
  }
  const k = Uint8Array.from(b);
  return base64url(concatBytes(k, sha256(k).subarray(0, 3)));
}

export const freundesLink = (pub: Pub, relays: readonly string[] | undefined, basis: string): string => `${basis}#/freund/${freundescode(pub, relays)}`;

export type CodeProblem = 'leer' | 'abgeschnitten' | 'ungueltig';

/// Liest Code oder Link. Relays werden geprüft (nur wss://, ws:// nur für den eigenen Rechner); ungültige fliegen raus.
export function freundescodeLesen(eingabe: string): { pub: Pub; relays: string[] } | { problem: CodeProblem } {
  const s = eingabe.replace(/%23/g, '#').trim();
  if (!s) return { problem: 'leer' };
  const m = /#\/freund\/([A-Za-z0-9_-]+)/.exec(s) ?? /^([A-Za-z0-9_-]+)$/.exec(s);
  if (!m) return { problem: 'ungueltig' };
  let d: Uint8Array;
  try { d = ausBase64url(m[1]!); } catch { return { problem: 'ungueltig' }; }
  if (d.length < 1 || d[0] !== 1) return { problem: 'ungueltig' };
  if (d.length < 1 + 1 + 32 + 3) return { problem: 'abgeschnitten' };
  const k = d.subarray(0, d.length - 3);
  if (bytesToHex(sha256(k).subarray(0, 3)) !== bytesToHex(d.subarray(d.length - 3))) return { problem: 'abgeschnitten' };
  try {
    const pub = bytesToHex(k.subarray(2, 34));
    secp256k1.Point.fromHex('02' + pub); // wirft, wenn der Schlüssel nicht auf der Kurve liegt
    let relays: string[] = [...STANDARD_RELAYS];
    if (k[1] === 1) {
      let i = 34;
      const n = k[i++]!;
      if (n > GRENZEN.relaysMax) return { problem: 'ungueltig' };
      const roh: string[] = [];
      for (let j = 0; j < n; j++) {
        const l = k[i++]!;
        if (i + l > k.length) return { problem: 'abgeschnitten' };
        roh.push(new TextDecoder('utf-8', { fatal: true }).decode(k.subarray(i, i + l)));
        i += l;
      }
      const p = relaysPruefen(roh);
      relays = p.ok ? p.relays : [...STANDARD_RELAYS];
    } else if (k[1] !== 0) return { problem: 'ungueltig' };
    return { pub, relays };
  } catch {
    return { problem: 'ungueltig' };
  }
}

/// Kurzkennung zum Vergleichen am Telefon („a3f9 12c7 bb01“): die ersten 12 Hex-Zeichen des Schlüssels.
export const kennung = (pub: Pub): string => (pub.slice(0, 12).match(/.{4}/g) ?? []).join(' ');
