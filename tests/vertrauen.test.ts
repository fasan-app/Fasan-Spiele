// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vertrauen (A30): Kernmodul ohne Oberfläche. Alle Schlüssel und Partien erfunden. MPL-2.0
import { describe, expect, it, vi } from 'vitest';
import { erstelle } from '../src/netz/nostr';
import {
  STANDARD, TAG, ablaufZeit, ausschnitt, baueNetz, berechne, einspruch, entlastung, leereDaten, pruefeMeldung, rechteFuer,
  teilen, zeugnisHaelfte, type Daten, type Zeugnis,
} from '../src/kern/vertrauen';
import { schwankungen } from '../src/kern/vertrauen/meldung';
import { Welt, ehrlichesNetz, person, strom, tag, T0, type Person } from './hilfen/vertrauen-welt';

vi.setConfig({ testTimeout: 120000 });

const netzUm = (w: Welt, jetzt: number, eigene = {}) => baueNetz(w.daten, jetzt, { ...STANDARD, ...eigene });
const kante = (w: Welt, a: Person, b: Person, jetzt: number): number => netzUm(w, jetzt).partien.get(a.pub < b.pub ? `${a.pub}|${b.pub}` : `${b.pub}|${a.pub}`) ?? 0;

/// Paarweise nicht verbundene Personen (unabhängige Melder).
function unabhaengige(w: Welt, ps: Person[], ausser: Person[], jetzt: number): Person[] {
  const netz = netzUm(w, jetzt);
  const r: Person[] = [];
  for (const p of ps) if (!ausser.includes(p) && r.every((q) => !netz.adj.get(q.pub)?.has(p.pub))) r.push(p);
  return r;
}
const kopie = (w: Welt): Welt => { const n = new Welt(); n.daten.zeugnisse.push(...w.daten.zeugnisse); n.daten.buergschaften.push(...w.daten.buergschaften); return n; };

