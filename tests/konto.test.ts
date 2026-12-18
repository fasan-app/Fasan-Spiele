// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Konto: Anlegen, Wiederherstellen, verschlüsselte Ablage, Konto-Ereignis je Gerät. Nur erfundene Daten. MPL-2.0
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  FluechtigerTresor, IdbTresor, KontoAusnahme, kontoAnlegen, kontoEreignis, kontoEreignisLesen, kontoLaden, kontoSpeichern,
  kontoVergessen, kontoWiederherstellen, kontoZusammenfuehren, mitFarbe, mitName, normalisiereWoerter, type KontoInhalt,
  KONTO_SIEGEL, kontoArchivSchluessel,
} from '../src/konto/konto';
import { samenAusWoertern } from '../src/konto/schluessel';
import { konversationsSchluessel, nip44Entschluesseln, nip44Verschluesseln, oeffnen, polsterLaenge } from '../src/netz/verschluesselung';
import { bytesToHex } from '@noble/hashes/utils.js';
import { erstelle, RelayPool, type Ereignis } from '../src/netz/nostr';
import { TestRelay, bis } from './hilfen/relay';

const VEKTOR = 'leader monkey parrot ring guide accident before fence cannon height naive bean';
const VEKTOR_PUB = '17162c921dc4d2518f9a101db33695df1afb56ab82f5ff3e5da6eec3ca5cd917';

describe('Konto', () => {
  it('NIP-06-Testvektor bleibt grün (gleich wie Split)', () => {
    const k = kontoWiederherstellen(VEKTOR, 'Testperson Amsel', 2);
    expect(k.priv).toBe('7f7ff03d123792d6ac594bfa67bf6d0c0ab55b6b1fdb6249303fe861f1ccba9a');
    expect(k.pub).toBe(VEKTOR_PUB);
    expect(k.name).toBe('Testperson Amsel');
    expect(k.farbe).toBe(2);
  });
  it('Wörter wie eingefügt: Nummern, Kommas, Zeilen, Großschreibung egal', () => {
    const w = '1. Leader, 2. monkey\n3) parrot 4: ring guide accident before fence cannon height naive BEAN.';
    expect(normalisiereWoerter(w)).toBe(VEKTOR);
    expect(kontoWiederherstellen(w).pub).toBe(VEKTOR_PUB);
  });
  it('falsche Wörter: Fehlercode statt Text', () => {
    try { kontoWiederherstellen('leader monkey parrot'); expect.unreachable(); } catch (e) {
      expect(e).toBeInstanceOf(KontoAusnahme);
      expect((e as KontoAusnahme).code).toBe('woerter-ungueltig');
    }
  });
  it('neues Konto: 12 Wörter, wiederherstellbar; Name gekürzt, Farbe begrenzt', () => {
    const k = kontoAnlegen('  Erfundene   Person ', 9);
    expect(k.woerter!.split(' ')).toHaveLength(12);
    expect(kontoWiederherstellen(k.woerter!).pub).toBe(k.pub);
    expect(k.name).toBe('Erfundene Person');
    expect(k.farbe).toBe(0);
    expect(mitName(k, 'x'.repeat(100)).name).toHaveLength(40);
    expect(mitFarbe(k, 5).farbe).toBe(5);
  });
});

describe('Ablage im Gerät', () => {
  it('IdbTresor: verschlüsselt (kein Wort und kein Schlüssel lesbar in IndexedDB), lesbar zurück, löschbar', async () => {
    const t = new IdbTresor('konto-test');
    const k = kontoWiederherstellen(VEKTOR, 'Testperson Amsel', 1);
    await kontoSpeichern(t, k);
    const zurueck = await kontoLaden(t);
    expect(zurueck).toMatchObject({ pub: VEKTOR_PUB, name: 'Testperson Amsel', farbe: 1, woerter: VEKTOR });
    expect(zurueck!.geraet).toMatch(/^[0-9a-f]{16}$/);
    // Rohdaten der Datenbank durchsuchen
    const roh = await new Promise<unknown[]>((res) => {
      const r = indexedDB.open('fasan-spiele-tresor', 1);
      r.onsuccess = () => { const g = r.result.transaction('t').objectStore('t').getAll(); g.onsuccess = () => res(g.result); };
    });
    const text = roh.map((x) => (x && typeof x === 'object' && 'daten' in x ? new TextDecoder('latin1').decode((x as { daten: ArrayBuffer }).daten) : String(x))).join('|');
    expect(text).not.toContain('leader');
    expect(text).not.toContain('7f7ff03d');
    expect(text).not.toContain('Amsel');
    const schl = roh.find((x) => x instanceof CryptoKey) as CryptoKey;
    expect(schl.extractable).toBe(false);
    // Gerätekennung bleibt beim erneuten Speichern
    await kontoSpeichern(t, mitName(k, 'Neu'));
    expect((await kontoLaden(t))!.geraet).toBe(zurueck!.geraet);
    await kontoVergessen(t);
    expect(await kontoLaden(t)).toBeUndefined();
  });
});

