// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – NIP-44 v2 mit den offiziellen Testvektoren (paulmillr/nip44, MIT; Prüfsumme steht in nips/44.md) und das
// Raum-Format (ChaCha20-Poly1305 wie Split aeadSeal) mit dem Testvektor aus RFC 8439 §2.8.2. MPL-2.0
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { schnorr } from '@noble/curves/secp256k1.js';
import {
  ausBase64, ausBase64url, base64, base64url, jsonAuffuellen, konversationsSchluessel, nachrichtenSchluessel, nip44Entschluesseln,
  nip44Verschluesseln, oeffnen, polsterLaenge, versiegeln, zufall,
} from '../src/netz/verschluesselung';

const roh = readFileSync('tests/vektoren/nip44.vectors.json');
const V = JSON.parse(roh.toString()).v2;
const pub = (sec: string) => bytesToHex(schnorr.getPublicKey(hexToBytes(sec)));

describe('NIP-44 v2: offizielle Testvektoren', () => {
  it('Datei ist unverändert (Prüfsumme aus nips/44.md)', () => {
    expect(bytesToHex(sha256(roh))).toBe('269ed0f69e4c192512cc779e78c555090cebc7c785b609e338a62afc3ce25040');
  });
  it('get_conversation_key', () => {
    for (const v of V.valid.get_conversation_key) expect(bytesToHex(konversationsSchluessel(v.sec1, v.pub2)), v.note).toBe(v.conversation_key);
  });
  it('get_message_keys', () => {
    const k = hexToBytes(V.valid.get_message_keys.conversation_key);
    for (const v of V.valid.get_message_keys.keys) {
      const m = nachrichtenSchluessel(k, hexToBytes(v.nonce));
      expect([bytesToHex(m.chachaKey), bytesToHex(m.chachaNonce), bytesToHex(m.hmacKey)]).toEqual([v.chacha_key, v.chacha_nonce, v.hmac_key]);
    }
  });
  it('calc_padded_len', () => {
    for (const [n, p] of V.valid.calc_padded_len) expect(polsterLaenge(n), String(n)).toBe(p);
  });
  it('encrypt_decrypt (beide Richtungen)', () => {
    for (const v of V.valid.encrypt_decrypt) {
      const k12 = konversationsSchluessel(v.sec1, pub(v.sec2));
      expect(bytesToHex(k12)).toBe(v.conversation_key);
      expect(nip44Verschluesseln(v.plaintext, k12, hexToBytes(v.nonce))).toBe(v.payload);
      const k21 = konversationsSchluessel(v.sec2, pub(v.sec1));
      expect(nip44Entschluesseln(v.payload, k21)).toBe(v.plaintext);
    }
  });
  it('encrypt_decrypt_long_msg (Prüfsummen)', () => {
    for (const v of V.valid.encrypt_decrypt_long_msg) {
      const klar = v.pattern.repeat(v.repeat);
      expect(bytesToHex(sha256(utf8ToBytes(klar)))).toBe(v.plaintext_sha256);
      const p = nip44Verschluesseln(klar, hexToBytes(v.conversation_key), hexToBytes(v.nonce));
      expect(bytesToHex(sha256(utf8ToBytes(p)))).toBe(v.payload_sha256);
      expect(nip44Entschluesseln(p, hexToBytes(v.conversation_key))).toBe(klar);
    }
  });
  it('invalid.encrypt_msg_lengths', () => {
    const k = zufall(32);
    for (const n of V.invalid.encrypt_msg_lengths as number[]) expect(() => nip44Verschluesseln('x'.repeat(n), k), String(n)).toThrow();
  });
  it('invalid.get_conversation_key', () => {
    for (const v of V.invalid.get_conversation_key) expect(() => konversationsSchluessel(v.sec1, v.pub2), v.note).toThrow();
  });
  it('invalid.decrypt', () => {
    for (const v of V.invalid.decrypt) expect(() => nip44Entschluesseln(v.payload, hexToBytes(v.conversation_key)), v.note).toThrow();
  });
});

describe('Raum-Format (wie Split aeadSeal)', () => {
  it('RFC 8439 §2.8.2: gleicher Geheimtext und Tag wie die Norm (damit gleich wie Split)', () => {
    const key = hexToBytes('808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9f');
    const nonce = hexToBytes('070000004041424344454647');
    const aad = hexToBytes('50515253c0c1c2c3c4c5c6c7');
    const klar = "Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.";
    const p = ausBase64(versiegeln(klar, key, aad, nonce));
    expect(p[0]).toBe(1);
    expect(bytesToHex(p.subarray(1, 13))).toBe('070000004041424344454647');
    expect(bytesToHex(p.subarray(13, 29))).toBe('d31a8d34648e60db7b86afbc53ef7ec2');
    expect(bytesToHex(p.subarray(p.length - 16))).toBe('1ae10b594f09e26a7e902ecbd0600691');
    expect(oeffnen(base64(p), key, aad)).toBe(klar);
  });
  it('falscher Schlüssel, falsche Zusatzdaten oder ein gekipptes Bit: wirft', () => {
    const k = zufall(32);
    const p = versiegeln('{"a":1}', k, 'raum:abc:pub1');
    expect(oeffnen(p, k, 'raum:abc:pub1')).toBe('{"a":1}');
    expect(() => oeffnen(p, zufall(32), 'raum:abc:pub1')).toThrow();
    expect(() => oeffnen(p, k, 'raum:abc:pub2')).toThrow();
    const b = ausBase64(p); b[20]! ^= 1;
    expect(() => oeffnen(base64(b), k, 'raum:abc:pub1')).toThrow();
  });
  it('Auffüllen: Länge springt nur in NIP-44-Stufen, JSON bleibt lesbar', () => {
    for (const n of [1, 31, 32, 33, 100, 300, 1000]) {
      const j = JSON.stringify({ x: 'a'.repeat(n) });
      const a = jsonAuffuellen(j);
      expect(utf8ToBytes(a).length).toBe(polsterLaenge(utf8ToBytes(j).length));
      expect(JSON.parse(a)).toEqual({ x: 'a'.repeat(n) });
    }
  });
});

describe('Base64', () => {
  it('hin und zurück, auch URL-Form; ungültige Zeichen werfen', () => {
    for (let n = 0; n < 40; n++) {
      const b = zufall(n);
      expect(ausBase64(base64(b))).toEqual(b);
      expect(ausBase64url(base64url(b))).toEqual(b);
      expect(base64(b)).toBe(Buffer.from(b).toString('base64'));
    }
    expect(() => ausBase64('ab=c')).toThrow();
    expect(() => ausBase64('abc')).toThrow();
    expect(() => ausBase64('ab$c')).toThrow();
  });
});