describe('Zeugnisse und Kanten', () => {
  const a = person('a'), b = person('b'), c = person('c');

  it('echte, gegenseitig signierte Partie erzeugt eine Kante; Selbstkante, Doppelte und Fälschungen nicht', () => {
    const w = new Welt();
    w.partie(a, b, tag(1), 'x1');
    expect(kante(w, a, b, tag(2))).toBeGreaterThan(0);
    const nach1 = kante(w, a, b, tag(2));
    // doppelt (gleiche Partie-Kennung, nochmals eingespielt) zählt einmal
    w.daten.zeugnisse.push(w.daten.zeugnisse[0]!);
    w.daten.zeugnisse.push({ a: w.daten.zeugnisse[0]!.b, b: w.daten.zeugnisse[0]!.a });
    expect(kante(w, a, b, tag(2))).toBe(nach1);
    // Selbstkante: zwei Hälften vom selben Schlüssel
    const selbst: Zeugnis = { a: zeugnisHaelfte(a.priv, a.pub, 's', tag(1)), b: zeugnisHaelfte(a.priv, a.pub, 's', tag(1)) };
    const w2 = new Welt(); w2.daten.zeugnisse.push(selbst);
    expect(netzUm(w2, tag(2)).partien.size).toBe(0);
    // Fälschung: Signatur verändert
    const z = new Welt().partie(a, c, tag(1));
    const gefaelscht: Zeugnis = { a: { ...z.a, sig: (z.a.sig[0] === '0' ? '1' : '0') + z.a.sig.slice(1) }, b: z.b };
    const w3 = new Welt(); w3.daten.zeugnisse.push(gefaelscht);
    expect(netzUm(w3, tag(2)).partien.size).toBe(0);
    // Inhalt verändert (Zeit), Signatur und id passen nicht mehr
    const w4 = new Welt(); w4.daten.zeugnisse.push({ a: { ...z.a, created_at: z.a.created_at + 5 }, b: z.b });
    expect(netzUm(w4, tag(2)).partien.size).toBe(0);
    // Eine Seite hat nicht unterschrieben (nur die eigene Hälfte, zweimal)
    const einseitig: Zeugnis = { a: z.a, b: z.a };
    const w5 = new Welt(); w5.daten.zeugnisse.push(einseitig);
    expect(netzUm(w5, tag(2)).partien.size).toBe(0);
    // p-Tag zeigt auf eine dritte Person
    const falsch: Zeugnis = { a: zeugnisHaelfte(a.priv, c.pub, 'f', tag(1)), b: zeugnisHaelfte(b.priv, a.pub, 'f', tag(1)) };
    const w6 = new Welt(); w6.daten.zeugnisse.push(falsch);
    expect(netzUm(w6, tag(2)).partien.size).toBe(0);
    // Hälften liegen mehr als einen Tag auseinander
    const w7 = new Welt(); w7.daten.zeugnisse.push({ a: zeugnisHaelfte(a.priv, b.pub, 'g', tag(1)), b: zeugnisHaelfte(b.priv, a.pub, 'g', tag(5)) });
    expect(netzUm(w7, tag(9)).partien.size).toBe(0);
  });

  it('Wachstum je Tag ist gedeckelt: 100 Partien an einem Tag zählen wie der Tagesdeckel', () => {
    const w = new Welt(), v = new Welt();
    for (let i = 0; i < 100; i++) w.partie(a, b, tag(1) + i);
    for (let i = 0; i < STANDARD.paarProTag; i++) v.partie(a, b, tag(1) + i);
    expect(kante(w, a, b, tag(2))).toBeCloseTo(kante(v, a, b, tag(2)), 12);
    // Personendeckel: a spielt an einem Tag mit vielen verschiedenen Personen, höchstens personProTag zählen
    const x = new Welt();
    const viele = Array.from({ length: 20 }, (_, i) => person(`v${i}`));
    for (const p of viele) x.partie(a, p, tag(1) + 5);
    expect(netzUm(x, tag(2)).partien.size).toBe(STANDARD.personProTag);
    // Über mehrere Tage wächst die Kante bis zur Sättigung, nie darüber
    const y = new Welt();
    for (let d = 0; d < 30; d++) y.partie(a, b, tag(d) + 10), y.partie(a, b, tag(d) + 20);
    expect(kante(y, a, b, tag(31))).toBe(1);
  });

  it('Rückdatieren bringt nichts: mit Eingangszeit des eigenen Geräts zählt der spätere Zeitpunkt', () => {
    const w = new Welt();
    for (let d = 0; d < 40; d++) { w.partie(a, b, tag(d) + 10); w.partie(a, b, tag(d) + 20); } // 80 Partien, auf 40 Tage zurückdatiert
    const eingang = new Map<string, number>();
    for (const z of w.daten.zeugnisse) { eingang.set(z.a.id, tag(41)); eingang.set(z.b.id, tag(41)); } // alle kamen erst heute an
    const ehrlich = baueNetz({ ...w.daten, eingang }, tag(42), STANDARD).partien.get(a.pub < b.pub ? `${a.pub}|${b.pub}` : `${b.pub}|${a.pub}`) ?? 0;
    expect(kante(w, a, b, tag(42))).toBe(1); // ohne Eingangszeit: voll
    expect(ehrlich).toBeLessThan(0.6); // mit Eingangszeit: nur der Tagesdeckel von zwei Partien
  });

  it('Verfall: der Wert einer Partie halbiert sich nach der Halbwertszeit; sehr alte zählen nicht', () => {
    const w = new Welt();
    w.partie(a, b, tag(0) + 5);
    const jetzt0 = kante(w, a, b, tag(1));
    const spaeter = kante(w, a, b, tag(0) + 10 + STANDARD.halbwertPartie);
    expect(spaeter / kante(w, a, b, tag(0) + 10)).toBeCloseTo(0.5, 6);
    expect(jetzt0).toBeGreaterThan(spaeter);
    expect(kante(w, a, b, tag(0) + STANDARD.maxAlter + TAG * 2)).toBe(0);
  });

  it('Zeit läuft rückwärts oder ist ungültig: Zukunft zählt nicht, nichts bricht, alle sind neu', () => {
    const w = new Welt();
    const ps = ehrlichesNetz(w, 10, 4, 3, 30, 3);
    const vor = berechne(ps[0]!.pub, w.daten, T0 - 10 * TAG);
    for (const p of ps.slice(1)) { expect(vor.einstufung(p.pub).neu).toBe(true); expect(vor.einstufung(p.pub).vertrauen).toBe(0); }
    for (const t of [NaN, Infinity, -Infinity, -1, 0]) {
      const e = berechne(ps[0]!.pub, w.daten, t);
      for (const p of ps.slice(1)) expect(e.einstufung(p.pub).neu).toBe(true);
    }
    // Spätere Auswertung kennt mehr als frühere, aber nie Negatives
    const mitte = berechne(ps[0]!.pub, w.daten, tag(15)), ende = berechne(ps[0]!.pub, w.daten, tag(40));
    for (const p of ps) { expect(mitte.einstufung(p.pub).vertrauen).toBeGreaterThanOrEqual(0); expect(ende.einstufung(p.pub).vertrauen).toBeLessThanOrEqual(1); }
    // Meldungen aus der Zukunft zählen nicht
    const w2 = new Welt();
    w2.melde(ps[1]!, ps[2]!, tag(50));
    expect(berechne(ps[0]!.pub, w2.daten, tag(10)).einstufung(ps[2]!.pub).meldelast).toBe(0);
  });
});