describe('Konto-Ereignis (versiegelt mit dem Archivschlüssel der Wörter, je Gerät)', () => {
  const inhalt = (stand: number, name: string, raeume: string[], entfernt: string[] = []): KontoInhalt =>
    ({ v: 1, stand, name, farbe: 0, raeume: raeume.map((s) => ({ schluessel: s, relays: ['ws://127.0.0.1:1'] })), entfernt });

  it('nur das eigene Konto kann lesen; fremdes oder verändertes Ereignis → null; Split-Kennung bleibt unberührt', () => {
    const k = kontoWiederherstellen(VEKTOR, 'A');
    const e = kontoEreignis(k, 'g1', inhalt(1, 'Testperson Amsel', ['aa']));
    expect(e.kind).toBe(30078);
    expect(e.tags).toEqual([['d', 'fasan-spiele:konto:v1:g1'], ['t', 'fasan-spiele:konto']]);
    expect(e.tags.flat()).not.toContain('fs:account:v1');
    expect(e.content).not.toContain('Amsel');
    expect(kontoEreignisLesen(k, e)!.inhalt.name).toBe('Testperson Amsel');
    const fremd = kontoAnlegen();
    expect(kontoEreignisLesen(fremd, e)).toBeNull();
    expect(kontoEreignisLesen(k, { ...e, content: e.content.slice(0, -4) + 'AAA=' })).toBeNull();
  });
  it('Stufe 1: Testvektoren wie Split (docs/SICHERHEIT.md)', () => {
    expect(bytesToHex(samenAusWoertern(VEKTOR))).toBe('173b9c5f0d165502d08a4d122b2c9bf1e33e27806eac119713600a263c1241101dc55fb7cffb8f48a59b19a5ba65b037904f907bb8d08eb5bff8a17e85c2ee93');
    expect(bytesToHex(kontoArchivSchluessel(VEKTOR))).toBe('cc1f2ed42250a961df80ff4fb200716038d8e8b6c38c28d6c068c176c600674e');
    expect(bytesToHex(kontoArchivSchluessel(' 1. LEADER, ' + VEKTOR.split(' ').slice(1).join(' ')))).toBe(bytesToHex(kontoArchivSchluessel(VEKTOR)));
  });
  it('Stufe 1: versiegelt, mit dem geheimen Schlüssel allein (künftiger Quantenrechner) nicht lesbar; Länge aufgefüllt', () => {
    const k = kontoWiederherstellen(VEKTOR, 'A');
    const e = kontoEreignis(k, 'g1', inhalt(1, 'Testperson Amsel', ['aa']));
    expect(e.content.startsWith(KONTO_SIEGEL)).toBe(true);
    expect(() => nip44Entschluesseln(e.content, konversationsSchluessel(k.priv, k.pub))).toThrow();
    expect(() => nip44Entschluesseln(e.content.slice(KONTO_SIEGEL.length), konversationsSchluessel(k.priv, k.pub))).toThrow();
    const r = kontoEreignisLesen(k, e)!;
    expect(r.versiegelt).toBe(true);
    // ohne Wörter (nur der geheime Schlüssel) nicht lesbar
    expect(kontoEreignisLesen({ ...k, woerter: undefined }, e)).toBeNull();
    // auf ein anderes Gerät umgehängt (d geändert, AAD passt nicht): nicht lesbar
    expect(kontoEreignisLesen(k, erstelle(k.priv, { kind: 30078, tags: [['d', 'fasan-spiele:konto:v1:g2'], ['t', 'fasan-spiele:konto']], content: e.content, created_at: e.created_at }))).toBeNull();
    // Länge verrät wenig: der Klartext ist auf die NIP-44-Stufe aufgefüllt
    const json = JSON.stringify(inhalt(1, 'Testperson Amsel', ['aa']));
    const klar = oeffnen(e.content.slice(KONTO_SIEGEL.length), kontoArchivSchluessel(VEKTOR), `fasan-spiele:konto:v1:g1|${k.pub}`);
    expect(klar.length).toBe(polsterLaenge(json.length));
    expect(klar.trimEnd()).toBe(json);
  });
  it('Stufe 1: alte Form (NIP-44) wird noch gelesen und als alt erkannt', () => {
    const k = kontoWiederherstellen(VEKTOR, 'A');
    const alt = erstelle(k.priv, { kind: 30078, tags: [['d', 'fasan-spiele:konto:v1:g1'], ['t', 'fasan-spiele:konto']],
      content: nip44Verschluesseln(JSON.stringify(inhalt(1, 'Testperson Amsel', ['aa'])), konversationsSchluessel(k.priv, k.pub)), created_at: 1 });
    const r = kontoEreignisLesen(k, alt)!;
    expect(r.inhalt.name).toBe('Testperson Amsel');
    expect(r.versiegelt).toBe(false);
  });
  it('Zusammenführen: Reihenfolge egal, kein Gerät überschreibt das andere, Entfernte bleiben weg, Name vom höchsten Stand', () => {
    const a = { geraet: 'a', inhalt: inhalt(3, 'Name A', ['r1', 'r2']) };
    const b = { geraet: 'b', inhalt: inhalt(5, 'Name B', ['r3'], ['r2']) };
    const c = { geraet: 'c', inhalt: inhalt(5, 'Name C', ['r1']) };
    const x = kontoZusammenfuehren([a, b, c]);
    expect(x.raeume.map((r) => r.schluessel)).toEqual(['r1', 'r3']);
    expect(x.name).toBe('Name B');
    expect(kontoZusammenfuehren([c, b, a])).toEqual(x);
  });
  it('drittes Gerät mit denselben Wörtern findet alle Räume über das lokale Relay', async () => {
    const relay = await new TestRelay().starten();
    const p = new RelayPool([relay.url], { pause: 20 });
    try {
      const k = kontoWiederherstellen(VEKTOR);
      const h1 = kontoEreignis(k, 'handy', inhalt(1, 'N', ['r1']));
      await p.senden(h1);
      await p.senden(kontoEreignis(k, 'rechner', inhalt(2, 'N', ['r2'])));
      // zweite Änderung des Handys in derselben Sekunde: created_at zählt weiter, das Relay ersetzt richtig
      const h2 = kontoEreignis(k, 'handy', inhalt(3, 'N', ['r1', 'r4']), h1.created_at);
      expect(h2.created_at).toBeGreaterThan(h1.created_at);
      await p.senden(h2);
      // der alte Stand kommt noch einmal (Relay liefert alten Stand / anderes Gerät reicht nach): wird nicht übernommen
      await p.senden(h1);
      const neu = kontoWiederherstellen(VEKTOR);
      const da: Ereignis[] = [];
      let fertig = false;
      p.abonnieren([{ kinds: [30078], authors: [neu.pub], '#t': ['fasan-spiele:konto'] }], { ereignis: (e) => da.push(e), eose: () => { fertig = true; } });
      await bis(() => fertig);
      const staende = da.map((e) => kontoEreignisLesen(neu, e)!).filter(Boolean);
      expect(kontoZusammenfuehren(staende).raeume.map((r) => r.schluessel)).toEqual(['r1', 'r2', 'r4']);
      // was das Relay sieht: nur Chiffretext
      expect(JSON.stringify(relay.gesehen)).not.toMatch(/"r1"|"r4"|127\.0\.0\.1:1/);
    } finally {
      p.schliessen();
      await relay.stoppen();
    }
  });
  it('FlüchtigerTresor für Tests', async () => {
    const t = new FluechtigerTresor();
    await kontoSpeichern(t, kontoAnlegen('Z'), 'feste-kennung');
    expect((await kontoLaden(t))!.geraet).toBe('feste-kennung');
  });
});
