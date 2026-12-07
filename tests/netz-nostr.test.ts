// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Tests für den Nostr-Client (NIP-01) gegen ein lokales Relay auf 127.0.0.1. Nur erfundene Daten. MPL-2.0
import { afterEach, describe, expect, it } from 'vitest';
import { erstelle, gueltig, passt, Relay, RelayPool, type Ereignis } from '../src/netz/nostr';
import { TestRelay, bis, warte } from './hilfen/relay';

const A = '0000000000000000000000000000000000000000000000000000000000000003';
const B = '0000000000000000000000000000000000000000000000000000000000000004';

const offen: { stoppen?: () => Promise<void>; schliessen?: () => void }[] = [];
afterEach(async () => {
  for (const x of offen.splice(0)) { x.schliessen?.(); await x.stoppen?.(); }
});
const relay = async () => { const r = await new TestRelay().starten(); offen.push(r); return r; };
const pool = (urls: string[]) => { const p = new RelayPool(urls, { pause: 20, hoechstePause: 100, okFrist: 1000, verbindeFrist: 500 }); offen.push(p); return p; };

describe('Ereignisse (NIP-01)', () => {
  it('id ist sha256 der Serialisierung, Signatur BIP-340; jede Änderung macht ungültig', () => {
    const e = erstelle(A, { kind: 1, tags: [['t', 'x']], content: 'Zeile\n"Zitat"\\\t', created_at: 1700000000 });
    expect(e.pubkey).toBe('f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9'); // BIP-340: d=3
    expect(gueltig(e)).toBe(true);
    for (const kaputt of [{ ...e, content: 'x' }, { ...e, created_at: 1 }, { ...e, tags: [] }, { ...e, sig: e.sig.replace(/^./, e.sig[0] === 'a' ? 'b' : 'a') }, { ...e, pubkey: erstelle(B, { kind: 1, tags: [], content: '' }).pubkey }]) {
      expect(gueltig(kaputt)).toBe(false);
    }
    expect(gueltig({ ...e, kind: 70000 })).toBe(false);
    expect(gueltig(null)).toBe(false);
  });
  it('bekanntes Ereignis aus der Praxis prüft (fester Testwert, erfunden mit Schlüssel 3)', () => {
    // feste Zeit und fester Inhalt → feste id; Signatur ist zufällig (aux), muss aber immer gültig sein
    const e1 = erstelle(A, { kind: 78, tags: [], content: 'a', created_at: 1 });
    const e2 = erstelle(A, { kind: 78, tags: [], content: 'a', created_at: 1 });
    expect(e1.id).toBe(e2.id);
    expect(gueltig(e2)).toBe(true);
  });
  it('Filter: Bedingungen mit und, Tags', () => {
    const e = erstelle(A, { kind: 78, tags: [['t', 'raum'], ['p', 'x']], content: '', created_at: 100 });
    expect(passt({ kinds: [78], '#t': ['raum'] }, e)).toBe(true);
    expect(passt({ kinds: [78], '#t': ['anders'] }, e)).toBe(false);
    expect(passt({ authors: [e.pubkey], since: 100, until: 100 }, e)).toBe(true);
    expect(passt({ since: 101 }, e)).toBe(false);
    expect(passt({ kinds: [] }, e)).toBe(false);
  });
});