describe('Netz ohne Besonderheiten und Ausreißer', () => {
  it('leeres Netz: ich selbst normal, alle anderen neu mit Vertrauen 0, volle Probezeit-Rechte', () => {
    const e = berechne(person('ich').pub, leereDaten(), tag(5));
    expect(e.einstufung(person('ich').pub)).toMatchObject({ stufe: 0, neu: false, vertrauen: 1 });
    const x = e.einstufung(person('fremd').pub);
    expect(x).toMatchObject({ stufe: 0, neu: true, vertrauen: 0 });
    expect(x.rechte).toEqual(rechteFuer(0, true));
    expect(x.rechte.freundschaftsanfrage).toBe(false);
    expect(x.rechte.buzzerGegenFremde).toBe(false);
    expect(x.rechte.raeumeMitFremden).toBe(true);
    expect(berechne(person('ich').pub, undefined, tag(5)).bekannt.size).toBe(0);
  });

  it('Zyklen, Dreiecke, Vollvernetzung: Werte endlich und in [0, 1]; Freunde zählen mehr als Fremde', () => {
    const w = new Welt();
    const ps = Array.from({ length: 6 }, (_, i) => person(`z${i}`));
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) w.freundschaft(ps[i]!, ps[j]!, 0, 3);
    const aussen = person('aussen');
    w.freundschaft(ps[5]!, aussen, 0, 3);
    const e = berechne(ps[0]!.pub, w.daten, tag(10));
    for (const p of [...ps, aussen]) { const v = e.einstufung(p.pub).vertrauen; expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    expect(e.einstufung(ps[1]!.pub).vertrauen).toBeGreaterThan(e.einstufung(aussen.pub).vertrauen);
    expect(e.einstufung(ps[1]!.pub).neu).toBe(false);
  });

  it('niemand kommt ohne Partien aus der Probezeit; wer genug echte Partien hat, schon', () => {
    const w = new Welt();
    const ich = person('ich2'), freund = person('freund'), neuling = person('neuling');
    w.freundschaft(ich, freund, 0, 4);
    w.freundschaft(freund, neuling, 5, 4);
    const e = berechne(ich.pub, w.daten, tag(12));
    expect(e.einstufung(freund.pub).neu).toBe(false);
    expect(e.einstufung(neuling.pub).neu).toBe(false); // Freund eines Freundes
    expect(e.einstufung(person('niemand').pub).neu).toBe(true);
  });
});

