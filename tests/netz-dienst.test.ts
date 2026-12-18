// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Raumliste und Dienst für die Oberfläche, gegen ein lokales Relay (127.0.0.1). Nur erfundene Daten. MPL-2.0
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { FluechtigerTresor, IdbTresor, KONTO_SIEGEL, kontoEreignisLesen, kontoWiederherstellen } from '../src/konto/konto';
import { erstelle, tagWert } from '../src/netz/nostr';
import { konversationsSchluessel, nip44Verschluesseln } from '../src/netz/verschluesselung';
import { Raumliste } from '../src/konto/raeume';
import { NetzAusnahme, NetzDienst } from '../src/netz/dienst';
import { einladungsLink, neuerRaum } from '../src/netz/raum';
import type { Ablage } from '../src/netz/partie';
import { vierRegeln, type VierZustand } from '../src/spiele/vier/regeln';
import { rennenRegeln } from './hilfen/wuerfelrennen';
import { TestRelay, bis } from './hilfen/relay';

class MapAblage implements Ablage {
  m = new Map<string, unknown>();
  async lesen<T>(k: string) { return structuredClone(this.m.get(k)) as T | undefined; }
  async schreiben(k: string, v: unknown) { this.m.set(k, structuredClone(v)); }
}
const RO = { pause: 20, hoechstePause: 200, okFrist: 2000, verbindeFrist: 500 };
const aufraeumen: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const f of aufraeumen.splice(0).reverse()) await f(); });

function dienst(relay: string, t: { konto?: FluechtigerTresor; raeume?: FluechtigerTresor } = {}) {
  const kontoTresor = t.konto ?? new FluechtigerTresor(), raumTresor = t.raeume ?? new FluechtigerTresor();
  const d = new NetzDienst({ kontoTresor, raumTresor, ablage: new MapAblage(), relays: [relay], relayOptionen: RO, takt: 40, abgleichFrist: 1500 });
  aufraeumen.push(() => d.beenden());
  return { d, kontoTresor, raumTresor };
}

describe('Raumliste', () => {
  it('verschlüsselt im Tresor; hinzufügen, beitreten per Link, aktualisieren, verlassen', async () => {
    const t = new IdbTresor('raeume-test');
    const l = new Raumliste(t);
    const r1 = neuerRaum('vier', ['ws://127.0.0.1:1']);
    await l.hinzufuegen(r1, { stufe: 2 });
    const b = await l.beitreten(einladungsLink(neuerRaum('testrennen', ['ws://127.0.0.1:1'])));
    expect('eintrag' in b).toBe(true);
    expect(await l.beitreten('kaputt!')).toEqual({ problem: 'ungueltig' });
    await l.aktualisieren(r1.tag, { mitspieler: ['Testperson Buche'], stand: { laenge: 3, vorbei: false, amZugIch: true } });
    const liste = await l.auflisten();
    expect(liste.map((r) => r.spiel)).toEqual(['testrennen', 'vier']); // neueste zuerst
    expect(liste[1]).toMatchObject({ tag: r1.tag, optionen: { stufe: 2 }, mitspieler: ['Testperson Buche'], stand: { laenge: 3 } });
    // neu geladen: alles da; im Rohspeicher nichts lesbar
    const l2 = new Raumliste(new IdbTresor('raeume-test'));
    expect((await l2.auflisten()).map((r) => r.tag)).toEqual(liste.map((r) => r.tag));
    const roh = await new Promise<unknown[]>((res) => { const r = indexedDB.open('fasan-spiele-tresor', 1); r.onsuccess = () => { const g = r.result.transaction('t').objectStore('t').getAll(); g.onsuccess = () => res(g.result); }; });
    const text = roh.map((x) => (x && typeof x === 'object' && 'daten' in x ? new TextDecoder('latin1').decode((x as { daten: ArrayBuffer }).daten) : '')).join('');
    expect(text).not.toContain('Buche');
    expect(text).not.toContain(r1.tag);
    expect(await l2.verlassen(r1.tag)).toBe(true);
    expect(await l2.verlassen(r1.tag)).toBe(false);
    expect((await l2.auflisten()).map((r) => r.spiel)).toEqual(['testrennen']);
    expect((await l2.kontoInhalt('N', 0, false)).entfernt).toHaveLength(1);
  });
});

