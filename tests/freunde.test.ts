// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Freundesystem (A30): Umschläge, Code, Zustandsautomat, Dienst gegen ein lokales Relay (127.0.0.1), Meldung. Nur erfundene Daten. MPL-2.0
import { afterEach, describe, expect, it } from 'vitest';
import { FluechtigerTresor, kontoAnlegen, kontoSpeichern } from '../src/konto/konto';
import { erstelle, gueltig, type Ereignis } from '../src/netz/nostr';
import { konversationsSchluessel, nip44Verschluesseln } from '../src/netz/verschluesselung';
import { einladungsCode, neuerRaum } from '../src/netz/raum';
import { auspacken, einpacken, neueKennung } from '../src/freunde/umschlag';
import { chatText, anzeigeName } from '../src/freunde/text';
import { freundescode, freundescodeLesen, kennung } from '../src/freunde/code';
import { FreundeStand, type Ich } from '../src/freunde/stand';
import { FreundeDienst } from '../src/freunde/dienst';
import { beweisPruefen, paarSchluessel } from '../src/freunde/meldung';
import { meldung as vertrauensMeldung } from '../src/kern/vertrauen/ereignisse';
import { GRENZEN, KIND_SIEGEL, KIND_UMSCHLAG, type Rumpf } from '../src/freunde/typen';
import { TestRelay, bis, warte } from './hilfen/relay';

const RO = { pause: 20, hoechstePause: 200, okFrist: 1500, verbindeFrist: 500 };
const aufraeumen: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const f of aufraeumen.splice(0).reverse()) await f(); });

async function relayStarten(): Promise<TestRelay> {
  const r = await new TestRelay().starten();
  aufraeumen.push(() => r.stoppen());
  return r;
}

interface Kunde { d: FreundeDienst; pub: string; priv: string; konto: FluechtigerTresor; ablage: FluechtigerTresor; zeit: { t: number } }
async function kunde(relay: string | string[], name: string, farbe = 0, vorhanden?: { konto: FluechtigerTresor; ablage: FluechtigerTresor }): Promise<Kunde> {
  const konto = vorhanden?.konto ?? new FluechtigerTresor(), ablage = vorhanden?.ablage ?? new FluechtigerTresor();
  const k = kontoAnlegen(name, farbe);
  if (!vorhanden) await kontoSpeichern(konto, k, 'geraet-' + name);
  const zeit = { t: Math.floor(Date.now() / 1000) };
  const d = new FreundeDienst({ kontoTresor: konto, ablage, relays: Array.isArray(relay) ? relay : [relay], relayOptionen: RO, takt: 0, nachsenden: 0, jetzt: () => zeit.t, basis: 'http://127.0.0.1/' });
  aufraeumen.push(() => d.beenden());
  expect(await d.starten()).toBe('ok');
  return { d, pub: d.ansicht().ich!.pub, priv: k.priv, konto, ablage, zeit };
}
const alles = async (...k: Kunde[]) => { for (let i = 0; i < 3; i++) for (const x of k) await x.d.fertig(); await warte(60); for (const x of k) await x.d.fertig(); };

/// A fragt B an, B nimmt an.
async function befreunden(a: Kunde, b: Kunde) {
  expect(await a.d.anfrageAnCode(b.d.meinCode())).toMatchObject({ ok: true });
  await bis(() => b.d.ansicht().eingehend.length === 1, 3000, 'Anfrage da');
  expect(await b.d.annehmen(a.pub)).toMatchObject({ ok: true });
  await bis(() => a.d.ansicht().freunde.length === 1 && b.d.ansicht().freunde.length === 1, 3000, 'beide Freunde');
}

const ICH: Ich = { pub: 'a'.repeat(64), name: 'Testperson Ahorn', farbe: 1, relays: [] };

describe('Text', () => {
  it('Steuerzeichen, Schreibrichtungs-Umschalter und Unsichtbares fliegen raus, Länge begrenzt, HTML bleibt Text', () => {
    expect(chatText('Hal‮lo\u0007 ​da')).toBe('Hallo da');
    expect(chatText('  \n\n')).toBe('');
    expect(chatText(42)).toBe('');
    expect(chatText('a\n\n\n\nb')).toBe('a\n\nb');
    expect([...chatText('x'.repeat(900))].length).toBe(GRENZEN.textMax);
    expect(chatText('<b>fett</b> https://beispiel.invalid')).toBe('<b>fett</b> https://beispiel.invalid'); // bleibt Text; die Oberfläche setzt ihn als Textknoten
    expect(anzeigeName('Zeile\neins   zwei')).toBe('Zeile eins zwei');
    expect([...anzeigeName('n'.repeat(100))].length).toBe(GRENZEN.nameMax);
  });
});