describe('Bürgschaft durch Einladung', () => {
  it('der Eingeladene erhält Vertrauen nur über den Bürgen; wird er gestuft, verliert der Bürge anteilig, und der Verlust verfällt', () => {
    const w = new Welt();
    const ps = ehrlichesNetz(w, 30, 8, 4, 60, 11);
    const ich = ps[0]!;
    const netz0 = netzUm(w, tag(66));
    const buerge = ps.find((p) => p !== ich && netz0.adj.get(ich.pub)?.has(p.pub))!;
    const eingeladen = person('eingeladen');
    w.buerge(buerge, eingeladen, tag(60));
    const ohne = berechne(ich.pub, w.daten, tag(66), { schritte: Infinity });
    expect(ohne.einstufung(eingeladen.pub).vertrauen).toBeGreaterThan(0);
    expect(ohne.einstufung(eingeladen.pub).vertrauen).toBeLessThan(ohne.einstufung(buerge.pub).vertrauen);
    // Viele unabhängige Melder, Eingeladener wird gestuft
    const melder = unabhaengige(w, ps, [ich, buerge], tag(66)).slice(0, 12);
    const m = kopie(w);
    for (const r of melder) m.melde(r, eingeladen, tag(65), m.beweis(eingeladen, tag(64)));
    const mit = berechne(ich.pub, m.daten, tag(66), { schritte: Infinity });
    expect(mit.einstufung(eingeladen.pub).stufe).toBeGreaterThanOrEqual(1);
    expect(mit.einstufung(buerge.pub).vertrauen).toBeLessThan(ohne.einstufung(buerge.pub).vertrauen);
    expect(mit.einstufung(buerge.pub).vertrauen).toBeGreaterThan(0.1 * ohne.einstufung(buerge.pub).vertrauen); // anteilig, nicht alles
    // Ablauf: nach Ende der Meldefrist ist der Bürge wieder bei seinem normalen Wert
    const spaet = tag(65) + STANDARD.meldeMaxAlter + 2 * TAG;
    const a = berechne(ich.pub, m.daten, spaet, { schritte: Infinity }), b = berechne(ich.pub, w.daten, spaet, { schritte: Infinity });
    expect(a.einstufung(eingeladen.pub).stufe).toBe(0);
    expect(a.einstufung(buerge.pub).vertrauen).toBeCloseTo(b.einstufung(buerge.pub).vertrauen, 9);
  });

  it('je Bürge zählen nur die neuesten buergenMax Bürgschaften', () => {
    const w = new Welt();
    const b = person('buerge');
    for (let i = 0; i < 20; i++) w.buerge(b, person(`gast${i}`), tag(i));
    expect(netzUm(w, tag(30)).buergschaften.length).toBe(STANDARD.buergenMax);
  });
});

