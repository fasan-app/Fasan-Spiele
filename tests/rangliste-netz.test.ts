// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Partie-Zeugnisse über lokale Relays (127.0.0.1) mit simulierten Clients: verschlüsselte Umschläge, öffentliche Hälften nur
// mit Einwilligung, Ausfall → Ersatz-Relay, Abgleich, Fälschungen, ganze Mühle-Partie über NetzDienst. Nie echte Relays. MPL-2.0
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { ART_UMSCHLAG, ART_ZEUGNIS, ranglisten, type ZeugnisEingabe } from '../src/kern/rangliste';
import { ZeugnisDienst } from '../src/netz/zeugnis';
import { NetzDienst } from '../src/netz/dienst';
import { FluechtigerTresor } from '../src/konto/konto';
import { RaumSicht } from '../src/netz/sicht';
import { muehleRegeln, type MuehleZug, type MuehleZustand } from '../src/spiele/muehle/regeln';
import { Strom } from '../src/kern/zufall';
import type { Ablage } from '../src/netz/partie';
import { TestRelay, bis } from './hilfen/relay';
import { kette, person, T0 } from './hilfen/rang-welt';

class MapAblage implements Ablage {
  m = new Map<string, unknown>();
  async lesen<T>(k: string) { return structuredClone(this.m.get(k)) as T | undefined; }
  async schreiben(k: string, v: unknown) { this.m.set(k, structuredClone(v)); }
}
const RO = { pause: 20, hoechstePause: 100, okFrist: 600, verbindeFrist: 300 };
const aufraeumen: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const f of aufraeumen.splice(0).reverse()) await f(); });
const relay = async () => { const r = await new TestRelay().starten(); aufraeumen.push(() => r.stoppen()); return r; };

const [anna, bert, cora] = ['anna', 'bert', 'cora'].map(person) as [ReturnType<typeof person>, ReturnType<typeof person>, ReturnType<typeof person>];
let uhr = T0;
const client = (p: ReturnType<typeof person>, relays: string[], ersatz: string[] = [], oeffentlich = false) =>
  new ZeugnisDienst({ konto: p, relays, ersatz, ablage: new MapAblage(), relayOptionen: RO, oeffentlich: () => oeffentlich, uhr: () => uhr++, frist: 1500 });
const eingabe = (id = 'raum/1', sieger = 0): ZeugnisEingabe => ({ spiel: 'dame', klasse: 'deutsch', partie: id, kette: kette(id), zuege: 30,
  teilnehmer: [anna, bert].map((p, i) => ({ konto: p.pub, ausgang: i === sieger ? 's' : 'n', punkte: i === sieger ? 2 : 0 })) });