describe('Freundescode', () => {
  const pub = kontoAnlegen('x').pub;
  it('Standard-Relays und eigene; Prüfsumme gegen Abschneiden; Kurzkennung', () => {
    const c = freundescode(pub);
    expect(freundescodeLesen(c)).toMatchObject({ pub });
    expect(freundescodeLesen(`https://seite.invalid/#/freund/${c}`)).toMatchObject({ pub });
    const e = freundescode(pub, ['ws://127.0.0.1:7777']);
    expect(freundescodeLesen(e)).toEqual({ pub, relays: ['ws://127.0.0.1:7777'] });
    expect(freundescodeLesen(c.slice(0, -4))).toEqual({ problem: 'abgeschnitten' });
    expect(freundescodeLesen('')).toEqual({ problem: 'leer' });
    expect(freundescodeLesen('ö!')).toEqual({ problem: 'ungueltig' });
    expect(kennung(pub)).toMatch(/^[0-9a-f]{4} [0-9a-f]{4} [0-9a-f]{4}$/);
  });
  it('fremde Relays im Code: nur wss:// oder der eigene Rechner', () => {
    const c = freundescode(pub, ['ws://fremd.invalid:80']);
    expect(freundescodeLesen(c)).toMatchObject({ pub }); // unsichere Adresse wird durch die Standardliste ersetzt
    const r = freundescodeLesen(c) as { relays: string[] };
    expect(r.relays.every((u) => u.startsWith('wss://'))).toBe(true);
  });
});

describe('Umschlag', () => {
  const a = kontoAnlegen('Ahorn'), b = kontoAnlegen('Birke'), c = kontoAnlegen('Esche');
  const rumpf = (an: string, extra: Partial<Rumpf> = {}): Rumpf => ({ v: 1, typ: 'nachricht', id: neueKennung(), an, t: 1000, text: 'Hallo Birke', ...extra });
  it('Empfänger öffnet; Relay-Sicht verrät nichts; Absender steckt nur im Siegel', () => {
    const g = einpacken(a.priv, b.pub, rumpf(b.pub), 5000);
    expect(g.umschlag.kind).toBe(KIND_UMSCHLAG);
    expect(g.umschlag.pubkey).not.toBe(a.pub);
    expect(g.umschlag.tags).toEqual([['p', b.pub]]);
    expect(g.umschlag.created_at).toBeLessThanOrEqual(5000);
    expect(g.umschlag.created_at).toBeGreaterThan(5000 - 7300);
    const json = JSON.stringify(g.umschlag);
    expect(json).not.toContain('Hallo'); expect(json).not.toContain(a.pub); expect(json).not.toContain('nachricht');
    const o = auspacken(b.priv, b.pub, g.umschlag)!;
    expect(o.von).toBe(a.pub);
    expect(o.rumpf.text).toBe('Hallo Birke');
    expect(o.siegel.kind).toBe(KIND_SIEGEL);
    expect(gueltig(o.siegel)).toBe(true);
  });
  it('Dritte, falscher Empfänger im Rumpf, veränderte oder fremde Umschläge: null', () => {
    const g = einpacken(a.priv, b.pub, rumpf(b.pub), 5000);
    expect(auspacken(c.priv, c.pub, g.umschlag)).toBeNull();
    expect(auspacken(b.priv, b.pub, { ...g.umschlag, content: g.umschlag.content.slice(0, -4) + 'AAAA' })).toBeNull();
    // Rumpf nennt einen anderen Empfänger: Umschlag zählt nicht
    expect(auspacken(b.priv, b.pub, einpacken(a.priv, b.pub, rumpf(c.pub), 5000).umschlag)).toBeNull();
    // Siegel einer anderen Art
    const falsch = erstelle(a.priv, { kind: 1, tags: [], content: nip44Verschluesseln(JSON.stringify(rumpf(b.pub)), konversationsSchluessel(a.priv, b.pub)) });
    const weg = einpacken(a.priv, b.pub, rumpf(b.pub), 5000).umschlag;
    expect(auspacken(b.priv, b.pub, { ...weg, content: nip44Verschluesseln(JSON.stringify(falsch), konversationsSchluessel(a.priv, b.pub)) })).toBeNull();
    expect(auspacken(b.priv, b.pub, 'müll')).toBeNull();
    expect(auspacken(b.priv, b.pub, null)).toBeNull();
  });
  it('Rumpf: unbekannte Art, Reaktion außerhalb der Auswahl, zu langer Text, kaputte Einladung werden verworfen', () => {
    const geh = (r: Partial<Rumpf>) => auspacken(b.priv, b.pub, einpacken(a.priv, b.pub, { ...rumpf(b.pub), ...r } as Rumpf, 5000).umschlag);
    expect(geh({})).not.toBeNull();
    expect(geh({ typ: 'boese' as never })).toBeNull();
    expect(geh({ typ: 'reaktion', code: 'beleidigung', text: undefined })).toBeNull();
    expect(geh({ typ: 'reaktion', code: 'gut', text: undefined })?.rumpf.code).toBe('gut');
    expect(geh({ text: '‮​' })).toBeNull();
    expect(geh({ typ: 'einladung', spiel: 'muehle', raum: 'kurz', text: undefined })).toBeNull();
    expect(geh({ typ: 'annahme', ref: 'xx', text: undefined })).toBeNull();
    expect((geh({ text: 'y'.repeat(5000) })?.rumpf.text ?? '').length).toBe(GRENZEN.textMax);
  });
});