describe('Meldungen: Beweis, Unabhängigkeit, Kosten, Fehlmeldungen, Stufen, Ablauf, Einspruch', () => {
  const basis = new Welt();
  const basisPs = ehrlichesNetz(basis, 40, 8, 4, 60, 1);
  const welt = (): { w: Welt; ps: Person[]; ich: Person } => ({ w: kopie(basis), ps: basisPs, ich: basisPs[0]! }); // Signieren einmal, dann nur Kopien
  const stufeVon = (w: Welt, ich: Person, z: Person, t: number, o = {}) => berechne(ich.pub, w.daten, t, { schritte: Infinity, ...o }).einstufung(z.pub);

  it('ohne gültigen Beweis zählt keine Meldung: fremder Beweis, falsche id, Selbstmeldung', () => {
    const { w, ps, ich } = welt();
    const taeter = ps[20]!, andere = ps[21]!;
    const melder = unabhaengige(w, ps, [ich, taeter], tag(66)).slice(0, 8);
    for (const r of melder) w.melde(r, taeter, tag(65), w.beweis(andere, tag(60))); // Beweis stammt vom Falschen
    expect(stufeVon(w, ich, taeter, tag(66)).meldelast).toBe(0);
    const bw = w.beweis(taeter, tag(60));
    const m = erstelle(melder[0]!.priv, { kind: 7472, tags: [['p', taeter.pub], ['e', 'f'.repeat(64)]], content: JSON.stringify({ art: 'x', beweis: bw }), created_at: tag(65) });
    expect(pruefeMeldung(m)).toBeNull();
    const nurId = erstelle(melder[0]!.priv, { kind: 7472, tags: [['p', taeter.pub], ['e', bw.id]], content: JSON.stringify({ art: 'x' }), created_at: tag(65) });
    expect(pruefeMeldung(nurId)).toBeNull();
    const selbst = erstelle(taeter.priv, { kind: 7472, tags: [['p', taeter.pub], ['e', bw.id]], content: JSON.stringify({ art: 'x', beweis: bw }), created_at: tag(65) });
    expect(pruefeMeldung(selbst)).toBeNull();
    const kaputt = { ...w.melde(melder[1]!, taeter, tag(65), bw), content: '{kein json' };
    expect(pruefeMeldung(kaputt)).toBeNull();
  });

  it('echte Täter mit vielen unabhängigen Meldern: gestufte Strafe, nach Ablauf wieder zurückgestuft', () => {
    const { w, ps, ich } = welt();
    const taeter = ps[20]!;
    const melder = unabhaengige(w, ps, [ich, taeter], tag(66));
    expect(melder.length).toBeGreaterThanOrEqual(10);
    const bw = w.beweis(taeter, tag(60));
    const stufen: number[] = [];
    for (const n of [1, 3, 6, 12]) {
      const x = kopie(w);
      for (const r of melder.slice(0, n)) x.melde(r, taeter, tag(65), bw);
      stufen.push(stufeVon(x, ich, taeter, tag(66)).stufe);
    }
    for (let i = 1; i < stufen.length; i++) expect(stufen[i]!).toBeGreaterThanOrEqual(stufen[i - 1]!); // mehr Melder, nie weniger Strafe
    expect(stufen[0]).toBe(0); // eine Stimme genügt nie
    expect(stufen[3]).toBeGreaterThanOrEqual(2);
    // Rückstufung ohne weiteres Zutun
    const x = kopie(w);
    for (const r of melder.slice(0, 12)) x.melde(r, taeter, tag(65), bw);
    const verlauf = [66, 80, 100, 130, 170].map((t) => stufeVon(x, ich, taeter, tag(t)).stufe);
    for (let i = 1; i < verlauf.length; i++) expect(verlauf[i]!).toBeLessThanOrEqual(verlauf[i - 1]!);
    expect(verlauf[0]).toBeGreaterThanOrEqual(2);
    expect(verlauf[verlauf.length - 1]).toBe(0);
    const ende = ablaufZeit(ich.pub, { ...x.daten, zeugnisse: x.daten.zeugnisse }, taeter.pub, tag(66), 1, { schritte: Infinity });
    expect(ende).not.toBeNull();
    expect(stufeVon(x, ich, taeter, ende!).stufe).toBe(0);
    expect(stufeVon(x, ich, taeter, ende! - TAG).stufe).toBeGreaterThanOrEqual(1);
    expect(ablaufZeit(ich.pub, x.daten, taeter.pub, tag(170), 1, { schritte: Infinity })).toBeNull();
    // Rechte nach Stufen
    expect(rechteFuer(2, false).raeumeMitFremden).toBe(false);
    expect(rechteFuer(3, false).nurFreunde).toBe(true);
    expect(rechteFuer(1, false)).toEqual(rechteFuer(0, true));
  });

  it('verbundene Melder zählen als eine Stimme', () => {
    const { w, ps, ich } = welt();
    const taeter = ps[20]!;
    const netz = netzUm(w, tag(66));
    // Eine Gruppe aus Personen, die untereinander stark verbunden sind, gegen gleich viele unabhängige
    const kandidat = ps.find((p) => p !== ich && p !== taeter && netz.adj.get(ich.pub)?.has(p.pub))!;
    const gruppe = [kandidat, ...ps.filter((p) => p !== ich && p !== taeter && p !== kandidat && (netz.partien.get(kandidat.pub < p.pub ? `${kandidat.pub}|${p.pub}` : `${p.pub}|${kandidat.pub}`) ?? 0) >= STANDARD.unabhaengig)];
    expect(gruppe.length).toBeGreaterThanOrEqual(2);
    const x = kopie(w);
    for (const r of gruppe) x.melde(r, taeter, tag(65), x.beweis(taeter, tag(60)));
    const e = stufeVon(x, ich, taeter, tag(66));
    expect(e.stimmen).toBeLessThan(gruppe.length);
    expect(e.stufe).toBe(0);
  });

  it('Meldebudget: nur meldeBudget offene Meldungen je Melder; bestätigte werden erstattet', () => {
    const { w, ps, ich } = welt();
    const netz = netzUm(w, tag(66));
    const r = ps.find((p) => p !== ich && netz.adj.get(ich.pub)?.has(p.pub))!;
    const ziele = ps.filter((p) => p !== ich && p !== r).slice(10, 14);
    const x = kopie(w);
    ziele.forEach((z, i) => x.melde(r, z, tag(62 + i), x.beweis(z, tag(60))));
    const last = (z: Person) => stufeVon(x, ich, z, tag(66)).meldelast;
    expect(last(ziele[0]!)).toBeGreaterThan(0);
    expect(last(ziele[2]!)).toBeGreaterThan(0);
    expect(last(ziele[3]!)).toBe(0); // viertes Melden ohne Erstattung zählt nicht
    // Erstes Ziel wird von vielen weiteren bestätigt: Kosten zurück, viertes zählt wieder
    const y = kopie(w);
    ziele.forEach((z, i) => y.melde(r, z, tag(62 + i), y.beweis(z, tag(60))));
    const bw = y.beweis(ziele[0]!, tag(60));
    for (const q of unabhaengige(y, ps, [ich, r, ...ziele], tag(66)).slice(0, 12)) y.melde(q, ziele[0]!, tag(63), bw);
    expect(stufeVon(y, ich, ziele[0]!, tag(66)).stufe).toBeGreaterThanOrEqual(1);
    expect(stufeVon(y, ich, ziele[3]!, tag(66)).meldelast).toBeGreaterThan(0);
  });

  it('Fehlmeldungen senken das Gewicht des Melders', () => {
    const { w, ps, ich } = welt();
    const netz = netzUm(w, tag(70));
    const taeter = ps[20]!, unschuldig = ps[25]!;
    const nahe = ps.filter((p) => p !== ich && p !== taeter && p !== unschuldig && netz.adj.get(ich.pub)?.has(p.pub));
    const r1 = nahe[0]!;
    const rest = unabhaengige(w, ps, [ich, taeter, unschuldig, r1], tag(70)).slice(0, 2);
    const a = kopie(w), b = kopie(w);
    for (const x of [a, b]) { const bw = x.beweis(taeter, tag(60)); for (const r of [r1, ...rest]) x.melde(r, taeter, tag(66), bw); }
    b.melde(r1, unschuldig, tag(10), b.beweis(unschuldig, tag(9))); // allein, nie bestätigt, Frist längst vorbei
    const la = stufeVon(a, ich, taeter, tag(70)).meldelast, lb = stufeVon(b, ich, taeter, tag(70)).meldelast;
    expect(la).toBeGreaterThan(0);
    expect(lb).toBeLessThan(la);
  });

  it('Einspruch schaltet Entlastungen frei; ohne Einspruch ändern Entlastungen nichts', () => {
    const { w, ps, ich } = welt();
    const taeter = ps[20]!;
    const leute = unabhaengige(w, ps, [ich, taeter], tag(66));
    const x = kopie(w);
    const bw = x.beweis(taeter, tag(60));
    for (const r of leute.slice(0, 6)) x.melde(r, taeter, tag(65), bw);
    const basis = stufeVon(x, ich, taeter, tag(66));
    expect(basis.stufe).toBeGreaterThanOrEqual(1);
    for (const r of leute.slice(6, 10)) x.daten.entlastungen.push(entlastung(r.priv, taeter.pub, tag(65)));
    expect(stufeVon(x, ich, taeter, tag(66)).meldelast).toBeCloseTo(basis.meldelast, 12);
    x.daten.einsprueche.push(einspruch(taeter.priv, tag(65)));
    const nach = stufeVon(x, ich, taeter, tag(66));
    expect(nach.meldelast).toBeLessThan(basis.meldelast);
    // Fremder Einspruch (nicht vom Gemeldeten) wirkt nicht
    const y = kopie(w);
    for (const r of leute.slice(0, 6)) y.melde(r, taeter, tag(65), bw);
    for (const r of leute.slice(6, 10)) y.daten.entlastungen.push(entlastung(r.priv, taeter.pub, tag(65)));
    y.daten.einsprueche.push(einspruch(leute[11]!.priv, tag(65)));
    expect(stufeVon(y, ich, taeter, tag(66)).meldelast).toBeCloseTo(basis.meldelast, 12);
  });

  it('Schwellen schwanken je Betrachter, sind aber aus dem eigenen Schlüssel fest abgeleitet', () => {
    const werte = Array.from({ length: 50 }, (_, i) => schwankungen(person(`b${i}`).pub, STANDARD));
    for (const [i, s] of werte.entries()) {
      expect(schwankungen(person(`b${i}`).pub, STANDARD)).toEqual(s);
      for (const f of s) { expect(f).toBeGreaterThanOrEqual(1 - STANDARD.schwankung); expect(f).toBeLessThanOrEqual(1 + STANDARD.schwankung); }
    }
    expect(new Set(werte.map((s) => s[0].toFixed(6))).size).toBeGreaterThan(40);
  });
});