describe('Partie-Zeugnisse im Netz', () => {
  it('gegenseitig: beide signieren, Umschläge laufen verschlüsselt, jedes Gerät hat das vollständige Zeugnis', async () => {
    const r = await relay();
    const A = client(anna, [r.url]), B = client(bert, [r.url]);
    await A.abschliessen(eingabe()); await B.abschliessen(eingabe());
    expect(await A.zeugnisse()).toHaveLength(0); // erst eigene Hälfte
    await A.abrufen(); await B.abrufen();
    const za = await A.zeugnisse(), zb = await B.zeugnisse();
    expect(za).toHaveLength(1); expect(zb).toHaveLength(1);
    expect(za[0]!.id).toBe(zb[0]!.id);
    // Was der Betreiber sah: nur Umschläge, Inhalt und Absender nicht lesbar, keine öffentliche Hälfte
    expect(r.gesehen.every((e) => e.kind === ART_UMSCHLAG)).toBe(true);
    const roh = JSON.stringify(r.gesehen);
    for (const w of ['dame', 'deutsch', anna.pub, bert.pub.slice(0, 8)]) expect(roh.replace(/"p","[0-9a-f]{64}"/g, '')).not.toContain(w);
    expect(r.gesehen.some((e) => e.pubkey === anna.pub || e.pubkey === bert.pub)).toBe(false); // Einmalschlüssel
    expect(r.gesehen.every((e) => e.kind !== ART_ZEUGNIS)).toBe(true);
    // wiederholtes Abschließen sendet nichts neu
    const n = r.gesehen.length;
    await A.abschliessen(eingabe());
    expect(r.gesehen.length).toBe(n);
  });
  it('Fremde bekommen nichts; nicht bestätigte Hälften zählen nicht; Selbst-Zeugnis wird nicht gebaut', async () => {
    const r = await relay();
    const A = client(anna, [r.url]), C = client(cora, [r.url]);
    await A.abschliessen(eingabe());
    await C.abrufen();
    expect(await C.haelften()).toHaveLength(0);
    expect(await A.abrufen()).toBeTruthy();
    expect(await A.zeugnisse()).toHaveLength(0); // Bert hat nie signiert
    const selbst = { ...eingabe(), teilnehmer: [{ konto: anna.pub, ausgang: 's' as const, punkte: 1 }, { konto: anna.pub, ausgang: 'n' as const, punkte: 0 }] };
    expect(await A.abschliessen(selbst)).toBeNull();
    // wer nicht Teilnehmer ist, kann kein Zeugnis über andere abschließen
    expect(await C.abschliessen(eingabe())).toBeNull();
  });
  it('öffentlich nur mit Einwilligung und nur vollständig: Dritte sehen ein Ergebnis erst, wenn beide teilen', async () => {
    const r = await relay();
    const aus = client(anna, [r.url], [], false), A = client(anna, [r.url], [], true), B = client(bert, [r.url], [], false), B2 = client(bert, [r.url], [], true), C = client(cora, [r.url]);
    await aus.abschliessen(eingabe('p0'));
    expect(r.gesehen.some((e) => e.kind === ART_ZEUGNIS)).toBe(false); // Standard: nichts öffentlich
    await A.abschliessen(eingabe('p1')); await B.abschliessen(eingabe('p1'));
    await C.abrufen([{ spiel: 'dame', klasse: 'deutsch' }]);
    expect(await C.zeugnisse()).toHaveLength(0); // nur Annas Hälfte offen
    await A.abschliessen(eingabe('p2')); await B2.abschliessen(eingabe('p2'));
    await C.abrufen([{ spiel: 'dame', klasse: 'deutsch' }]);
    const z = await C.zeugnisse();
    expect(z).toHaveLength(1);
    expect(JSON.stringify(r.gesehen.filter((e) => e.kind === ART_ZEUGNIS))).not.toMatch(/Testperson|name/);
    // die Rangliste „Mein Netz“ von C kennt das Ergebnis, „Freunde“ (Vertrauen 0) nicht
    const l = ranglisten(cora.pub, z, 'dame', 'deutsch', T0 + 86400);
    expect(l.netz.zeilen).toHaveLength(2);
    expect(l.freunde.zeilen).toHaveLength(0);
  });
  it('Ausfall: ein aktives Relay ist tot, das Ersatz-Relay springt beim Senden und Lesen ein', async () => {
    const r1 = await relay(), r2 = await relay(), r3 = await relay();
    await r1.stoppen();
    const A = client(anna, [r1.url, r2.url], [r3.url], true), B = client(bert, [r1.url, r2.url], [r3.url], true);
    const a = await A.abschliessen(eingabe());
    expect(a!.bericht.flatMap((b) => b.ersatzGenutzt)).toContain(r3.url);
    expect(r3.gespeichert.some((e) => e.kind === ART_UMSCHLAG)).toBe(true);
    await B.abschliessen(eingabe());
    const b = await B.abrufen();
    expect(b.ausgefallen).toContain(r1.url);
    expect(b.ersatzGenutzt).toContain(r3.url);
    expect(await B.zeugnisse()).toHaveLength(1);
  });
  it('Abgleich: ein Relay hat Ereignisse vergessen, der nächste Abruf reicht sie nach', async () => {
    const r1 = await relay(), r2 = await relay();
    const A = client(anna, [r1.url, r2.url], [], true), B = client(bert, [r1.url, r2.url], [], true);
    await A.abschliessen(eingabe()); await B.abschliessen(eingabe());
    expect(r2.gespeichert.length).toBeGreaterThan(0);
    r2.vergessen(() => true);
    expect(r2.gespeichert).toHaveLength(0);
    const b = await B.abrufen([{ spiel: 'dame', klasse: 'deutsch' }]);
    expect(b.nachgereicht).toBeGreaterThan(0);
    expect(r2.gespeichert.some((e) => e.kind === ART_ZEUGNIS)).toBe(true);
    expect(r2.gespeichert.some((e) => e.kind === ART_UMSCHLAG)).toBe(true);
    // zweiter Abruf: nichts mehr nachzureichen
    expect((await B.abrufen([{ spiel: 'dame', klasse: 'deutsch' }])).nachgereicht).toBe(0);
  });
  it('Fälschungen auf dem Relay: Müll, fremde Umschläge, veränderte Hälften werden ignoriert', async () => {
    const r = await relay();
    const A = client(anna, [r.url]), B = client(bert, [r.url]);
    await B.abschliessen(eingabe());
    // ein Dritter schickt Anna einen Umschlag mit einer Hälfte, die Anna nichts angeht (Cora nicht im Ergebnis), und Müll
    const C = client(cora, [r.url]);
    const fremd = (await B.haelften())[0]!;
    const verfaelscht = { ...fremd, content: fremd.content.replace('"s"', '"n"') };
    for (const inh of [[verfaelscht], [fremd], ['müll', 5, null]]) {
      const u = C.umschlag(anna.pub, inh as never);
      await new Promise<void>((ok) => { const ws = new WebSocket(r.url); ws.onopen = () => { ws.send(JSON.stringify(['EVENT', u])); setTimeout(() => { ws.close(); ok(); }, 60); }; });
    }
    await new Promise<void>((ok) => { const ws = new WebSocket(r.url); ws.onopen = () => { ws.send(JSON.stringify(['EVENT', { kind: ART_UMSCHLAG, content: 'x', tags: [['p', anna.pub]] }])); setTimeout(() => { ws.close(); ok(); }, 60); }; });
    await A.abrufen();
    const hs = await A.haelften();
    expect(hs.every((h) => h.id === fremd.id)).toBe(true); // nur die echte Hälfte von Bert kam an (gültig signiert)
    expect(await A.zeugnisse()).toHaveLength(0); // Annas Unterschrift fehlt
  });
  it('weitergeben: Freunde bekommen meine Zeugnisse (für „Freunde und Freundesfreunde“)', async () => {
    const r = await relay();
    const A = client(anna, [r.url]), B = client(bert, [r.url]), C = client(cora, [r.url]);
    await A.abschliessen(eingabe()); await B.abschliessen(eingabe()); await A.abrufen();
    expect(await A.zeugnisse()).toHaveLength(1);
    expect(await A.weitergeben([cora.pub, anna.pub, 'kaputt'])).toBe(1);
    await C.abrufen();
    expect(await C.zeugnisse()).toHaveLength(1);
  });
});