describe('Zustandsautomat (ohne Netz)', () => {
  const rumpf = (an: string, typ: Rumpf['typ'], extra: Partial<Rumpf> = {}): Rumpf => ({ v: 1, typ, id: neueKennung(), an, t: 1000, ...extra });
  const wer = (n: string) => kontoAnlegen(n);
  const sieg = (k: ReturnType<typeof wer>, an: string): Ereignis => einpacken(k.priv, an, rumpf(an, 'ende'), 1000).siegel;
  const neu = () => { const s = new FreundeStand(); const k = wer('Ahorn'); return { s, k, ich: { ...ICH, pub: k.pub } as Ich }; };

  it('Annahme ohne eigene Anfrage macht niemanden zum Freund; mit falscher Kennung auch nicht', () => {
    const { s, ich } = neu(); const x = wer('Fremd');
    expect(s.empfangen(ich, x.pub, rumpf(ich.pub, 'annahme', { ref: neueKennung(), name: 'X' }), sieg(x, ich.pub), 1000).folge).toBe('verworfen');
    expect(s.freunde()).toEqual([]);
    expect(s.anfrageSenden(ich, x.pub, [], 1000)).toMatchObject({ ok: true });
    expect(s.empfangen(ich, x.pub, rumpf(ich.pub, 'annahme', { ref: neueKennung(), name: 'X' }), sieg(x, ich.pub), 1001).folge).toBe('verworfen');
    expect(s.freunde()).toEqual([]);
    expect(s.ausgehend()).toHaveLength(1);
  });
  it('Nachrichten, Einladungen und „gesehen“ von Unbekannten, Anfragenden oder Blockierten: still verworfen', () => {
    const { s, ich } = neu(); const x = wer('Fremd'), y = wer('Anfragend'), z = wer('Blockiert');
    const raum = einladungsCode(neuerRaum('muehle', ['ws://127.0.0.1:1']));
    for (const typ of ['nachricht', 'reaktion', 'einladung', 'gesehen'] as const) {
      const extra: Partial<Rumpf> = typ === 'nachricht' ? { text: 'hi' } : typ === 'reaktion' ? { code: 'gut' } : typ === 'einladung' ? { spiel: 'muehle', raum, gueltig: 600 } : { zuletzt: 900 };
      expect(s.empfangen(ich, x.pub, rumpf(ich.pub, typ, extra), sieg(x, ich.pub), 1000).folge).toBe('verworfen');
    }
    s.empfangen(ich, y.pub, rumpf(ich.pub, 'anfrage', { name: 'Y' }), sieg(y, ich.pub), 1000);
    expect(s.empfangen(ich, y.pub, rumpf(ich.pub, 'nachricht', { text: 'bitte' }), sieg(y, ich.pub), 1001).folge).toBe('verworfen');
    s.blockieren(z.pub, 'Z', 1000);
    expect(s.empfangen(ich, z.pub, rumpf(ich.pub, 'anfrage', { name: 'Z' }), sieg(z, ich.pub), 1002).folge).toBe('verworfen');
    expect(s.freunde()).toEqual([]); expect(s.eingehend().map((f) => f.pub)).toEqual([y.pub]);
    expect(s.zaehler(1002)).toMatchObject({ anfragen: 1, einladungen: 0, ungelesen: 0 });
  });
  it('Ablehnen ist still; Wiederholung 30 Tage lang verworfen, danach wieder möglich', () => {
    const { s, ich } = neu(); const x = wer('Drängler');
    s.empfangen(ich, x.pub, rumpf(ich.pub, 'anfrage', { name: 'D' }), sieg(x, ich.pub), 1000);
    expect(s.ablehnen(x.pub, 1001)).toEqual({ ok: true, antworten: [] });
    expect(s.empfangen(ich, x.pub, rumpf(ich.pub, 'anfrage', { name: 'D' }), sieg(x, ich.pub), 2000).folge).toBe('verworfen');
    expect(s.empfangen(ich, x.pub, rumpf(ich.pub, 'anfrage', { name: 'D' }), sieg(x, ich.pub), 1001 + GRENZEN.ablehnungSperre + 1).folge).toBe('angewendet');
  });
  it('gleichzeitige Anfragen beider Seiten ergeben sofort eine Freundschaft (beide stimmen zu)', () => {
    const { s, ich } = neu(); const x = wer('Gegenüber');
    const r = s.anfrageSenden(ich, x.pub, [], 1000) as { antworten: { id?: string }[] };
    const w = s.empfangen(ich, x.pub, rumpf(ich.pub, 'anfrage', { name: 'G' }), sieg(x, ich.pub), 1001);
    expect(w.antworten[0]).toMatchObject({ typ: 'annahme', an: x.pub });
    expect(s.freund(x.pub)?.status).toBe('freund');
    expect(r.antworten[0]!.id).toHaveLength(16);
  });
  it('Nachricht vor der Annahme (Relay-Reihenfolge) wird zurückgehalten und nachgeholt', () => {
    const { s, ich } = neu(); const x = wer('Schnell');
    const a = s.anfrageSenden(ich, x.pub, [], 1000) as { antworten: { id?: string }[] };
    expect(s.empfangen(ich, x.pub, rumpf(ich.pub, 'nachricht', { text: 'schon da' }), sieg(x, ich.pub), 1001).folge).toBe('wartend');
    expect(s.chat(x.pub)).toEqual([]);
    s.empfangen(ich, x.pub, rumpf(ich.pub, 'annahme', { ref: a.antworten[0]!.id, name: 'S' }), sieg(x, ich.pub), 1002);
    expect(s.chat(x.pub).map((n) => n.text)).toEqual(['schon da']);
    expect(s.freund(x.pub)?.ungelesen).toBe(1);
  });
  it('Grenzen: Anfragen 5 je Tag, Chat 12 je Minute, Eingang 30 je Minute je Absender, Einladungen 10 je Stunde', () => {
    const { s, ich } = neu();
    for (let i = 0; i < GRENZEN.anfragenProTag; i++) expect(s.anfrageSenden(ich, wer('P' + i).pub, [], 1000 + i)).toMatchObject({ ok: true });
    expect(s.anfrageSenden(ich, wer('zuviel').pub, [], 2000)).toEqual({ ok: false, grund: 'zu-viele' });
    expect(s.anfrageSenden(ich, wer('morgen').pub, [], 1000 + 24 * 3600 + 10)).toMatchObject({ ok: true });
    const f = wer('Freund'); s.d.freunde[f.pub] = { pub: f.pub, name: 'F', farbe: 0, status: 'freund', relays: [], ref: '', nr: 1, zeigeMich: false, zuletzt: null, ungelesen: 0, seit: 0 };
    for (let i = 0; i < GRENZEN.chatProMinute; i++) expect(s.nachrichtSenden(f.pub, 'x' + i, 5000)).toMatchObject({ ok: true });
    expect(s.nachrichtSenden(f.pub, 'noch eine', 5001)).toEqual({ ok: false, grund: 'zu-schnell' });
    expect(s.nachrichtSenden(f.pub, 'später', 5061)).toMatchObject({ ok: true });
    expect(s.nachrichtSenden(f.pub, '   ', 6000)).toEqual({ ok: false, grund: 'leer' });
    let drin = 0;
    for (let i = 0; i < 50; i++) if (s.empfangen(ich, f.pub, rumpf(ich.pub, 'nachricht', { text: 'flut' + i }), sieg(f, ich.pub), 9000).folge === 'angewendet') drin++;
    expect(drin).toBe(GRENZEN.eingangProMinute);
    const raum = einladungsCode(neuerRaum('muehle', ['ws://127.0.0.1:1']));
    for (let i = 0; i < GRENZEN.einladungenProStunde; i++) expect(s.einladen(f.pub, 'muehle', raum, 7000 + i)).toMatchObject({ ok: true });
    expect(s.einladen(f.pub, 'muehle', raum, 7100)).toEqual({ ok: false, grund: 'zu-viele' });
  });
  it('Einladung: gültig bis Ablauf, danach weg; abgelaufene kommen gar nicht erst an; Raum und Spiel müssen zusammenpassen', () => {
    const { s, ich } = neu(); const f = wer('Freund');
    s.d.freunde[f.pub] = { pub: f.pub, name: 'Fritz', farbe: 0, status: 'freund', relays: [], ref: '', nr: 1, zeigeMich: false, zuletzt: null, ungelesen: 0, seit: 0 };
    const raum = einladungsCode(neuerRaum('muehle', ['ws://127.0.0.1:1']));
    const e = (extra: Partial<Rumpf>, t: number) => s.empfangen(ich, f.pub, rumpf(ich.pub, 'einladung', { spiel: 'muehle', raum, gueltig: 600, t, ...extra }), sieg(f, ich.pub), 10000);
    expect(e({}, 9900).folge).toBe('angewendet');
    expect(s.einladungen(10000)).toHaveLength(1);
    expect(s.einladungen(10000 + 600)).toHaveLength(0);
    expect(e({ spiel: 'dame' }, 9990).folge).toBe('verworfen');
    expect(e({}, 1000).folge).toBe('verworfen'); // lange abgelaufen
    expect(s.aufraeumen(11000)).toBe(true);
    expect(s.d.einladungen).toHaveLength(0);
  });
  it('Blockieren entfernt Freundschaft, Chat und Einladungen, sendet nichts; Entblocken stellt nichts wieder her', () => {
    const { s, ich } = neu(); const f = wer('Freund');
    s.d.freunde[f.pub] = { pub: f.pub, name: 'Fritz', farbe: 0, status: 'freund', relays: [], ref: '', nr: 1, zeigeMich: false, zuletzt: null, ungelesen: 0, seit: 0 };
    s.empfangen(ich, f.pub, rumpf(ich.pub, 'nachricht', { text: 'hi' }), sieg(f, ich.pub), 1000);
    expect(s.blockieren(f.pub, '', 1001)).toEqual({ ok: true, antworten: [] });
    expect(s.freunde()).toEqual([]); expect(s.chat(f.pub)).toEqual([]);
    expect(s.blockierte()).toEqual([{ pub: f.pub, zeit: 1001, name: 'Fritz' }]);
    expect(s.anfrageSenden(ich, f.pub, [], 1002)).toEqual({ ok: false, grund: 'blockiert' });
    expect(s.entblocken(f.pub)).toMatchObject({ ok: true });
    expect(s.freunde()).toEqual([]);
    expect(s.entblocken(f.pub)).toEqual({ ok: false, grund: 'unbekannt' });
  });
  it('Aufräumen: unbeantwortete eigene Anfrage verfällt nach 14 Tagen', () => {
    const { s, ich } = neu(); const x = wer('Still');
    s.anfrageSenden(ich, x.pub, [], 1000);
    expect(s.aufraeumen(1000 + GRENZEN.anfrageAblauf - 5)).toBe(false);
    expect(s.aufraeumen(1000 + GRENZEN.anfrageAblauf + 5)).toBe(true);
    expect(s.ausgehend()).toEqual([]);
  });
});