describe('Datenschutz: nur die nötigsten Kanten', () => {
  it('teilen() gibt nur eigene Zeugnisse und eigene Bürgschaften heraus', () => {
    const w = new Welt();
    const ps = ehrlichesNetz(w, 20, 6, 2, 30, 5);
    w.buerge(ps[1]!, person('gast'), tag(10));
    w.buerge(ps[2]!, ps[3]!, tag(10));
    for (const p of ps) {
      const s = teilen(p.pub, w.daten);
      for (const z of s.zeugnisse) expect([z.a.pubkey, z.b.pubkey]).toContain(p.pub);
      for (const e of s.buergschaften) expect(e.pubkey === p.pub || e.tags.some((t) => t[1] === p.pub)).toBe(true);
    }
    expect(teilen(ps[1]!.pub, w.daten).buergschaften.length).toBe(1);
    expect(teilen(person('unbekannt').pub, w.daten).zeugnisse.length).toBe(0);
  });

  it('ausschnitt(2) = meine eigenen Kanten plus die Kanten meiner Partner; Kanten zwischen Fremden bleiben verborgen', () => {
    const w = new Welt();
    const ps = ehrlichesNetz(w, 30, 6, 2, 30, 9);
    const ich = ps[0]!;
    const eins = ausschnitt(ich.pub, w.daten, 1);
    expect(eins.zeugnisse.every((z) => z.a.pubkey === ich.pub || z.b.pubkey === ich.pub)).toBe(true);
    const zwei = ausschnitt(ich.pub, w.daten, 2);
    const partner = new Set<string>();
    for (const z of eins.zeugnisse) partner.add(z.a.pubkey === ich.pub ? z.b.pubkey : z.a.pubkey);
    const erwartet = new Set<string>();
    for (const q of [ich.pub, ...partner]) for (const z of teilen(q, w.daten).zeugnisse) erwartet.add(z.a.id);
    expect(new Set(zwei.zeugnisse.map((z) => z.a.id))).toEqual(erwartet);
    const verborgen = w.daten.zeugnisse.filter((z) => !erwartet.has(z.a.id));
    expect(verborgen.length).toBeGreaterThan(0);
    for (const z of verborgen) { expect(partner.has(z.a.pubkey) || partner.has(z.b.pubkey) || z.a.pubkey === ich.pub || z.b.pubkey === ich.pub).toBe(false); }
    // Unendliche Sichtweite lässt alles durch
    expect(ausschnitt(ich.pub, w.daten, Infinity).zeugnisse.length).toBe(w.daten.zeugnisse.length);
  });

  it('Die Berechnung mit zwei Schritten braucht nichts, was teilen() nicht liefert', () => {
    const w = new Welt();
    const ps = ehrlichesNetz(w, 25, 6, 3, 40, 2);
    const ich = ps[0]!;
    const partner = ps.filter((p) => teilen(ich.pub, w.daten).zeugnisse.some((z) => z.a.pubkey === p.pub || z.b.pubkey === p.pub));
    const gesammelt: Daten = { ...leereDaten(), zeugnisse: [...teilen(ich.pub, w.daten).zeugnisse, ...partner.flatMap((p) => teilen(p.pub, w.daten).zeugnisse)] };
    const voll = berechne(ich.pub, w.daten, tag(50)), teil = berechne(ich.pub, gesammelt, tag(50));
    for (const p of ps) expect(teil.einstufung(p.pub).vertrauen).toBeCloseTo(voll.einstufung(p.pub).vertrauen, 9);
  });
});

