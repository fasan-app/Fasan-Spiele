// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Prüfsummen über eindeutig geordnetes JSON (gleiche Daten → gleiche Summe auf jedem Gerät). MPL-2.0
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

/// JSON mit sortierten Schlüsseln, ohne Leerraum. Nur für einfache Daten (Zahlen, Text, Listen, Objekte, null).
export function kanonisch(x: unknown): string {
  if (x === null || typeof x !== 'object') {
    if (typeof x === 'number' && !Number.isFinite(x)) throw new Error('Zahl nicht darstellbar');
    return JSON.stringify(x);
  }
  if (Array.isArray(x)) return '[' + x.map(kanonisch).join(',') + ']';
  const o = x as Record<string, unknown>;
  return '{' + Object.keys(o).filter((k) => o[k] !== undefined).sort()
    .map((k) => JSON.stringify(k) + ':' + kanonisch(o[k])).join(',') + '}';
}

export const summe = (x: unknown): string => bytesToHex(sha256(utf8ToBytes(kanonisch(x))));
export const summeBytes = (b: Uint8Array): Uint8Array => sha256(b);