describe('Dienst gegen lokales Relay', () => {
  it('kein Konto: keine Verbindung, nichts gesendet', async () => {
    const relay = await relayStarten();
    const d = new FreundeDienst({ kontoTresor: new FluechtigerTresor(), ablage: new FluechtigerTresor(), relays: [relay.url], relayOptionen: RO, takt: 0, nachsenden: 0 });
    expect(await d.starten()).toBe('kein-konto');
    expect(d.verbindung()).toEqual({ offen: 0, gesamt: 0 });
    expect(await d.anfrageAnCode(freundescode(kontoAnlegen('x').pub))).toEqual({ ok: false, grund: 'kein-konto' });
    await warte(100);
    expect(relay.gesehen).toEqual([]);
  });

  it('Anfrage, Annahme, Chat in beide Richtungen, Ungelesen-Zähler, Relay sieht nur Umschläge', async () => {
    const relay = await relayStarten();
    const a = await kunde(relay.url, 'Testperson Ahorn', 1), b = await kunde(relay.url, 'Testperson Birke', 2);
    expect(await a.d.anfrageAnCode(b.d.meinLink())).toMatchObject({ ok: true });
    await bis(() => b.d.ansicht().eingehend.length === 1, 3000, 'Anfrage');
    expect(b.d.ansicht().eingehend[0]).toMatchObject({ pub: a.pub, name: 'Testperson Ahorn', farbe: 1 });
    expect(b.d.ansicht().zaehler.anfragen).toBe(1);
    expect(a.d.ansicht().ausgehend).toHaveLength(1);
    // Nachricht vor Annahme ist nicht möglich
    expect(await a.d.nachricht(b.pub, 'zu früh')).toEqual({ ok: false, grund: 'kein-freund' });
    expect(await b.d.annehmen(a.pub)).toMatchObject({ ok: true });
    await bis(() => a.d.ansicht().freunde.length === 1, 3000, 'angenommen');
    expect(a.d.ansicht().freunde[0]).toMatchObject({ pub: b.pub, name: 'Testperson Birke', farbe: 2 });
    expect(a.d.ansicht().ausgehend).toHaveLength(0);
    expect(await a.d.nachricht(b.pub, 'Hallo Birke, spielen wir Mühle?')).toMatchObject({ ok: true });
    await bis(() => b.d.chat(a.pub).length === 1, 3000, 'Nachricht');
    expect(b.d.chat(a.pub)[0]).toMatchObject({ von: 'er', text: 'Hallo Birke, spielen wir Mühle?', art: 'text' });
    expect(b.d.ansicht().zaehler.ungelesen).toBe(1);
    b.d.chatOeffnen(a.pub);
    expect(b.d.ansicht().zaehler.ungelesen).toBe(0);
    expect(await b.d.nachricht(a.pub, 'Gern!')).toMatchObject({ ok: true });
    expect(await b.d.reaktion(a.pub, 'gut')).toMatchObject({ ok: true });
    await bis(() => a.d.chat(b.pub).length === 3, 3000, 'Antwort');
    expect(a.d.chat(b.pub).map((n) => [n.von, n.art, n.text])).toEqual([['ich', 'text', 'Hallo Birke, spielen wir Mühle?'], ['er', 'text', 'Gern!'], ['er', 'reaktion', 'gut']]);
    // Das Relay sah nur Umschläge: eine Art, Wegwerf-Absender, nichts Lesbares
    await alles(a, b);
    expect(relay.gesehen.length).toBeGreaterThanOrEqual(4);
    const inhalte = relay.gesehen.map((e) => e.content).join('|');
    for (const geheim of ['Hallo', 'Gern', 'Ahorn', 'Birke', a.pub, b.pub, 'nachricht', 'anfrage']) expect(inhalte).not.toContain(geheim);
    expect(relay.gesehen.map((e) => e.tags[0]![1])).toEqual(expect.arrayContaining([a.pub, b.pub])); // sichtbar ist nur, an wen ein Umschlag geht
    expect(new Set(relay.gesehen.map((e) => e.kind))).toEqual(new Set([KIND_UMSCHLAG]));
    expect(relay.gesehen.every((e) => e.pubkey !== a.pub && e.pubkey !== b.pub)).toBe(true);
    expect(new Set(relay.gesehen.map((e) => e.pubkey)).size).toBe(relay.gesehen.length); // jeder Umschlag ein eigener Wegwerfschlüssel
    expect(relay.gesehen.every((e) => e.tags.length === 1 && e.tags[0]![0] === 'p')).toBe(true);
  });

  it('Annahme ohne Anfrage von einem Dritten erzwingt nichts; Dritter liest nichts mit', async () => {
    const relay = await relayStarten();
    const a = await kunde(relay.url, 'Testperson Ahorn'), b = await kunde(relay.url, 'Testperson Birke'), c = await kunde(relay.url, 'Testperson Esche');
    await befreunden(a, b);
    await a.d.nachricht(b.pub, 'unter uns');
    await alles(a, b, c);
    expect(c.d.ansicht().freunde).toEqual([]); expect(c.d.chat(a.pub)).toEqual([]); expect(c.d.ansicht().zaehler.summe).toBe(0);
    // C schickt A eine „Annahme“ ohne Anfrage und B-Nachrichten ohne Freundschaft
    const k = (await import('../src/konto/konto')).kontoLaden;
    const ck = (await k(c.konto))!;
    const rump = { v: 1, typ: 'annahme', id: neueKennung(), an: a.pub, t: Math.floor(Date.now() / 1000), ref: neueKennung(), name: 'Esche', farbe: 0, relays: [] } as Rumpf;
    const g = einpacken(ck.priv, a.pub, rump, rump.t);
    const w = new (await import('../src/netz/nostr')).RelayPool([relay.url], RO);
    aufraeumen.push(() => w.schliessen());
    expect((await w.senden(g.umschlag)).ok).toBe(true);
    await alles(a, b);
    expect(a.d.ansicht().freunde.map((f) => f.pub)).toEqual([b.pub]);
  });

  it('Ablehnen: Absender erfährt nichts und bleibt „wartet“; Zurückziehen räumt beim Empfänger auf', async () => {
    const relay = await relayStarten();
    const a = await kunde(relay.url, 'Testperson Ahorn'), b = await kunde(relay.url, 'Testperson Birke');
    await a.d.anfrageAnCode(b.d.meinCode());
    await bis(() => b.d.ansicht().eingehend.length === 1, 3000, 'Anfrage');
    const vorher = relay.gesehen.length;
    expect(await b.d.ablehnen(a.pub)).toMatchObject({ ok: true });
    await alles(a, b);
    expect(relay.gesehen.length).toBe(vorher); // nichts gesendet
    expect(b.d.ansicht().eingehend).toEqual([]);
    expect(a.d.ansicht().ausgehend).toHaveLength(1);
    // erneute Anfrage von A (nach Zurückziehen): B verwirft sie still
    expect(await a.d.zurueckziehen(b.pub)).toMatchObject({ ok: true });
    expect(await a.d.anfrageAnCode(b.d.meinCode())).toMatchObject({ ok: true });
    await alles(a, b);
    expect(b.d.ansicht().eingehend).toEqual([]);
    // Zurückziehen bei offener Anfrage: C → B
    const c = await kunde(relay.url, 'Testperson Esche');
    await c.d.anfrageAnCode(b.d.meinCode());
    await bis(() => b.d.ansicht().eingehend.length === 1, 3000, 'Anfrage C');
    await c.d.zurueckziehen(b.pub);
    await bis(() => b.d.ansicht().eingehend.length === 0, 3000, 'zurückgezogen');
  });

  it('Blockieren: Anfragen, Nachrichten und Einladungen des Blockierten verschwinden still; B sendet nichts', async () => {
    const relay = await relayStarten();
    const a = await kunde(relay.url, 'Testperson Ahorn'), b = await kunde(relay.url, 'Testperson Birke');
    await befreunden(a, b);
    await a.d.nachricht(b.pub, 'hallo');
    await bis(() => b.d.chat(a.pub).length === 1, 3000, 'Nachricht');
    const vorher = relay.gesehen.length;
    expect(await b.d.blockieren(a.pub)).toMatchObject({ ok: true });
    expect(b.d.ansicht().freunde).toEqual([]); expect(b.d.chat(a.pub)).toEqual([]);
    expect(b.d.ansicht().blockierte.map((x) => x.pub)).toEqual([a.pub]);
    expect(relay.gesehen.length).toBe(vorher); // nichts gesendet, nichts veröffentlicht
    // A schreibt weiter, lädt ein, fragt neu an: B zeigt nichts
    await a.d.nachricht(b.pub, 'bist du noch da?');
    const raum = await neuerRaum('muehle', [relay.url]);
    await a.d.einladen(b.pub, einladungsCode(raum));
    await alles(a, b);
    expect(b.d.chat(a.pub)).toEqual([]); expect(b.d.ansicht().einladungen).toEqual([]);
    expect(b.d.ansicht().zaehler.summe).toBe(0);
    expect(await b.d.anfrageAnCode(a.d.meinCode())).toEqual({ ok: false, grund: 'blockiert' });
    // Entblocken: A ist nicht wieder Freund; neue Anfrage von A kommt wieder an
    expect(await b.d.entblocken(a.pub)).toMatchObject({ ok: true });
    expect(b.d.ansicht().freunde).toEqual([]);
    await a.d.entfernen(b.pub); // A hält B noch für Freund
    await alles(a, b);
    expect(await a.d.anfrageAnCode(b.d.meinCode())).toMatchObject({ ok: true });
    await bis(() => b.d.ansicht().eingehend.length === 1, 3000, 'wieder angefragt');
  });

  it('Einladung in einen Raum: kommt als „Einladung von X“ an, Beitreten-Code lesbar, Ablauf, Nicht-Freunde nein', async () => {
    const relay = await relayStarten();
    const a = await kunde(relay.url, 'Testperson Ahorn'), b = await kunde(relay.url, 'Testperson Birke'), c = await kunde(relay.url, 'Testperson Esche');
    const raum = neuerRaum('muehle', [relay.url]);
    expect(await a.d.einladen(c.pub, einladungsCode(raum))).toEqual({ ok: false, grund: 'kein-freund' });
    expect(await a.d.einladen(b.pub, 'Müll')).toEqual({ ok: false, grund: 'einladung-ungueltig' });
    await befreunden(a, b);
    expect(await a.d.einladen(b.pub, `http://127.0.0.1/#/raum/${einladungsCode(raum)}`)).toMatchObject({ ok: true });
    await bis(() => b.d.ansicht().einladungen.length === 1, 3000, 'Einladung');
    const e = b.d.ansicht().einladungen[0]!;
    expect(e).toMatchObject({ von: a.pub, vonName: 'Testperson Ahorn', spiel: 'muehle' });
    expect(e.raum).toBe(einladungsCode(raum));
    expect(b.d.ansicht().zaehler.einladungen).toBe(1);
    // nach Ablauf (24 h) verschwindet sie
    b.zeit.t += GRENZEN.einladungGueltig + 5;
    expect(b.d.ansicht().einladungen).toEqual([]);
    expect(JSON.stringify(relay.gesehen)).not.toContain(einladungsCode(raum));
  });

  it('„Zuletzt gesehen“ nur, wenn der Freund es erlaubt; ausschalten nimmt es zurück', async () => {
    const relay = await relayStarten();
    const a = await kunde(relay.url, 'Testperson Ahorn'), b = await kunde(relay.url, 'Testperson Birke');
    await befreunden(a, b);
    expect(b.d.ansicht().freunde[0]!.zuletzt).toBeNull();
    expect(await a.d.zeigeMich(b.pub, true)).toMatchObject({ ok: true });
    await bis(() => b.d.ansicht().freunde[0]!.zuletzt !== null, 3000, 'gesehen');
    expect(b.d.ansicht().freunde[0]!.zuletzt! % GRENZEN.zuletztRundung).toBe(0);
    expect(await a.d.zeigeMich(b.pub, false)).toMatchObject({ ok: true });
    await bis(() => b.d.ansicht().freunde[0]!.zuletzt === null, 3000, 'zurückgenommen');
  });

  it('Freund entfernen: beide Seiten ohne Freundschaft und Chat', async () => {
    const relay = await relayStarten();
    const a = await kunde(relay.url, 'Testperson Ahorn'), b = await kunde(relay.url, 'Testperson Birke');
    await befreunden(a, b);
    await a.d.nachricht(b.pub, 'bis dann');
    await bis(() => b.d.chat(a.pub).length === 1, 3000, 'Nachricht');
    expect(await a.d.entfernen(b.pub)).toMatchObject({ ok: true });
    await bis(() => b.d.ansicht().freunde.length === 0, 3000, 'entfernt');
    expect(a.d.chat(b.pub)).toEqual([]); expect(b.d.chat(a.pub)).toEqual([]);
    expect(await a.d.nachricht(b.pub, 'noch da?')).toEqual({ ok: false, grund: 'kein-freund' });
  });

  it('Neustart: Freunde, Chat und Sperren kommen aus der Ablage zurück; Umschläge werden nicht doppelt gezählt', async () => {
    const relay = await relayStarten();
    const a = await kunde(relay.url, 'Testperson Ahorn'), b = await kunde(relay.url, 'Testperson Birke');
    await befreunden(a, b);
    await a.d.nachricht(b.pub, 'bleibt');
    await bis(() => b.d.chat(a.pub).length === 1, 3000, 'Nachricht');
    await alles(a, b);
    await b.d.beenden();
    const b2 = await kunde(relay.url, 'egal', 0, { konto: b.konto, ablage: b.ablage });
    await alles(a, b2);
    expect(b2.d.ansicht().freunde.map((f) => f.pub)).toEqual([a.pub]);
    expect(b2.d.chat(a.pub).map((n) => n.text)).toEqual(['bleibt']);
    expect(b2.d.ansicht().zaehler.ungelesen).toBe(1);
  });

  it('kein Relay erreichbar: Nachricht wartet in der Schlange und kommt an, sobald das Relay wieder da ist', async () => {
    const relay = await relayStarten();
    const port = relay.port;
    const a = await kunde(relay.url, 'Testperson Ahorn'), b = await kunde(relay.url, 'Testperson Birke');
    await befreunden(a, b);
    await relay.stoppen();
    expect(await a.d.nachricht(b.pub, 'nach dem Funkloch')).toMatchObject({ ok: true });
    await a.d.fertig();
    expect(a.d.ansicht().ausstehend).toBeGreaterThan(0);
    await relay.starten(port);
    aufraeumen.push(() => relay.stoppen());
    // Nachsenden stößt der Takt an; im Test von Hand (Wecken + weiterer Versuch)
    a.d.wecken(); b.d.wecken();
    await bis(() => relay.url.length > 0 && true, 100);
    for (let i = 0; i < 40 && b.d.chat(a.pub).length === 0; i++) { await warte(150); await (a.d as unknown as { nachsenden(): Promise<void> }).nachsenden(); }
    expect(b.d.chat(a.pub).map((n) => n.text)).toEqual(['nach dem Funkloch']);
    await a.d.fertig();
    expect(a.d.ansicht().ausstehend).toBe(0);
  });
});