describe('1000 Zufallsläufe ohne Ausnahme', () => {
  // Vorrat an Ereignissen (einmal signiert), daraus je Lauf zufällige, teils kaputte Mischungen.
  const ps = Array.from({ length: 12 }, (_, i) => person(`zufall${i}`));
  const w = new Welt();
  const r0 = strom(99);
  const pick = <T>(l: T[], r: () => number): T => l[Math.floor(r() * l.length)]!;
  for (let i = 0; i < 70; i++) { const x = pick(ps, r0), y = pick(ps, r0); w.partie(x, y, tag(Math.floor(r0() * 100)) + Math.floor(r0() * 80000), i % 9 === 0 ? 'dup' : undefined); }
  for (let i = 0; i < 12; i++) w.buerge(pick(ps, r0), pick(ps, r0), tag(Math.floor(r0() * 100)));
  for (let i = 0; i < 40; i++) { const z = pick(ps, r0); w.melde(pick(ps, r0), z, tag(Math.floor(r0() * 100) + 1), i % 5 === 0 ? w.beweis(pick(ps, r0), tag(1)) : w.beweis(z, tag(0))); }
  for (let i = 0; i < 4; i++) w.daten.einsprueche.push(einspruch(pick(ps, r0).priv, tag(Math.floor(r0() * 100))));
  for (let i = 0; i < 8; i++) w.daten.entlastungen.push(entlastung(pick(ps, r0).priv, pick(ps, r0).pub, tag(Math.floor(r0() * 100))));
  // Fälschungen
  const kaputt: Zeugnis[] = w.daten.zeugnisse.slice(0, 10).map((z) => ({ a: { ...z.a, sig: 'a'.repeat(128) }, b: z.b }));
  const mehr: Daten = { ...w.daten, zeugnisse: [...w.daten.zeugnisse, ...kaputt, { a: null, b: undefined } as unknown as Zeugnis], meldungen: [...w.daten.meldungen, { id: 'x' } as never] };

  it('Werte bleiben endlich, in Grenzen und stimmen mit Wiederholung und Eingabereihenfolge überein', () => {
    const r = strom(1234);
    for (let lauf = 0; lauf < 1000; lauf++) {
      const teil = <T>(l: readonly T[]): T[] => l.filter(() => r() < 0.6);
      const d: Daten = { zeugnisse: teil(mehr.zeugnisse), buergschaften: teil(mehr.buergschaften), meldungen: teil(mehr.meldungen), einsprueche: teil(mehr.einsprueche), entlastungen: teil(mehr.entlastungen) };
      const ich = pick(ps, r).pub;
      const t = T0 + Math.floor((r() * 260 - 30) * TAG); // auch vor allen Ereignissen
      const schritte = r() < 0.5 ? 2 : Infinity;
      const e = berechne(ich, d, t, { schritte });
      for (const k of [...e.bekannt.keys(), ...ps.map((p) => p.pub)]) {
        const x = e.einstufung(k);
        expect(Number.isFinite(x.vertrauen) && x.vertrauen >= 0 && x.vertrauen <= 1).toBe(true);
        expect(Number.isFinite(x.meldelast) && x.meldelast >= 0).toBe(true);
        expect([0, 1, 2, 3]).toContain(x.stufe);
        if (k === ich) expect(x).toMatchObject({ stufe: 0, neu: false });
      }
      if (lauf % 10 === 0) {
        const gemischt: Daten = { zeugnisse: [...d.zeugnisse].reverse(), buergschaften: [...d.buergschaften].reverse(), meldungen: [...d.meldungen].reverse(), einsprueche: [...d.einsprueche].reverse(), entlastungen: [...d.entlastungen].reverse() };
        const e2 = berechne(ich, gemischt, t, { schritte });
        for (const p of ps) { expect(e2.einstufung(p.pub).stufe).toBe(e.einstufung(p.pub).stufe); expect(e2.einstufung(p.pub).vertrauen).toBeCloseTo(e.einstufung(p.pub).vertrauen, 9); }
      }
    }
  }, 120000);
});
