// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Oberfläche-Logik (netz/sicht.ts): zwei simulierte Clients treffen sich über den Einladungslink in einem Raum,
// werden bereit, starten und spielen eine Mühle-Partie bis zum Ende; Verbindungsstatus und Offline-Sperre. Nur lokales Relay
// (127.0.0.1), nur erfundene Namen. MPL-2.0
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { FluechtigerTresor } from '../src/konto/konto';
import { NetzDienst } from '../src/netz/dienst';
import { RaumSicht, type Lage } from '../src/netz/sicht';
import type { Ablage } from '../src/netz/partie';
import { muehleRegeln, type MuehleZug, type MuehleZustand } from '../src/spiele/muehle/regeln';
import { Strom } from '../src/kern/zufall';
import { TestRelay, bis } from './hilfen/relay';

class MapAblage implements Ablage {
  m = new Map<string, unknown>();
  async lesen<T>(k: string) { return structuredClone(this.m.get(k)) as T | undefined; }
  async schreiben(k: string, v: unknown) { this.m.set(k, structuredClone(v)); }
}
const RO = { pause: 20, hoechstePause: 200, okFrist: 2000, verbindeFrist: 500 };
const aufraeumen: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const f of aufraeumen.splice(0).reverse()) await f(); });

const neuerDienst = (relay: string) => {
  const d = new NetzDienst({ kontoTresor: new FluechtigerTresor(), raumTresor: new FluechtigerTresor(), ablage: new MapAblage(), relays: [relay], relayOptionen: RO, takt: 40, abgleichFrist: 1500, imHintergrund: true, basis: 'http://127.0.0.1:4173/Fasan-Spiele/' });
  aufraeumen.push(() => d.beenden());
  return d;
};
const sicht = async (d: NetzDienst, tag: string) => {
  const g = await d.partie<MuehleZustand, MuehleZug>(tag, muehleRegeln);
  const s = new RaumSicht(g, { min: 2, max: 2, frist: 60, startFrist: 400 });
  aufraeumen.push(() => s.schliessen());
  return s;
};