describe('Melden (nur lokal) und Beweisformat', () => {
  it('Meldeobjekt bleibt lokal, trägt prüfbare Beweise, ein verändertes Siegel oder falscher Text fällt durch', async () => {
    const relay = await relayStarten();
    const a = await kunde(relay.url, 'Testperson Ahorn'), b = await kunde(relay.url, 'Testperson Birke');
    await befreunden(a, b);
    await a.d.nachricht(b.pub, 'Du bist ein Idiot');
    await a.d.nachricht(b.pub, 'Zweite Beleidigung');
    await bis(() => b.d.chat(a.pub).length === 2, 3000, 'Nachrichten');
    await alles(a, b);
    const vorher = relay.gesehen.length;
    const r = await b.d.melden(a.pub, 'beleidigung');
    expect(r.ok).toBe(true);
    await alles(a, b);
    expect(relay.gesehen.length).toBe(vorher); // nichts gesendet
    const m = b.d.meldungen()[0]!;
    expect(m).toMatchObject({ ziel: a.pub, zielName: 'Testperson Ahorn', grund: 'beleidigung', status: 'lokal' });
    expect(m.beweise).toHaveLength(2);
    const pruef = m.beweise.map((x) => beweisPruefen(x));
    expect(pruef.every((p) => p.ok)).toBe(true);
    expect(pruef[0]).toMatchObject({ ok: true, von: a.pub, an: b.pub, text: 'Du bist ein Idiot' });
    // Fälschungen
    expect(beweisPruefen({ ...m.beweise[0]!, klar: 'etwas anderes' })).toEqual({ ok: false, grund: 'text' });
    expect(beweisPruefen({ ...m.beweise[0]!, konv: 'ab'.repeat(32) })).toEqual({ ok: false, grund: 'inhalt' });
    expect(beweisPruefen({ ...m.beweise[0]!, siegel: { ...m.beweise[0]!.siegel, content: m.beweise[1]!.siegel.content } })).toEqual({ ok: false, grund: 'signatur' });
    expect(beweisPruefen(null)).toEqual({ ok: false, grund: 'form' });
    // Schnittstelle zum Vertrauensmodul: das Siegel ist ein vom Gemeldeten signiertes Ereignis (e-Tag = seine id), wie `meldung()` es verlangt
    const brief = vertrauensMeldung(b.priv, m.beweise[0]!.siegel, 'beleidigung', 1000);
    expect(brief.tags).toContainEqual(['p', a.pub]);
    expect(brief.tags).toContainEqual(['e', m.beweise[0]!.siegel.id]);
    expect(paarSchluessel(a.priv, b.pub)).toBe(paarSchluessel(b.priv, a.pub));
  });
  it('Meldung ohne Chat (z. B. aus einem Raum) wird ohne Beweise gespeichert; Obergrenze', async () => {
    const relay = await relayStarten();
    const b = await kunde(relay.url, 'Testperson Birke');
    const x = kontoAnlegen('Unbekannt');
    const r = await b.d.melden(x.pub, 'spam');
    expect(r).toMatchObject({ ok: true });
    expect(b.d.meldungen()[0]!.beweise).toEqual([]);
    for (let i = 0; i < GRENZEN.meldungenMax + 5; i++) await b.d.melden(x.pub, 'sonstiges');
    expect(b.d.meldungen().length).toBe(GRENZEN.meldungenMax);
  });
});

describe('Texte der Freunde', () => {
  it('jede Schnell-Reaktion, jeder Meldegrund und jeder Fehlergrund hat einen deutschen Text', async () => {
    const { de } = await import('../src/texte/de');
    const { REAKTIONEN, MELDE_GRUENDE } = await import('../src/freunde/typen');
    for (const r of REAKTIONEN) expect(de, r).toHaveProperty(`freunde.reaktion.${r}`);
    for (const g of MELDE_GRUENDE) expect(de, g).toHaveProperty(`freunde.melden.grund.${g}`);
    for (const g of ['selbst', 'blockiert', 'schon-freund', 'schon-gesendet', 'zu-viele', 'zu-viele-offen', 'kein-freund', 'unbekannt', 'leer', 'zu-schnell', 'unbekannte-reaktion', 'kein-konto', 'abgeschnitten', 'ungueltig', 'einladung-ungueltig']) expect(de, g).toHaveProperty(`freunde.fehler.${g}`);
  });
});