describe('Relay-Verbindung', () => {
  it('senden (OK), abonnieren (gespeicherte, EOSE, dann live), schließen (CLOSE)', async () => {
    const r = await relay();
    const p = pool([r.url]);
    const alt = erstelle(A, { kind: 78, tags: [['t', 'r1']], content: 'alt' });
    expect((await p.senden(alt)).ok).toBe(true);
    const da: Ereignis[] = [];
    let eose = false;
    const abo = p.abonnieren([{ kinds: [78], '#t': ['r1'] }], { ereignis: (e) => da.push(e), eose: () => { eose = true; } });
    await bis(() => eose);
    expect(da.map((e) => e.content)).toEqual(['alt']);
    await p.senden(erstelle(B, { kind: 78, tags: [['t', 'r1']], content: 'neu' }));
    await p.senden(erstelle(B, { kind: 78, tags: [['t', 'anders']], content: 'fremd' }));
    await bis(() => da.length === 2);
    abo.schliessen();
    await warte(30);
    await p.senden(erstelle(B, { kind: 78, tags: [['t', 'r1']], content: 'nach CLOSE' }));
    await warte(50);
    expect(da.map((e) => e.content)).toEqual(['alt', 'neu']);
  });
  it('Relay lehnt ungültige Ereignisse ab (OK false)', async () => {
    const r = await relay();
    const p = pool([r.url]);
    const e = erstelle(A, { kind: 78, tags: [], content: 'x' });
    const res = await p.senden({ ...e, content: 'y' });
    expect(res.ok).toBe(false);
    expect(res.je[0]!.nachricht).toMatch(/^invalid/);
  });
  it('mehrere Relays: jedes Ereignis einmal je Relay gemeldet, eines tot → trotzdem EOSE und ok', async () => {
    const r1 = await relay(), r2 = await relay();
    const tot = await new TestRelay().starten();
    const totUrl = tot.url;
    await tot.stoppen();
    const p = pool([r1.url, r2.url, totUrl]);
    const e = erstelle(A, { kind: 78, tags: [['t', 'm']], content: 'x' });
    const res = await p.senden(e);
    expect(res.ok).toBe(true);
    expect(res.je.filter((x) => x.ok)).toHaveLength(2);
    const ids = new Set<string>();
    let eose = false;
    p.abonnieren([{ '#t': ['m'] }], { ereignis: (x) => ids.add(x.id), eose: () => { eose = true; } });
    await bis(() => eose, 3000, 'EOSE trotz totem Relay');
    expect([...ids]).toEqual([e.id]);
  });
  it('Wiederverbinden nach Funkloch und nach Neustart des Relays; Abo wird neu gesendet', async () => {
    const r = await relay();
    const port = r.port;
    const rel = new Relay(r.url, { pause: 20, hoechstePause: 100, okFrist: 1500, verbindeFrist: 500 });
    offen.push(rel);
    const da: string[] = [];
    rel.abonnieren([{ '#t': ['w'] }], { ereignis: (e) => { if (!da.includes(e.content)) da.push(e.content); } });
    await bis(() => rel.zustand === 'offen');
    r.kappen();
    await bis(() => rel.verbindungen >= 2, 3000, 'neu verbunden nach kappen');
    const y = new Relay(r.url); offen.push(y);
    await y.senden(erstelle(A, { kind: 78, tags: [['t', 'w']], content: 'eins' }));
    await bis(() => da.includes('eins'));
    await r.stoppen();
    await warte(150); // ein paar vergebliche Versuche
    const r2 = await new TestRelay().starten(port);
    offen.push(r2);
    await bis(() => rel.verbindungen >= 3, 4000, 'neu verbunden nach Neustart');
    const x = new Relay(r2.url); offen.push(x);
    await x.senden(erstelle(B, { kind: 78, tags: [['t', 'w']], content: 'zwei' }));
    await bis(() => da.includes('zwei'));
  });
  it('Senden ohne Verbindung wartet in der Schlange und geht nach dem Verbinden raus', async () => {
    const r = await relay();
    const rel = new Relay(r.url, { pause: 20, okFrist: 2000 }); offen.push(rel);
    const e = erstelle(A, { kind: 78, tags: [], content: 'früh' });
    const res = await rel.senden(e);
    expect(res.ok).toBe(true);
    expect(r.gespeichert.map((x) => x.id)).toEqual([e.id]);
  });
  it('Relay schickt Unsinn und fremde Ereignisse: wird ignoriert, nichts stürzt ab', async () => {
    const r = await relay();
    const rel = new Relay(r.url, { pause: 20 }); offen.push(rel);
    const da: Ereignis[] = [];
    rel.abonnieren([{ '#t': ['nur'] }], { ereignis: (e) => da.push(e) });
    await bis(() => rel.zustand === 'offen');
    // Relay-Seite: direkt Unsinn auf die Verbindung schreiben
    const sock = (r as unknown as { subs: Map<{ send(s: string): void }, Map<string, unknown>> }).subs;
    const fremd = erstelle(A, { kind: 78, tags: [['t', 'anders']], content: 'passt nicht' });
    for (const [ws, subs] of sock) for (const id of subs.keys()) {
      ws.send('kein json'); ws.send('{"a":1}'); ws.send(JSON.stringify(['EVENT', id, { ...fremd, content: 'manipuliert' }]));
      ws.send(JSON.stringify(['EVENT', id, fremd])); ws.send(JSON.stringify(['NOTICE', 'hallo']));
    }
    await warte(50);
    expect(da).toEqual([]);
  });
  it('Testschutz: fremde Adressen sind gesperrt', () => {
    expect(() => new WebSocket('wss://relay.damus.io')).toThrow(/fremden Dienst/);
  });
});

describe('Senden an mehrere Relays', () => {
  it('schnell: ein stummes Relay hält die Rückkehr nicht auf, das zweite Ergebnis kommt trotzdem', async () => {
    const gut = await relay(), still = await relay();
    still.stumm = true;
    const p = pool([still.url, gut.url]);
    const e = erstelle(A, { kind: 4078, tags: [['t', 'x']], content: 'erfunden', created_at: 1700000000 });
    await warte(100);
    const spaet: boolean[] = [];
    const t0 = Date.now();
    const r = await p.senden(e, undefined, { schnell: true, je: (x) => spaet.push(x.ok) });
    expect(r.ok).toBe(true);
    expect(Date.now() - t0).toBeLessThan(600); // okFrist im Test: 1000 ms
    await bis(() => spaet.length === 2, 3000, 'beide Antworten');
    expect(spaet.filter(Boolean)).toHaveLength(1); // das stumme meldet nach der Frist: nicht ok
  });
  it('Standard wartet weiter auf alle (bis zur Frist)', async () => {
    const gut = await relay(), still = await relay();
    still.stumm = true;
    const p = pool([still.url, gut.url]);
    const e = erstelle(A, { kind: 4078, tags: [['t', 'y']], content: 'erfunden', created_at: 1700000001 });
    await warte(100);
    const t0 = Date.now();
    const r = await p.senden(e);
    expect(r.ok).toBe(true);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(900);
  });
});
