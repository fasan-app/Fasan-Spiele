// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Verschlüsselung, gleich wie Fasan Split (collab/crypto.dart):
// 1. NIP-44 v2 (github.com/nostr-protocol/nips/blob/master/44.md) für Nachrichten an einen Schlüssel (an sich selbst, an einen
//    Freund): secp256k1-ECDH (x-Koordinate, ungehasht), HKDF-SHA256 mit Salz „nip44-v2“, Polsterung, ChaCha20, HMAC-SHA256,
//    Base64. Geprüft mit den offiziellen Testvektoren (tests/vektoren/nip44.vectors.json, Prüfsumme aus der Spezifikation).
//    Grenze wie Split: höchstens 65535 Bytes Klartext. Die neuere Erweiterung der Spezifikation (6-Byte-Längenpräfix ab 65536)
//    ist bewusst nicht drin: Split kann sie nicht, die Testvektor-Datei verlangt für 65536 noch einen Fehler, und Spielzüge sind klein.
// 2. Raum-Inhalt mit gemeinsamem Schlüssel: ChaCha20-Poly1305 (RFC 8439), Format wie Split aeadSeal:
//    base64(0x01 ‖ Nonce 12 ‖ Geheimtext ‖ Tag 16), Zusatzdaten (AAD) gebunden an Raum und Absender. Zusätzlich wird der Klartext
//    (JSON) mit Leerzeichen auf die NIP-44-Stufen aufgefüllt, damit die Länge weniger verrät; JSON.parse ignoriert die Leerzeichen.
// Beides nutzt nur @noble (MIT), auditiert. Eigene Prüfung dieses Codes durch Dritte steht aus (wie Split). MPL-2.0
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { chacha20, chacha20poly1305 } from '@noble/ciphers/chacha.js';
import { expand, extract } from '@noble/hashes/hkdf.js';
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { concatBytes, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

export function zufall(n: number): Uint8Array {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

// ---- Base64 (RFC 4648, mit Auffüllung, streng) ----

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const WERT = new Map([...ABC].map((c, i) => [c, i]));

export function base64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i]! << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += ABC[(n >> 18) & 63]! + ABC[(n >> 12) & 63]! + (i + 1 < b.length ? ABC[(n >> 6) & 63]! : '=') + (i + 2 < b.length ? ABC[n & 63]! : '=');
  }
  return s;
}

