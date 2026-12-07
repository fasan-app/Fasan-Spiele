// SPDX-License-Identifier: MPL-2.0
// Meldung eines Widerspruchs aus einem Raum: nur mit prüfbarem Beweis, nur Erfundenes. MPL-2.0
import { describe, expect, it } from 'vitest';
import { schnorr } from '@noble/curves/secp256k1.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { startFestlegung, unterschreibe, type Signiert } from '../src/kern/reaktion';
import { bindung, neuerRaum, raumPaar } from '../src/netz/raum';
import { oeffentlich } from '../src/kern/vertrauen/ereignisse';
import { pruefeRaumMeldung, raumMeldung, widerspruchGilt, type RaumBeweis } from '../src/kern/vertrauen/raummeldung';

const neu = (): string => bytesToHex(schnorr.utils.randomSecretKey());
const raum = neuerRaum('buzzer', ['wss://test.invalid']);
const konto = neu(), melder = neu();
const rp = raumPaar(konto, raum);
const a = startFestlegung(rp.priv, 'zus-1', '11'.repeat(32), '21'.repeat(32));
const b = startFestlegung(rp.priv, 'zus-1', '12'.repeat(32), '22'.repeat(32));
const beweis = (): RaumBeweis => ({ tag: raum.tag, raumPub: rp.pub, bindung: bindung(konto, raum, rp.pub), a, b });

describe('Raum-Meldung (Widerspruch)', () => {
  it('gilt mit zwei verschiedenen signierten Datensätzen und Bindung', () => {
    const m = pruefeRaumMeldung(raumMeldung(melder, oeffentlich(konto), beweis(), 1000));
    expect(m).not.toBeNull();
    expect(m!.ziel).toBe(oeffentlich(konto));
    expect(m!.melder).toBe(oeffentlich(melder));
  });
  it('Reihenfolge der beiden Datensätze ändert die Beweis-Kennung nicht', () => {
    const x = pruefeRaumMeldung(raumMeldung(melder, oeffentlich(konto), beweis(), 1000))!;
    const y = pruefeRaumMeldung(raumMeldung(melder, oeffentlich(konto), { ...beweis(), a: b, b: a }, 1000))!;
    expect(x.beweis).toBe(y.beweis);
  });
  it('gleicher Inhalt ist kein Widerspruch', () => {
    expect(widerspruchGilt(a, { ...a }, rp.pub)).toBe(false);
    expect(pruefeRaumMeldung(raumMeldung(melder, oeffentlich(konto), { ...beweis(), b: a }, 1000))).toBeNull();
  });
  it('gefälschter Datensatz (Signatur passt nicht) zählt nicht', () => {
    const f = { ...b, fpBeitrag: 'x'.repeat(64) } as Signiert;
    expect(pruefeRaumMeldung(raumMeldung(melder, oeffentlich(konto), { ...beweis(), b: f }, 1000))).toBeNull();
  });
  it('fremdes Konto oder falsche Bindung zählt nicht', () => {
    expect(pruefeRaumMeldung(raumMeldung(melder, oeffentlich(neu()), beweis(), 1000))).toBeNull();
    expect(pruefeRaumMeldung(raumMeldung(melder, oeffentlich(konto), { ...beweis(), tag: 'f'.repeat(32) }, 1000))).toBeNull();
  });
  it('andere Runde oder andere Art ist kein Widerspruch', () => {
    const c = startFestlegung(rp.priv, 'zus-2', '13'.repeat(32), '23'.repeat(32));
    expect(widerspruchGilt(a, c, rp.pub)).toBe(false);
    expect(widerspruchGilt(a, unterschreibe(rp.priv, { art: 'frueh', zus: 'zus-1' }), rp.pub)).toBe(false);
  });
  it('Selbstmeldung zählt nicht', () => {
    expect(pruefeRaumMeldung(raumMeldung(konto, oeffentlich(konto), beweis(), 1000))).toBeNull();
  });
});
