// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Online-Partien gegen ein lokales Relay (127.0.0.1): ganze Partien Vier in einer Reihe und Würfelrennen mit
// 2–4 Teilnehmern, Neuladen mitten in der Partie, gelöschter Speicher, zwei eigene Geräte ziehen gleichzeitig, Uhr ±1 Tag,
// Relay vergisst Ereignisse, Relay erst später erreichbar, Schummelversuche. Nur erfundene Namen. MPL-2.0
import { afterEach, describe, expect, it } from 'vitest';
import { summe } from '../src/kern/hash';
import { Strom } from '../src/kern/zufall';
import { Zugkette } from '../src/kern/zugkette';
import { kontoAnlegen, type Konto } from '../src/konto/konto';
import { erstelle, RelayPool } from '../src/netz/nostr';
import { OnlinePartie, KIND_RAUM, type Ablage } from '../src/netz/partie';
import { einladungLesen, einladungsLink, neuerRaum, raumAad, raumPaar, type Raum } from '../src/netz/raum';
import { jsonAuffuellen, versiegeln } from '../src/netz/verschluesselung';
import { vierRegeln, type VierZustand } from '../src/spiele/vier/regeln';
import { TestRelay, bis, warte } from './hilfen/relay';
import { rennenRegeln, type RennenZug, type RennenZustand } from './hilfen/wuerfelrennen';
import { regeln as radRegeln, konsonantenOffen, type S as RadS, type Z as RadZ } from '../src/spiele/gluecksrad/regeln';

class MapAblage implements Ablage {
  m = new Map<string, unknown>();
  async lesen<T>(k: string) { return structuredClone(this.m.get(k)) as T | undefined; }
  async schreiben(k: string, v: unknown) { this.m.set(k, structuredClone(v)); }
}

const aufraeumen: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const f of aufraeumen.splice(0).reverse()) await f(); });

const RO = { pause: 20, hoechstePause: 200, okFrist: 2000, verbindeFrist: 500 };

function geraet<S, Z>(raum: Raum, konto: Konto, regeln: Parameters<typeof neu<S, Z>>[2], ablage = new MapAblage(), extra: { takt?: number; uhr?: () => number; app?: number } = {}) {
  return neu(raum, konto, regeln, ablage, extra);
}
function neu<S, Z>(raum: Raum, konto: Konto, regeln: import('../src/kern/regeln').Regeln<S, Z>, ablage: MapAblage, extra: { takt?: number; uhr?: () => number; app?: number }) {
  const p = new OnlinePartie<S, Z>({ raum, konto, regeln, ablage, relayOptionen: RO, takt: extra.takt ?? 0, uhr: extra.uhr, app: extra.app });
  aufraeumen.push(() => p.schliessen());
  return { p, ablage };
}

/// Alle Geräte sehen dieselbe Kette derselben Partie.
const einig = (ps: OnlinePartie<unknown, unknown>[], laenge?: number) => () => {
  const a = ps[0]!.aktuell;
  return ps.every((p) => p.aktuell.partie === a.partie && p.aktuell.laenge === a.laenge && summe(p.aktuell.zustand) === summe(a.zustand)) && (laenge === undefined || a.laenge === laenge);
};