describe('Dienst', () => {
  it('Konto: Status, Anlegen (nie überschreiben), Wörter, Profil, falsche Wörter, fremdes Konto', async () => {
    const relay = await new TestRelay().starten(); aufraeumen.push(() => relay.stoppen());
    const { d } = dienst(relay.url);
    expect(await d.kontoStatus()).toEqual({ angemeldet: false });
    await expect(d.raumErstellen('vier')).rejects.toBeInstanceOf(NetzAusnahme);
    const a = await d.kontoAnlegen('Testperson Amsel', 1);
    if (!a.ok) throw new Error();
    expect(a.woerter.split(' ')).toHaveLength(12);
    expect(await d.kontoAnlegen('Zweites')).toEqual({ ok: false, grund: 'vorhanden' });
    expect(await d.woerter()).toBe(a.woerter);
    await d.profilSetzen('Testperson Ahorn', 3);
    expect(await d.kontoStatus()).toMatchObject({ angemeldet: true, name: 'Testperson Ahorn', farbe: 3, hatWoerter: true });
    expect(await d.wiederherstellen('leader monkey')).toEqual({ ok: false, grund: 'woerter-ungueltig' });
    expect(await d.wiederherstellen('leader monkey parrot ring guide accident before fence cannon height naive bean')).toEqual({ ok: false, grund: 'vorhanden' });
    // Konto-Ereignis auf dem Relay: nur Chiffretext
    expect(relay.gespeichert.some((e) => e.kind === 30078)).toBe(true);
    expect(JSON.stringify(relay.gesehen)).not.toContain('Ahorn');
  });

  it('zwei Personen: Raum erstellen, beitreten, ganze Partie Vier; Raumliste kennt Namen und Stand', async () => {
    const relay = await new TestRelay().starten(); aufraeumen.push(() => relay.stoppen());
    const A = dienst(relay.url), B = dienst(relay.url);
    await A.d.kontoAnlegen('Testperson Amsel', 0);
    await B.d.kontoAnlegen('Testperson Buche', 1);
    const { link, tag } = await A.d.raumErstellen('vier');
    expect(link).toContain('#/raum/');
    expect(await A.d.link(tag)).toBe(link);
    expect(await B.d.beitreten('nichts')).toEqual({ ok: false, grund: 'ungueltig' });
    expect(await B.d.beitreten(link)).toEqual({ ok: true, tag, spiel: 'vier' });
    await expect(B.d.partie(tag, rennenRegeln)).rejects.toMatchObject({ code: 'falsches-spiel' });
    await expect(B.d.partie('0'.repeat(32), vierRegeln)).rejects.toMatchObject({ code: 'unbekannter-raum' });
    const pa = await A.d.partie<VierZustand, number>(tag, vierRegeln);
    const pb = await B.d.partie<VierZustand, number>(tag, vierRegeln);
    expect(await A.d.partie(tag, vierRegeln)).toBeTruthy(); // zweimal öffnen: dieselbe Partie
    await bis(() => pa.anwesende().length === 2 && pb.anwesende().length === 2, 3000, 'Anwesenheit');
    await bis(() => pa.aktuell.abgeglichen && pb.aktuell.abgeglichen);
    expect(await pa.bereit(true)).toBe(true);
    expect(await pb.bereit(true)).toBe(true);
    await bis(() => pa.aktuell.mitglieder.every((m) => m.bereit), 2000, 'bereit');
    const s = await pb.neuePartie();
    expect(s.ok).toBe(true);
    await bis(() => pa.aktuell.laenge === 0 && !!pa.aktuell.kopf && !!pb.aktuell.kopf);
    let gesehen = 0;
    const weg = pb.beobachten(() => gesehen++);
    for (let i = 0; i < 50 && !pa.aktuell.ende; i++) {
      const st = pa.aktuell;
      const wer = st.amZug === pa.aktuell.ich ? pa : pb;
      const zuege = vierRegeln.zuege(st.zustand!);
      expect(await wer.zug(zuege[i % zuege.length]!)).toEqual({ ok: true });
      await bis(() => pa.aktuell.laenge === st.laenge + 1 && pb.aktuell.laenge === st.laenge + 1, 3000, `Zug ${st.laenge}`);
    }
    weg();
    expect(gesehen).toBeGreaterThan(5);
    expect(pa.aktuell.ende).not.toBeNull();
    expect(pb.aktuell.ende).toEqual(pa.aktuell.ende);
    await new Promise((r) => setTimeout(r, 20));
    const ra = (await A.d.raeume())[0]!;
    expect(ra).toMatchObject({ tag, spiel: 'vier', mitspieler: ['Testperson Buche'], stand: { vorbei: true } });
    expect('schluessel' in ra).toBe(false);
    // Profiländerung erreicht die anderen in der Partie
    await A.d.profilSetzen('Testperson Ahorn', 2);
    await bis(() => pb.aktuell.mitglieder.some((m) => m.name === 'Testperson Ahorn'), 2000, 'neuer Name');
  });

  it('Stufe 1: eigenes Konto-Ereignis in alter Form (NIP-44) wird beim Abgleich versiegelt ersetzt', async () => {
    const relay = await new TestRelay().starten(); aufraeumen.push(() => relay.stoppen());
    const handy = dienst(relay.url);
    const a = await handy.d.kontoAnlegen('Testperson Eibe', 1);
    if (!a.ok) throw new Error();
    const r1 = await handy.d.raumErstellen('vier');
    const eigen = () => relay.gespeichert.find((e) => tagWert(e, 't') === 'fasan-spiele:konto')!;
    await bis(() => !!eigen());
    const neu = eigen();
    expect(neu.content.startsWith(KONTO_SIEGEL)).toBe(true);
    // so lag es bisher auf den Relays: derselbe Inhalt, NIP-44 an sich selbst
    const k = kontoWiederherstellen(a.woerter, 'x');
    const klar = kontoEreignisLesen(k, neu)!.inhalt;
    const alt = erstelle(k.priv, { kind: neu.kind, tags: neu.tags, content: nip44Verschluesseln(JSON.stringify(klar), konversationsSchluessel(k.priv, k.pub)), created_at: neu.created_at - 1 });
    relay.gespeichert[relay.gespeichert.indexOf(neu)] = alt;
    expect(eigen().content.startsWith(KONTO_SIEGEL)).toBe(false);
    await handy.d.kontoAbgleichen();
    await bis(() => eigen().content.startsWith(KONTO_SIEGEL));
    expect(kontoEreignisLesen(k, eigen())!.inhalt.raeume.map((r) => r.schluessel)).toHaveLength(1);
    expect((await handy.d.raeume()).map((r) => r.tag)).toEqual([r1.tag]);
  });

  it('weiteres Gerät mit denselben Wörtern findet Räume und Namen; Verlassen wirkt auf allen Geräten', async () => {
    const relay = await new TestRelay().starten(); aufraeumen.push(() => relay.stoppen());
    const handy = dienst(relay.url);
    const a = await handy.d.kontoAnlegen('Testperson Amsel', 4);
    if (!a.ok) throw new Error();
    const r1 = await handy.d.raumErstellen('vier');
    const r2 = await handy.d.raumErstellen('testrennen', { ziel: 15 });
    const rechner = dienst(relay.url);
    expect(await rechner.d.wiederherstellen(`1. ${a.woerter.toUpperCase()}`)).toEqual({ ok: true, raeume: 2 });
    expect(await rechner.d.kontoStatus()).toMatchObject({ name: 'Testperson Amsel', farbe: 4 });
    expect((await rechner.d.raeume()).map((r) => r.tag).sort()).toEqual([r1.tag, r2.tag].sort());
    // der Rechner spielt im Raum mit (gleicher Raum-Schlüssel wie das Handy)
    const p1 = await handy.d.partie(r1.tag, vierRegeln), p2 = await rechner.d.partie(r1.tag, vierRegeln);
    expect(p1.aktuell.ich).toBe(p2.aktuell.ich);
    // Verlassen auf dem Rechner → das Handy übernimmt es beim nächsten Abgleich
    expect(await rechner.d.verlassen(r2.tag)).toBe(true);
    expect(await handy.d.kontoAbgleichen()).toBe(1);
    expect((await handy.d.raeume()).map((r) => r.tag)).toEqual([r1.tag]);
    // Namensänderung auf dem Handy erreicht den Rechner
    await handy.d.profilSetzen('Testperson Ahorn', 5);
    await rechner.d.kontoAbgleichen();
    expect(await rechner.d.kontoStatus()).toMatchObject({ name: 'Testperson Ahorn', farbe: 5 });
    // Relay sieht keine Raumschlüssel, keine Namen
    const roh = JSON.stringify(relay.gesehen);
    expect(roh).not.toContain('Ahorn');
    expect(roh).not.toContain('Amsel');
  });
});