describe('Ganze Online-Partie über NetzDienst', () => {
  it('Mühle bis zum Ende: beide Geräte signieren selbst, nach dem Abruf zählt das Zeugnis', async () => {
    const r = await relay();
    const neu = () => { const d = new NetzDienst({ kontoTresor: new FluechtigerTresor(), raumTresor: new FluechtigerTresor(), ablage: new MapAblage(), relays: [r.url], ersatzRelays: [], relayOptionen: RO, takt: 40, abgleichFrist: 1500, imHintergrund: true, basis: 'http://127.0.0.1:4173/Fasan-Spiele/' }); aufraeumen.push(() => d.beenden()); return d; };
    const A = neu(), B = neu();
    await A.kontoAnlegen('Testperson Amsel', 0); await B.kontoAnlegen('Testperson Buche', 1);
    const { link, tag } = await A.raumErstellen('muehle');
    await B.beitreten(link);
    const mk = async (d: NetzDienst) => { const s = new RaumSicht(await d.partie<MuehleZustand, MuehleZug>(tag, muehleRegeln), { min: 2, max: 2, frist: 60, startFrist: 400 }); aufraeumen.push(() => s.schliessen()); return s; };
    const sA = await mk(A), sB = await mk(B);
    await bis(() => sA.lage.teilnehmer.length === 2 && sB.lage.teilnehmer.length === 2, 5000, 'Teilnehmer');
    await sB.bereit(true); await bis(() => sA.lage.kannStarten, 5000, 'Start');
    await sA.starten();
    await bis(() => sA.lage.phase === 'laeuft' && sB.lage.phase === 'laeuft', 5000, 'läuft');
    const strom = Strom.frisch();
    for (let n = 0; n < 400 && sA.lage.phase === 'laeuft'; n++) {
      const am = sA.lage.stand.amZug === sA.lage.stand.ich ? sA : sB, anderer = am === sA ? sB : sA;
      await bis(() => am.lage.ziehenDarf, 5000, `Zug ${n}`);
      await bis(() => anderer.lage.stand.laenge === am.lage.stand.laenge, 5000, 'gleicher Stand');
      const zuege = muehleRegeln.zuege(am.lage.stand.zustand!);
      const nachdem = am.lage.stand.laenge;
      await am.zug(zuege[strom.zahl(zuege.length)]!);
      await bis(() => (sA.lage.stand.laenge > nachdem && sB.lage.stand.laenge > nachdem) || sA.lage.phase === 'vorbei', 5000, 'Zug angekommen');
    }
    await bis(() => sA.lage.phase === 'vorbei' && sB.lage.phase === 'vorbei', 5000, 'vorbei');
    const dA = await A.zeugnisDienst(), dB = await B.zeugnisDienst();
    await bis(() => r.gesehen.filter((e) => e.kind === ART_UMSCHLAG).length >= 2, 5000, 'beide Umschläge');
    await dA.abrufen(); await dB.abrufen();
    const za = await dA.zeugnisse(), zb = await dB.zeugnisse();
    expect(za).toHaveLength(1); expect(zb).toHaveLength(1);
    expect(za[0]!.id).toBe(zb[0]!.id);
    expect(za[0]!.inhalt.spiel).toBe('muehle');
    expect(za[0]!.inhalt.klasse).toBe('standard');
    expect(new Set(za[0]!.inhalt.ergebnis.map((e) => e.k)).size).toBe(2);
    // das Ergebnis passt zur Partie
    const ende = muehleRegeln.ende(sA.lage.stand.zustand!)!;
    const a = za[0]!.inhalt.ergebnis;
    expect(a.filter((e) => e.a === 's').length).toBe(ende.sieger.length === 1 ? 1 : 0);
    expect(za[0]!.inhalt.zuege).toBe(sA.lage.stand.laenge);
  }, 60000);
});
