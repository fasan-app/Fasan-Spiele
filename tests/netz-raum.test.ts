// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Raum: Einladungslink (Schlüssel nur nach „#“), abgeschnittene Links, Raum-Schlüssel je Konto, Bindung. MPL-2.0
import { describe, expect, it } from 'vitest';
import { kontoAnlegen } from '../src/konto/konto';
import { STANDARD_RELAYS, STANDARD_RELAYS_V1 } from '../src/netz/nostr';
import { sha256 } from '@noble/hashes/sha2.js';
import { concatBytes } from '@noble/hashes/utils.js';
import { bindung, bindungPasst, einladungLesen, einladungsCode, einladungsLink, neuerRaum, raumAusSchluessel, raumPaar, wurfBeitrag } from '../src/netz/raum';
import { netzText } from '../src/netz/texte';
import { bytesToHex } from '@noble/hashes/utils.js';

describe('Einladung', () => {
  it('Link: Schlüssel nur im Teil nach „#“, kurz, hin und zurück', () => {
    const r = neuerRaum('vier');
    const l = einladungsLink(r);
    const [vorne, hinten] = l.split('#');
    expect(vorne).toBe('https://fasan-app.github.io/Fasan-Spiele/');
    expect(hinten!.startsWith('/raum/')).toBe(true);
    expect(l.length).toBeLessThan(110);
    const x = einladungLesen(l);
    if (!('raum' in x)) throw new Error(x.problem);
    expect(bytesToHex(x.raum.schluessel)).toBe(bytesToHex(r.schluessel));
    expect(x.raum.tag).toBe(r.tag);
    expect(x.raum.relays).toEqual([...STANDARD_RELAYS]);
    expect(x.raum.spiel).toBe('vier');
    expect(l.length).toBeLessThan(110);
    // der Kennung sieht man den Schlüssel nicht an
    expect(l).not.toContain(r.tag);
  });
  it('eigene Relays reisen mit; Code allein und mit Text drumherum lesbar', () => {
    const r = neuerRaum('gluecksrad', ['ws://127.0.0.1:7777', 'wss://relay.example']);
    const c = einladungsCode(r);
    for (const e of [c, `Komm spielen: ${einladungsLink(r)} bis gleich`, einladungsLink(r).replace('#', '%23')]) {
      const x = einladungLesen(e);
      expect('raum' in x && x.raum.relays).toEqual(['ws://127.0.0.1:7777', 'wss://relay.example']);
    }
  });
  it('abgeschnitten, kaputt, leer: klare Gründe', () => {
    const c = einladungsCode(neuerRaum('vier'));
    expect(einladungLesen('')).toEqual({ problem: 'leer' });
    expect(einladungLesen(c.slice(0, -4))).toEqual({ problem: 'abgeschnitten' });
    expect(einladungLesen(c.slice(0, 20))).toEqual({ problem: 'abgeschnitten' });
    expect(einladungLesen('https://example.org/#/spiel/vier')).toEqual({ problem: 'ungueltig' });
    const b = c.split(''); b[10] = b[10] === 'A' ? 'B' : 'A';
    expect(einladungLesen(b.join(''))).toEqual({ problem: 'abgeschnitten' });
  });
  it('jeder Code hat einen Text', () => {
    for (const c of ['leer', 'abgeschnitten', 'ungueltig', 'woerter-ungueltig', 'nicht-abgeglichen', 'keine-partie', 'nicht-dabei', 'nicht-am-zug', 'regelwidrig', 'beendet', 'wurf-laeuft', 'app-zu-alt', 'laeuft-noch', 'zu-wenige', 'vorhanden', 'kein-konto', 'unbekannter-raum', 'falsches-spiel'] as const) {
      expect(netzText(c).length, c).toBeGreaterThan(5);
    }
  });
});

describe('Schlüssel im Raum', () => {
  it('gleich auf allen Geräten eines Kontos, je Raum anders, nie der Kontoschlüssel', () => {
    const k = kontoAnlegen();
    const r1 = neuerRaum('vier'), r2 = neuerRaum('vier');
    const a = raumPaar(k.priv, r1);
    expect(raumPaar(k.priv, raumAusSchluessel(r1.schluessel, 'x'))).toEqual(a);
    expect(raumPaar(k.priv, r2).pub).not.toBe(a.pub);
    expect(a.pub).not.toBe(k.pub);
    expect(raumPaar(kontoAnlegen().priv, r1).pub).not.toBe(a.pub);
  });
  it('Bindung: nur das Konto kann sie geben, gilt nur für diesen Raum und diesen Raum-Schlüssel', () => {
    const k = kontoAnlegen(), f = kontoAnlegen();
    const r = neuerRaum('vier'), r2 = neuerRaum('vier');
    const p = raumPaar(k.priv, r);
    const s = bindung(k.priv, r, p.pub);
    expect(bindungPasst(k.pub, r, p.pub, s)).toBe(true);
    expect(bindungPasst(f.pub, r, p.pub, s)).toBe(false);
    expect(bindungPasst(k.pub, r2, p.pub, s)).toBe(false);
    expect(bindungPasst(k.pub, r, raumPaar(f.priv, r).pub, s)).toBe(false);
    expect(bindungPasst(k.pub, r, p.pub, 'zz')).toBe(false);
  });
  it('Wurfbeitrag: fest je Zusammenhang, verschieden je Wurf und je Spieler', () => {
    const r = neuerRaum('x');
    const a = raumPaar(kontoAnlegen().priv, r), b = raumPaar(kontoAnlegen().priv, r);
    expect(wurfBeitrag(a.priv, 'z1')).toEqual(wurfBeitrag(a.priv, 'z1'));
    expect(wurfBeitrag(a.priv, 'z1')).not.toEqual(wurfBeitrag(a.priv, 'z2'));
    expect(wurfBeitrag(a.priv, 'z1')).not.toEqual(wurfBeitrag(b.priv, 'z1'));
  });
});

describe('Einladungen Version 1 (bis 0.5.7)', () => {
  const b64 = (u: Uint8Array): string => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  it('„Standard“ meint die alte Liste, nicht die neue; Version 2 trägt die neue', () => {
    const r = neuerRaum('vier');
    const spiel = new TextEncoder().encode('vier');
    const k = Uint8Array.from([1, 0, ...r.schluessel, spiel.length, ...spiel]);
    const alt = einladungLesen(b64(concatBytes(k, sha256(k).subarray(0, 3))));
    if (!('raum' in alt)) throw new Error(alt.problem);
    expect(alt.raum.relays).toEqual([...STANDARD_RELAYS_V1]);
    const neu = einladungLesen(einladungsCode(r));
    if (!('raum' in neu)) throw new Error(neu.problem);
    expect(neu.raum.relays).toEqual([...STANDARD_RELAYS]);
    expect([...STANDARD_RELAYS]).not.toEqual([...STANDARD_RELAYS_V1]);
  });
});