describe('Raum-Sicht (Oberfläche-Logik)', () => {
  it('Link im #-Teil, Lobby, Bereit, Start, ganze Mühle-Partie, Wiederholung', async () => {
    const relay = await new TestRelay().starten();
    aufraeumen.push(() => relay.stoppen());
    const A = neuerDienst(relay.url), B = neuerDienst(relay.url);
    const wA = (await A.kontoAnlegen('Testperson Amsel', 0)) as { ok: true; woerter: string };
    await B.kontoAnlegen('Testperson Buche', 1);
    expect(wA.woerter.split(' ')).toHaveLength(12);
    const { link, tag } = await A.raumErstellen('muehle');
    // der Schlüssel steht nur nach dem „#“ (nie in Pfad oder Query, die ein Server sieht)
    const u = new URL(link);
    expect(u.search).toBe('');
    expect(u.hash.startsWith('#/raum/')).toBe(true);
    expect(u.pathname).toBe('/Fasan-Spiele/');
    const b = await B.beitreten(link);
    expect(b).toEqual({ ok: true, tag, spiel: 'muehle' });

    const sA = await sicht(A, tag), sB = await sicht(B, tag);
    await bis(() => sA.lage.phase === 'lobby' && sB.lage.phase === 'lobby', 5000, 'Lobby');
    expect(sA.lage.netz).toBe('verbunden');
    // schreibt nichts vor dem Abgleich, startet nicht ohne zweite Person
    await bis(() => sA.lage.teilnehmer.length === 2 && sB.lage.teilnehmer.length === 2, 5000, 'Teilnehmer');
    expect(sA.lage.teilnehmer.map((x) => x.name).sort()).toEqual(['Testperson Amsel', 'Testperson Buche']);
    expect(sA.lage.kannStarten).toBe(false);
    expect(sA.lage.startHinweis).toBe('zu-wenige');
    expect(await sA.starten()).toEqual({ ok: false, grund: 'zu-wenige' });
    expect(await sB.zug({ von: null, nach: 0, schlag: null })).toEqual({ ok: false, grund: 'keine-partie' });

    expect(await sB.bereit(true)).toBe(true);
    await bis(() => sA.lage.kannStarten, 5000, 'Start möglich');
    const r = await sA.starten();
    expect(r.ok).toBe(true);
    await bis(() => sA.lage.phase === 'laeuft' && sB.lage.phase === 'laeuft', 5000, 'läuft');
    expect(sA.lage.meinPlatz).not.toBeNull();
    expect(sA.lage.meinPlatz).not.toBe(sB.lage.meinPlatz);

    // Partie bis zum Ende mit zufälligen erlaubten Zügen, über die Oberfläche-Logik
    const strom = Strom.frisch();
    for (let n = 0; n < 400 && sA.lage.phase === 'laeuft'; n++) {
      const am = sA.lage.stand.amZug === sA.lage.stand.ich ? sA : sB;
      await bis(() => am.lage.ziehenDarf, 5000, `Zug ${n}`);
      const anderer = am === sA ? sB : sA;
      await bis(() => anderer.lage.stand.laenge === am.lage.stand.laenge, 5000, 'gleicher Stand');
      expect(anderer.lage.sperre).toBe('nicht-am-zug'); // wer nicht dran ist, zieht nicht und kennt den Grund
      const zuege = muehleRegeln.zuege(am.lage.stand.zustand!);
      const z = zuege[strom.zahl(zuege.length)]!;
      const nachdem = am.lage.stand.laenge;
      expect(await am.zug(z)).toEqual({ ok: true });
      await bis(() => sA.lage.stand.laenge > nachdem && sB.lage.stand.laenge > nachdem || sA.lage.phase === 'vorbei', 5000, 'Zug angekommen');
      // wer nicht dran ist, darf nicht ziehen und bekommt den Grund
    }
    await bis(() => sA.lage.phase === 'vorbei' && sB.lage.phase === 'vorbei', 8000, 'Ende');
    expect(JSON.stringify(sA.lage.stand.zustand)).toBe(JSON.stringify(sB.lage.stand.zustand));
    expect(sA.lage.sperre).toBe('vorbei');

    // neue Runde: gleiche Bereiten
    expect(sA.lage.kannStarten).toBe(true);
    expect((await sA.starten()).ok).toBe(true);
    await bis(() => sA.lage.phase === 'laeuft' && sB.lage.phase === 'laeuft' && sA.lage.stand.laenge === 0, 5000, 'zweite Runde');
  }, 60000);

  it('ohne Verbindung: nur Zusehen, Status wird erst nach der Frist „offline“, danach wieder verbunden', async () => {
    const relay = await new TestRelay().starten();
    aufraeumen.push(() => relay.stoppen());
    const A = neuerDienst(relay.url);
    await A.kontoAnlegen('Testperson Amsel', 0);
    const { tag } = await A.raumErstellen('muehle');
    const s = await sicht(A, tag);
    await bis(() => s.lage.phase === 'lobby' && s.lage.netz === 'verbunden', 5000, 'Lobby');
    const stati: string[] = [];
    s.beobachten((l) => { if (stati.at(-1) !== l.netz) stati.push(l.netz); });
    const port = relay.port;
    await relay.stoppen();
    await bis(() => s.lage.netz === 'offline', 5000, 'offline');
    expect(s.lage.startHinweis).toBe('offline');
    expect(await s.starten()).toEqual({ ok: false, grund: 'offline' });
    expect(await s.bereit(true)).toBe(false);
    await new TestRelay().starten(port).then((r) => aufraeumen.push(() => r.stoppen()));
    await bis(() => s.lage.netz === 'verbunden', 5000, 'wieder verbunden');
    expect(stati).toEqual(['verbunden', 'verbinde', 'offline', 'verbunden']);
  }, 30000);

  it('Lage-Typ ist gleich für beide Seiten (Zuschauer sieht, zieht nicht)', async () => {
    const relay = await new TestRelay().starten();
    aufraeumen.push(() => relay.stoppen());
    const [A, B, C] = [neuerDienst(relay.url), neuerDienst(relay.url), neuerDienst(relay.url)];
    await A.kontoAnlegen('Testperson Amsel'); await B.kontoAnlegen('Testperson Buche'); await C.kontoAnlegen('Testperson Chilli');
    const { link, tag } = await A.raumErstellen('muehle');
    await B.beitreten(link); await C.beitreten(link);
    const [sA, sB, sC] = [await sicht(A, tag), await sicht(B, tag), await sicht(C, tag)];
    await bis(() => sA.lage.teilnehmer.length === 3 && sC.lage.teilnehmer.length === 3, 5000, 'drei da');
    await sB.bereit(true); await sC.bereit(true);
    await bis(() => sA.lage.bereitAnzahl === 2, 5000, 'höchstens zwei zählen');
    expect((await sA.starten()).ok).toBe(true);
    await bis(() => sC.lage.phase === 'laeuft', 5000, 'läuft');
    const dabei = (l: Lage<unknown, unknown>) => l.teilnehmer.filter((x) => x.dabei).length;
    expect(dabei(sA.lage)).toBe(2);
    const zuschauer = [sA, sB, sC].find((s) => s.lage.meinPlatz === null)!;
    expect(zuschauer.lage.sperre).toBe('zuschauer');
    expect(await zuschauer.zug({ von: null, nach: 0, schlag: null })).toEqual({ ok: false, grund: 'zuschauer' });
  }, 30000);
});