export function ausBase64(s: string): Uint8Array {
  if (s.length % 4 !== 0) throw new Error('base64');
  const pad = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0;
  const out = new Uint8Array((s.length / 4) * 3 - pad);
  let o = 0;
  for (let i = 0; i < s.length; i += 4) {
    let n = 0;
    for (let j = 0; j < 4; j++) {
      const c = s[i + j]!;
      const letzte = i + 4 === s.length;
      if (c === '=' && letzte && j >= 4 - pad) { n <<= 6; continue; }
      const v = WERT.get(c);
      if (v === undefined) throw new Error('base64');
      n = (n << 6) | v;
    }
    out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

/// URL-sichere Form ohne Auffüllung (für Einladungslinks).
export const base64url = (b: Uint8Array): string => base64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function ausBase64url(s: string): Uint8Array {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  return ausBase64(t + '='.repeat((4 - (t.length % 4)) % 4));
}

// ---- NIP-44 v2 ----

export const NIP44_MAX = 65535;

/// Gemeinsamer Schlüssel zweier Konten: HKDF-extract(IKM = x(a·B), Salz „nip44-v2“). konv(a, B) == konv(b, A).
export function konversationsSchluessel(priv: string, pubX: string): Uint8Array {
  const sk = hexToBytes(priv);
  if (!secp256k1.utils.isValidSecretKey(sk)) throw new Error('privater Schlüssel ungültig');
  if (!/^[0-9a-f]{64}$/.test(pubX)) throw new Error('öffentlicher Schlüssel ungültig');
  // x-only (BIP-340) → Punkt mit geradem y (lift_x); wirft, wenn x nicht auf der Kurve liegt
  const geteilt = secp256k1.getSharedSecret(sk, hexToBytes('02' + pubX), true).subarray(1, 33);
  return extract(sha256, geteilt, utf8ToBytes('nip44-v2'));
}

export function nachrichtenSchluessel(konv: Uint8Array, nonce: Uint8Array): { chachaKey: Uint8Array; chachaNonce: Uint8Array; hmacKey: Uint8Array } {
  if (konv.length !== 32) throw new Error('Konversationsschlüssel muss 32 Bytes haben');
  if (nonce.length !== 32) throw new Error('Nonce muss 32 Bytes haben');
  const k = expand(sha256, konv, nonce, 76);
  return { chachaKey: k.subarray(0, 32), chachaNonce: k.subarray(32, 44), hmacKey: k.subarray(44, 76) };
}

export function polsterLaenge(n: number): number {
  if (n <= 32) return 32;
  const naechste = 2 ** (Math.floor(Math.log2(n - 1)) + 1);
  const stueck = naechste <= 256 ? 32 : naechste / 8;
  return stueck * (Math.floor((n - 1) / stueck) + 1);
}

function polstern(klar: Uint8Array): Uint8Array {
  const n = klar.length;
  if (n < 1 || n > NIP44_MAX) throw new Error('Klartext muss 1 bis 65535 Bytes haben');
  const out = new Uint8Array(2 + polsterLaenge(n));
  out[0] = n >> 8;
  out[1] = n & 255;
  out.set(klar, 2);
  return out;
}

function entpolstern(p: Uint8Array): Uint8Array {
  const n = (p[0]! << 8) | p[1]!;
  if (n === 0 || p.length !== 2 + polsterLaenge(n)) throw new Error('Polsterung ungültig');
  return p.subarray(2, 2 + n);
}

function gleich(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i]! ^ b[i]!;
  return d === 0;
}

/// nonce nur für Tests (sonst 32 frische Zufallsbytes).
export function nip44Verschluesseln(klartext: string, konv: Uint8Array, nonce: Uint8Array = zufall(32)): string {
  const { chachaKey, chachaNonce, hmacKey } = nachrichtenSchluessel(konv, nonce);
  const geheim = chacha20(chachaKey, chachaNonce, polstern(utf8ToBytes(klartext)));
  const mac = hmac(sha256, hmacKey, concatBytes(nonce, geheim));
  return base64(concatBytes(new Uint8Array([2]), nonce, geheim, mac));
}

/// Wirft bei jedem Fehler (Version, Länge, MAC, Polsterung). Vorher muss die Signatur des Ereignisses geprüft sein (NIP-44).
export function nip44Entschluesseln(nutzlast: string, konv: Uint8Array): string {
  if (nutzlast.length === 0 || nutzlast[0] === '#') throw new Error('Version nicht unterstützt');
  if (nutzlast.length < 132 || nutzlast.length > 87472) throw new Error('Länge ungültig');
  const d = ausBase64(nutzlast);
  if (d.length < 99 || d.length > 65603) throw new Error('Länge ungültig');
  if (d[0] !== 2) throw new Error('Version nicht unterstützt');
  const nonce = d.subarray(1, 33), geheim = d.subarray(33, d.length - 32), mac = d.subarray(d.length - 32);
  const { chachaKey, chachaNonce, hmacKey } = nachrichtenSchluessel(konv, nonce);
  if (!gleich(hmac(sha256, hmacKey, concatBytes(nonce, geheim)), mac)) throw new Error('MAC ungültig');
  return new TextDecoder('utf-8', { fatal: true }).decode(entpolstern(chacha20(chachaKey, chachaNonce, geheim)));
}

// ---- gemeinsamer Schlüssel (Raum), Format wie Split aeadSeal ----

/// Auffüllen eines JSON-Textes mit Leerzeichen auf die NIP-44-Stufe seiner Länge.
export function jsonAuffuellen(json: string): string {
  const n = utf8ToBytes(json).length;
  return json + ' '.repeat(polsterLaenge(n) - n);
}

export function versiegeln(klartext: string, schluessel: Uint8Array, aad: string | Uint8Array, nonce: Uint8Array = zufall(12)): string {
  if (schluessel.length !== 32 || nonce.length !== 12) throw new Error('Schlüssel 32, Nonce 12 Bytes');
  const zu = chacha20poly1305(schluessel, nonce, typeof aad === 'string' ? utf8ToBytes(aad) : aad).encrypt(utf8ToBytes(klartext));
  return base64(concatBytes(new Uint8Array([1]), nonce, zu));
}

/// Wirft, wenn Schlüssel, AAD oder Inhalt nicht passen.
export function oeffnen(nutzlast: string, schluessel: Uint8Array, aad: string | Uint8Array): string {
  if (nutzlast.length > 200000) throw new Error('zu groß');
  const d = ausBase64(nutzlast);
  if (d.length < 1 + 12 + 16 || d[0] !== 1) throw new Error('Format ungültig');
  const klar = chacha20poly1305(schluessel, d.subarray(1, 13), typeof aad === 'string' ? utf8ToBytes(aad) : aad).decrypt(d.subarray(13));
  return new TextDecoder('utf-8', { fatal: true }).decode(klar);
}