describe('Online-Partie', () => {
  it('Vier in einer Reihe: ganze Partie, Einladung per Link, Neuladen, zwei eigene Geräte ziehen gleichzeitig; Relay sieht nichts Lesbares', async () => {
    const relay = await new TestRelay().starten();
    aufraeumen.push(() => relay.stoppen());
    const anna = kontoAnlegen('Testperson Amsel', 1), ben = kontoAnlegen('Testperson Buche', 2);
    const raum = neuerRaum('vier', [relay.url]);
    const link = einladungsLink(raum);
    const gelesen = einladungLesen(link);
    if (!('raum' in gelesen)) throw new Error('Link unlesbar');
    expect(gelesen.raum.tag).toBe(raum.tag);

    const a = geraet<VierZustand, number>(raum, anna, vierRegeln);
    const a2 = geraet<VierZustand, number>(gelesen.raum, anna, vierRegeln); // zweites Gerät von Anna
    let b = geraet<VierZustand, number>(gelesen.raum, ben, vierRegeln);
    expect(a.p.ich.pub).toBe(a2.p.ich.pub);
    expect(a.p.ich.pub).not.toBe(anna.pub); // Relays sehen nie den Kontoschlüssel
    await bis(() => [a, a2, b].every((x) => x.p.aktuell.abgeglichen), 3000, 'Abgleich');
    await bis(() => [a, a2, b].every((x) => x.p.aktuell.mitglieder.length === 2 && x.p.aktuell.mitglieder.every((m) => m.name)), 3000, 'Begrüßung');
    expect(b.p.aktuell.mitglieder.find((m) => !m.ich)!.name).toBe('Testperson Amsel');
    expect(b.p.aktuell.mitglieder.find((m) => !m.ich)!.konto).toBe(anna.pub);

    expect((await b.p.zug(3)).ok).toBe(false); // noch keine Partie
    const start = await a.p.neuePartie({}, [a.p.ich.pub, b.p.ich.pub]);
    expect(start.ok).toBe(true);
    const alle = () => [a.p, a2.p, b.p] as OnlinePartie<unknown, unknown>[];
    await bis(einig(alle(), 0), 3000, 'Partie bei allen');
    expect(a.p.aktuell.kopf).toEqual(b.p.aktuell.kopf);

    const st = new Strom(new Uint8Array(32).fill(9));
    let neugeladen = false, gleichzeitig = false;
    for (let schritt = 0; schritt < 60 && !a.p.aktuell.ende; schritt++) {
      const s = a.p.aktuell;
      const zuege = vierRegeln.zuege(s.zustand!);
      if (s.laenge >= 4 && !neugeladen) {
        // Ben lädt neu: Stand kommt sofort aus der Ablage (vor dem Relay), dann läuft es weiter
        neugeladen = true;
        await b.p.schliessen();
        b = geraet<VierZustand, number>(gelesen.raum, ben, vierRegeln, b.ablage);
        await b.p.geladen();
        await warte(0);
        expect(b.p.aktuell.laenge).toBe(s.laenge);
        expect(b.p.aktuell.abgeglichen).toBe(false);
        expect((await b.p.zug(zuege[0]!)).ok).toBe(false); // vor dem Abgleich schreibt niemand
        await bis(() => b.p.aktuell.abgeglichen);
      }
      if (s.amZug === a.p.ich.pub && s.laenge >= 2 && !gleichzeitig && zuege.length > 1) {
        // Annas Handy und Rechner ziehen gleichzeitig verschieden
        gleichzeitig = true;
        const [r1, r2] = await Promise.all([a.p.zug(zuege[0]!), a2.p.zug(zuege[1]!)]);
        expect(r1.ok && r2.ok).toBe(true);
        await bis(einig(alle(), s.laenge + 1), 3000, 'Gabel gelöst');
        expect(a.p.aktuell.verworfen).toHaveLength(1);
        expect(a2.p.aktuell.verworfen).toEqual(a.p.aktuell.verworfen);
        continue;
      }
      const wer = s.amZug === a.p.ich.pub ? (schritt % 2 ? a2.p : a.p) : b.p;
      const r = await wer.zug(zuege[st.zahl(zuege.length)]!);
      expect(r).toEqual({ ok: true });
      await bis(einig(alle(), s.laenge + 1), 3000, `Zug ${s.laenge}`);
    }
    expect(neugeladen && gleichzeitig).toBe(true);
    expect(a.p.aktuell.ende).not.toBeNull();
    expect(b.p.aktuell.ende).toEqual(a.p.aktuell.ende);
    // nach dem Ende: kein Zug mehr
    expect((await b.p.zug(0)).ok).toBe(false);

    // Was das Relay sieht: kind 4078/20078, Raumkennung, Raum-Schlüssel, Zeit, Chiffretext. Keine Namen, Kontoschlüssel, Spiel, Züge.
    const roh = JSON.stringify(relay.gesehen);
    for (const geheim of ['Amsel', 'Buche', anna.pub, ben.pub, '"vier"', 'glied', 'hallo', raum.tag + '/1']) expect(roh).not.toContain(geheim);
    expect(new Set(relay.gesehen.map((e) => e.kind))).toEqual(new Set([KIND_RAUM]));
    expect(KIND_RAUM).toBe(4078);
    expect(new Set(relay.gesehen.map((e) => e.pubkey))).toEqual(new Set([a.p.ich.pub, b.p.ich.pub]));
    // Laden = Nachrechnen: Bens Ablage allein (Relay nicht erreichbar) ergibt dieselbe Partie
    await b.p.sichern();
    const ende = a.p.aktuell;
    const offline = new OnlinePartie<VierZustand, number>({ raum: neuerRaum('vier', ['ws://127.0.0.1:9']), konto: ben, regeln: vierRegeln, ablage: b.ablage, relayOptionen: RO, takt: 0 });
    aufraeumen.push(() => offline.schliessen());
    // andere Raumkennung → nichts; gleicher Raum → alles
    await offline.geladen(); await warte(0);
    expect(offline.aktuell.laenge).toBe(0);
    const offline2 = new OnlinePartie<VierZustand, number>({ raum: { ...gelesen.raum, relays: ['ws://127.0.0.1:9'] }, konto: ben, regeln: vierRegeln, ablage: b.ablage, relayOptionen: RO, takt: 0 });
    aufraeumen.push(() => offline2.schliessen());
    await offline2.geladen(); await warte(0);
    expect(offline2.aktuell.laenge).toBe(ende.laenge);
    expect(offline2.aktuell.ende).toEqual(ende.ende);
    expect(offline2.aktuell.abgeglichen).toBe(false);
    // die Ablage enthält nur Chiffretext
    const abgelegt = JSON.stringify([...b.ablage.m.values()]);
    expect(abgelegt).not.toContain('Amsel');
    expect(abgelegt).not.toContain(anna.pub);
  });

  it('Würfelrennen zu viert mit Commit-Reveal: gelöschter Speicher, Uhr +1 Tag, Anwesenheit und Bereit', async () => {
    const relay = await new TestRelay().starten();
    aufraeumen.push(() => relay.stoppen());
    const raum = neuerRaum('testrennen', [relay.url]);
    const konten = ['Testperson Amsel', 'Testperson Buche', 'Testperson Clematis', 'Testperson Distel'].map((n, i) => kontoAnlegen(n, i));
    const tag = 86400;
    const g = konten.map((k, i) => geraet<RennenZustand, RennenZug>(raum, k, rennenRegeln, new MapAblage(), { takt: 40, uhr: i === 3 ? () => Math.floor(Date.now() / 1000) + tag : undefined }));
    await bis(() => g.every((x) => x.p.aktuell.abgeglichen && x.p.aktuell.mitglieder.length === 4), 4000, 'alle da');
    await bis(() => g.every((x) => x.p.aktuell.mitglieder.every((m) => m.anwesend)), 2000, 'Anwesenheit');
    for (const x of g) expect(await x.p.bereitSetzen(true)).toBe(true);
    await bis(() => g.every((x) => x.p.aktuell.mitglieder.every((m) => m.bereit)), 2000, 'alle bereit');
    const start = await g[2]!.p.neuePartie();
    expect(start.ok).toBe(true);
    let ps = () => g.map((x) => x.p) as OnlinePartie<unknown, unknown>[];
    await bis(einig(ps(), 0), 3000, 'Start');
    expect(g[0]!.p.aktuell.spieler).toHaveLength(4);
    expect((await g[0]!.p.neuePartie()).ok).toBe(false); // läuft noch

    let geloescht = false;
    for (let schritt = 0; schritt < 200 && !g[0]!.p.aktuell.ende; schritt++) {
      const s = g[0]!.p.aktuell;
      if (s.laenge === 7 && !geloescht) {
        // Clematis löscht den Browserspeicher: alles kommt vom Relay zurück, dann würfelt sie weiter mit
        geloescht = true;
        await g[2]!.p.schliessen();
        g[2] = geraet<RennenZustand, RennenZug>(raum, konten[2]!, rennenRegeln, new MapAblage(), { takt: 40 });
        await bis(() => g[2]!.p.aktuell.abgeglichen && g[2]!.p.aktuell.laenge === 7, 3000, 'wiederhergestellt');
        ps = () => g.map((x) => x.p) as OnlinePartie<unknown, unknown>[];
      }
      const wer = g.find((x) => x.p.ich.pub === s.amZug)!;
      const z: RennenZug = schritt % 5 === 4 ? { t: 'aussetzen' } : { t: 'wuerfeln', augen: 0 };
      expect(await wer.p.zug(z)).toEqual({ ok: true });
      if (z.t === 'wuerfeln') expect((await wer.p.zug(z)).ok).toBe(false); // zweimal würfeln geht nicht: Wurf läuft
      await bis(einig(ps(), s.laenge + 1), 4000, `Schritt ${s.laenge}`);
    }
    const ende = g[0]!.p.aktuell;
    expect(ende.ende).not.toBeNull();
    expect(geloescht).toBe(true);
    for (const x of g) expect(x.p.aktuell.ende).toEqual(ende.ende);
    // jeder Wurf ist eine Augenzahl 1–6 aus dem gemeinsamen Samen
    expect(ende.zustand).toBeTruthy();
    const pos = (ende.zustand as RennenZustand).pos;
    expect(Math.max(...pos)).toBeGreaterThanOrEqual(15);
    const roh = JSON.stringify(relay.gesehen);
    for (const k of konten) { expect(roh).not.toContain(k.pub); expect(roh).not.toContain(k.name); }
    expect(relay.gespeichert.some((e) => e.kind === 20078)).toBe(false); // Anwesenheit nie gespeichert
  });

  it('Glücksrad zu dritt online: Rad-Feld aus dem gemeinsamen Zufall, ganze Partie', async () => {
    const relay = await new TestRelay().starten();
    aufraeumen.push(() => relay.stoppen());
    const raum = neuerRaum('gluecksrad', [relay.url]);
    const g = ['Testperson Amsel', 'Testperson Buche', 'Testperson Clematis'].map((n) => geraet<RadS, RadZ>(raum, kontoAnlegen(n), radRegeln));
    const ps = g.map((x) => x.p) as OnlinePartie<unknown, unknown>[];
    await bis(() => g.every((x) => x.p.aktuell.abgeglichen && x.p.aktuell.mitglieder.length === 3), 4000, 'alle da');
    const start = await g[0]!.p.neuePartie({ raetsel: [{ kategorie: 'Test', text: 'Kölner Dom' }], regelsatz: { bonus: 'aus' } }, g.map((x) => x.p.ich.pub));
    expect(start.ok).toBe(true);
    await bis(einig(ps, 0), 3000, 'Start');
    let drehungen = 0, extradreh = 0;
    for (let schritt = 0; schritt < 300 && !g[0]!.p.aktuell.ende; schritt++) {
      const st = g[0]!.p.aktuell, s = st.zustand as RadS;
      const wer = g.find((x) => x.p.ich.pub === st.amZug)!;
      // Extradreh-Jeton (Standard seit A28): kommt nur, wenn das gemeinsame Rad den Jeton traf; abwechselnd einsetzen und verzichten
      const z: RadZ = s.phase === 'extradreh' ? { t: extradreh++ % 2 ? 'extradreh-nein' : 'extradreh-ja' }
        : s.phase === 'rundenende' ? { t: 'weiter' } : s.phase === 'buchstabe' ? { t: 'konsonant', b: konsonantenOffen(s)[0]! }
        : konsonantenOffen(s).length ? { t: 'drehen', feld: 7 } : { t: 'loesen', text: 'Kölner Dom' };
      if (z.t === 'drehen') drehungen++;
      expect(await wer.p.zug(z)).toEqual({ ok: true });
      await bis(einig(ps, st.laenge + 1), 4000, `Schritt ${st.laenge}`);
    }
    expect(g[0]!.p.aktuell.ende).not.toBeNull();
    expect(drehungen).toBeGreaterThan(0);
    for (const x of g) expect(x.p.aktuell.ende).toEqual(g[0]!.p.aktuell.ende);
  });

  it('Relay vergisst Ereignisse: Geräte reichen nach, ein neues Gerät bekommt trotzdem alles', async () => {
    const relay = await new TestRelay().starten();
    aufraeumen.push(() => relay.stoppen());
    const raum = neuerRaum('vier', [relay.url]);
    const anna = kontoAnlegen('Testperson Amsel'), ben = kontoAnlegen('Testperson Buche');
    const a = geraet<VierZustand, number>(raum, anna, vierRegeln), b = geraet<VierZustand, number>(raum, ben, vierRegeln);
    await bis(() => a.p.aktuell.abgeglichen && b.p.aktuell.abgeglichen && a.p.aktuell.mitglieder.length === 2);
    await a.p.neuePartie({}, [a.p.ich.pub, b.p.ich.pub]);
    await bis(einig([a.p, b.p] as OnlinePartie<unknown, unknown>[], 0));
    for (let i = 0; i < 4; i++) {
      const s = a.p.aktuell;
      await (s.amZug === a.p.ich.pub ? a.p : b.p).zug(i);
      await bis(einig([a.p, b.p] as OnlinePartie<unknown, unknown>[], i + 1));
    }
    relay.vergessen(() => true); // alles weg (Bereinigung, Neustart ohne Daten)
    relay.kappen(); // Geräte verbinden neu und reichen beim EOSE nach
    await bis(() => relay.gespeichert.length >= 7, 3000, 'nachgereicht');
    const a3 = geraet<VierZustand, number>(raum, anna, vierRegeln); // drittes Gerät, leerer Speicher
    await bis(() => a3.p.aktuell.abgeglichen && a3.p.aktuell.laenge === 4, 3000, 'drittes Gerät');
  });

  it('Relay erst später erreichbar: kein Schreiben vorher, danach normal', async () => {
    const r0 = await new TestRelay().starten();
    const port = r0.port, url = r0.url;
    await r0.stoppen();
    const raum = neuerRaum('vier', [url]);
    const a = geraet<VierZustand, number>(raum, kontoAnlegen('Testperson Amsel'), vierRegeln);
    await warte(150);
    expect(a.p.aktuell.abgeglichen).toBe(false);
    expect((await a.p.neuePartie()).ok).toBe(false);
    const relay = await new TestRelay().starten(port);
    aufraeumen.push(() => relay.stoppen());
    await bis(() => a.p.aktuell.abgeglichen, 4000, 'abgeglichen nach Start des Relays');
    await bis(() => relay.gespeichert.length === 1); // die Begrüßung
  });

  it('Schummeln und Fremde: fremder Absender, gewählte Augenzahl, falscher Schlüssel, älteres App-Version', async () => {
    const relay = await new TestRelay().starten();
    aufraeumen.push(() => relay.stoppen());
    const raum = neuerRaum('testrennen', [relay.url]);
    const anna = kontoAnlegen('Testperson Amsel'), ben = kontoAnlegen('Testperson Buche');
    const a = geraet<RennenZustand, RennenZug>(raum, anna, rennenRegeln), b = geraet<RennenZustand, RennenZug>(raum, ben, rennenRegeln);
    await bis(() => a.p.aktuell.abgeglichen && b.p.aktuell.abgeglichen && a.p.aktuell.mitglieder.length === 2);
    await a.p.neuePartie({}, [a.p.ich.pub, b.p.ich.pub]);
    await bis(einig([a.p, b.p] as OnlinePartie<unknown, unknown>[], 0));
    const s = a.p.aktuell;
    const amZug = s.amZug!, andere = s.kopf!.spieler.find((x) => x !== amZug)!;
    const roller = amZug === a.p.ich.pub ? anna : ben, gegner = roller === anna ? ben : anna;
    const pool = new RelayPool([relay.url], RO);
    aufraeumen.push(() => pool.schliessen());
    const schicke = (priv: string, pub: string, m: unknown, r: Raum = raum) =>
      pool.senden(erstelle(priv, { kind: KIND_RAUM, tags: [['t', raum.tag]], content: versiegeln(jsonAuffuellen(JSON.stringify(m)), r.inhalt, raumAad(r, pub)) }));
    const kopfSumme = new Zugkette(s.kopf!, rennenRegeln).kopfSumme;
    // 1) der Spieler am Zug setzt sich eine 6 ein, ohne Festlegen/Aufdecken
    const rp = raumPaar(roller.priv, raum);
    await schicke(rp.priv, rp.pub, { v: 1, typ: 'zug', glied: { partie: s.partie, nr: 0, vor: kopfSumme, von: amZug, zug: { t: 'wuerfeln', augen: 6 } } });
    // 2) der Gegner gibt sich als Spieler am Zug aus (signiert mit eigenem Raum-Schlüssel)
    const gp = raumPaar(gegner.priv, raum);
    await schicke(gp.priv, gp.pub, { v: 1, typ: 'zug', glied: { partie: s.partie, nr: 0, vor: kopfSumme, von: amZug, zug: { t: 'aussetzen' } } });
    // 3) Fremder ohne Raumschlüssel (anderer Schlüssel, gleiche Kennung)
    const fremd = kontoAnlegen();
    const fp = raumPaar(fremd.priv, raum);
    await schicke(fp.priv, fp.pub, { v: 1, typ: 'zug', glied: { partie: s.partie, nr: 0, vor: kopfSumme, von: fp.pub, zug: { t: 'aussetzen' } } }, neuerRaum('x', [relay.url]));
    await warte(150);
    expect(a.p.aktuell.laenge).toBe(0);
    expect(b.p.aktuell.laenge).toBe(0);
    // ehrlicher Wurf geht durch
    const wer = amZug === a.p.ich.pub ? a.p : b.p;
    await wer.zug({ t: 'wuerfeln', augen: 0 });
    await bis(einig([a.p, b.p] as OnlinePartie<unknown, unknown>[], 1), 3000, 'ehrlicher Wurf');
    expect(andere).toBeTruthy();
    // 4) Gerät mit zu alter App liest, schreibt aber nicht
    const alt = geraet<RennenZustand, RennenZug>(raum, ben, rennenRegeln, new MapAblage(), { app: 0 });
    await bis(() => alt.p.aktuell.abgeglichen && alt.p.aktuell.laenge === 1);
    const kopfMit = alt.p.aktuell.kopf!;
    expect(kopfMit.mindestApp).toBe(1);
    expect(await alt.p.zug({ t: 'aussetzen' })).toEqual({ ok: false, grund: 'app-zu-alt' });
  });
});
