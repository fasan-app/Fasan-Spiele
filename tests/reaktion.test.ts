// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Tests für kern/reaktion.ts (zeitkritische Spiele, A29). Nur erfundene Daten, kein Netz, kein Relay:
// Laufzeiten werden im Test nachgebildet (Stern über ein Relay: Einweg-Laufzeit zwischen i und j = a_i + a_j, daher gilt die
// Dreiecksungleichung wie bei echten Wegen über ein gemeinsames Relay). MPL-2.0
import { schnorr } from '@noble/curves/secp256k1.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { describe, expect, it, vi } from 'vitest';
import {
  DruckRunde, Laufzeiten, Reaktionsuhr, STANDARD, StartRunde, druckFestlegung, formOk, fruehMelden, klammer, mad, median, pubVon,
  signalSenden, signalZeitOk, signalgeberAusgleich, signaturOk, startAufdeckung, startFestlegung, startVerzoegerung, unterschreibe,
  zeitAufdecken, zufallHex, type Beobachtung, type Druck, type Signiert,
} from '../src/kern/reaktion';

vi.setConfig({ testTimeout: 120_000 });

const neuerSchluessel = (): string => bytesToHex(schnorr.utils.randomSecretKey());

/// Kleiner, wiederholbarer Zufall für die Simulation (mulberry32).
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

describe('Hilfen', () => {
  it('Median und MAD', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(mad([1, 2, 3, 4, 100])).toBe(1);
    expect(() => median([])).toThrow();
  });
  it('Klammer: nie kleiner als Abstand minus Toleranz', () => {
    expect(klammer(120, 400, 100)).toBe(300);
    expect(klammer(350, 400, 100)).toBe(350);
    expect(klammer(120, -50, 100)).toBe(120);
  });
});

describe('Reaktionsuhr', () => {
  it('misst ab „sichtbar“, nur der erste Druck zählt', () => {
    let t = 1000;
    const u = new Reaktionsuhr(() => t);
    u.sichtbar(); t += 253.04;
    expect(u.druck()).toEqual({ art: 'zeit', zeitMs: 253 });
    expect(u.druck()).toBeNull();
  });
  it('Druck vor „sichtbar“ ist Frühdruck und schließt weitere Drücke aus', () => {
    const u = new Reaktionsuhr(() => 5);
    expect(u.druck()).toEqual({ art: 'frueh' });
    u.sichtbar();
    expect(u.druck()).toBeNull();
  });
  it('Sperrzeit aus der letzten Runde: frühe Drücke zählen nicht, später gilt wieder', () => {
    let t = 0;
    const u = new Reaktionsuhr(() => t, 2000);
    u.sichtbar(); t = 500;
    expect(u.druck()).toEqual({ art: 'gesperrt' });
    t = 2600;
    expect(u.druck()).toEqual({ art: 'zeit', zeitMs: 2600 });
  });
});

describe('Laufzeiten', () => {
  it('Echo zählt einmal, nur vom richtigen Gegenüber', () => {
    const l = new Laufzeiten();
    l.pingSenden('a', 'n1', 100);
    expect(l.echoErhalten('b', 'n1', 150)).toBe(false);
    expect(l.echoErhalten('a', 'n1', 160)).toBe(true);
    expect(l.echoErhalten('a', 'n1', 170)).toBe(false); // Wiederholung
    expect(l.echoErhalten('a', 'unbekannt', 170)).toBe(false);
    expect(l.rtt('a')).toBe(60);
    expect(l.einweg('a')).toBe(30);
  });
  it('Toleranz: Median der Proben, begrenzt; ohne Messung die Obergrenze', () => {
    const l = new Laufzeiten();
    expect(l.toleranz('x', 150)).toBe(150);
    for (const r of [40, 50, 60, 5000, 55]) l.probe('x', r);
    expect(l.rtt('x')).toBe(55);
    expect(l.toleranz('x', 150)).toBe(55);
    l.probe('y', 900);
    expect(l.toleranz('y', 150)).toBe(150);
  });
  it('unsinnige Proben werden ignoriert', () => {
    const l = new Laufzeiten();
    for (const r of [-1, NaN, Infinity, 20000]) expect(l.probe('x', r)).toBe(false);
    expect(l.rtt('x')).toBeNull();
  });
  it('Signalgeber-Ausgleich: Median der Einweg-Laufzeiten', () => {
    const l = new Laufzeiten();
    l.probe('a', 40); l.probe('b', 100); l.probe('c', 160);
    expect(signalgeberAusgleich(l, ['a', 'b', 'c'])).toBe(50);
    expect(signalgeberAusgleich(l, ['z'])).toBe(0);
  });
});

describe('Datensätze: Signatur und Form', () => {
  const priv = neuerSchluessel();
  const zus = 'raum/partie/1';
  it('echte Signatur gilt, jede Änderung bricht sie', () => {
    const d = druckFestlegung(priv, zus, 250, zufallHex());
    expect(formOk(d)).toBe(true);
    expect(signaturOk(d)).toBe(true);
    expect(signaturOk({ ...d, zus: 'raum/partie/2' })).toBe(false);
    expect(signaturOk({ ...d, fp: '0'.repeat(64) })).toBe(false);
  });
  it('gefälschte Signatur: fremder Schlüssel, ausgetauschter Absender, Müll', () => {
    const d = druckFestlegung(priv, zus, 250, zufallHex());
    const fremd = druckFestlegung(neuerSchluessel(), zus, 250, zufallHex());
    expect(signaturOk({ ...d, sig: fremd.sig })).toBe(false);
    expect(signaturOk({ ...d, von: fremd.von })).toBe(false);
    expect(signaturOk({ ...d, sig: '0'.repeat(128) })).toBe(false);
    expect(formOk({ ...d, sig: 'zz' })).toBe(false);
  });
  it('Form: Zusatzfelder, fehlende Felder, falsche Typen, nicht endliche Zahlen', () => {
    const z = zeitAufdecken(priv, zus, 250, zufallHex());
    expect(formOk(z)).toBe(true);
    expect(formOk({ ...z, extra: 1 })).toBe(false);
    expect(formOk({ ...z, zeitMs: NaN })).toBe(false);
    expect(formOk({ ...z, zeitMs: '250' })).toBe(false);
    const { salz: _s, ...ohne } = z;
    expect(formOk(ohne)).toBe(false);
    expect(formOk({ ...z, art: 'x' })).toBe(false);
    for (const x of [null, 1, 'a', [], {}]) expect(formOk(x)).toBe(false);
  });
});

// ---- Start ----

interface Sp { priv: string; pub: string; beitrag: string; geheim: string }
const spieler = (n: number): Sp[] => Array.from({ length: n }, () => { const priv = neuerSchluessel(); return { priv, pub: pubVon(priv), beitrag: zufallHex(), geheim: zufallHex() }; });

function startAlle(zus: string, sp: Sp[], opt: { ohneAuf?: string[]; reihenfolge?: (a: unknown[]) => unknown[] } = {}): StartRunde {
  const r = new StartRunde(zus, sp.map((s) => s.pub));
  const fest = sp.map((s) => startFestlegung(s.priv, zus, s.beitrag, s.geheim));
  const auf = sp.filter((s) => !opt.ohneAuf?.includes(s.pub)).map((s) => startAufdeckung(s.priv, zus, s.beitrag));
  const alle = (opt.reihenfolge ?? ((a) => a))([...fest, ...auf]);
  alle.forEach((x, i) => expect(r.annehmen(x, 100 + i).ok).toBe(true));
  return r;
}

describe('Start: gemeinsamer Zufall, Signalgeber, Signal', () => {
  const zus = 'raum/partie/1';
  it('Samen und Signalgeber sind auf allen Geräten gleich, egal in welcher Reihenfolge die Datensätze eintreffen', () => {
    const sp = spieler(4);
    const a = startAlle(zus, sp);
    const rnd = prng(7);
    const b = startAlle(zus, sp, { reihenfolge: (x) => x.slice().sort(() => rnd() - 0.5) });
    expect(b.abschluss().samenHex).toBe(a.abschluss().samenHex);
    expect(b.signalgeber(0)).toBe(a.signalgeber(0));
    expect(b.signalgeber(1)).toBe(a.signalgeber(1));
    expect(a.abschluss().gueltig).toHaveLength(4);
  });
  it('Aufdeckung vor der Festlegung (Reihenfolgetausch) ist erlaubt und wird beim Abschluss geprüft', () => {
    const sp = spieler(3);
    const r = new StartRunde(zus, sp.map((s) => s.pub));
    for (const s of sp) r.annehmen(startAufdeckung(s.priv, zus, s.beitrag), 1);
    for (const s of sp) r.annehmen(startFestlegung(s.priv, zus, s.beitrag, s.geheim), 2);
    expect(r.abschluss().gueltig).toHaveLength(3);
  });
  it('Aufdeckung, die nicht zur Festlegung passt, wird abgelehnt', () => {
    const sp = spieler(3);
    const r = new StartRunde(zus, sp.map((s) => s.pub));
    r.annehmen(startFestlegung(sp[0]!.priv, zus, sp[0]!.beitrag, sp[0]!.geheim), 1);
    expect(r.annehmen(startAufdeckung(sp[0]!.priv, zus, zufallHex()), 2)).toEqual({ ok: false, grund: 'passt-nicht' });
  });
  it('fehlende Aufdeckung: ausgeschlossen mit Sperrzeit, Samen entsteht ohne ihn', () => {
    const sp = spieler(4);
    const r = startAlle(zus, sp, { ohneAuf: [sp[2]!.pub] });
    const e = r.abschluss();
    expect(e.gueltig).not.toContain(sp[2]!.pub);
    expect(e.ausgeschlossen).toEqual([{ von: sp[2]!.pub, grund: 'kein-aufdecken' }]);
    expect(e.sperren[sp[2]!.pub]).toBe(STANDARD.sperrMs);
  });
  it('Duplikate sind harmlos, Widerspruch (zwei verschiedene Festlegungen) schließt aus', () => {
    const sp = spieler(3);
    const r = new StartRunde(zus, sp.map((s) => s.pub));
    const f = startFestlegung(sp[0]!.priv, zus, sp[0]!.beitrag, sp[0]!.geheim);
    expect(r.annehmen(f, 1)).toEqual({ ok: true, neu: true });
    expect(r.annehmen(f, 2)).toEqual({ ok: true, neu: false });
    expect(r.annehmen(startFestlegung(sp[0]!.priv, zus, zufallHex(), zufallHex()), 3)).toEqual({ ok: false, grund: 'widerspruch' });
    for (const s of sp.slice(1)) r.annehmen(startFestlegung(s.priv, zus, s.beitrag, s.geheim), 4);
    for (const s of sp) r.annehmen(startAufdeckung(s.priv, zus, s.beitrag), 5);
    const e = r.abschluss();
    expect(e.ausgeschlossen).toEqual([{ von: sp[0]!.pub, grund: 'widerspruch' }]);
    expect(e.sperren[sp[0]!.pub]).toBe(2 * STANDARD.sperrMs);
  });
  it('Wiederholung aus anderer Runde, Fremde, falsche Art werden abgelehnt', () => {
    const sp = spieler(3);
    const r = new StartRunde(zus, sp.map((s) => s.pub));
    expect(r.annehmen(startFestlegung(sp[0]!.priv, 'raum/partie/0', sp[0]!.beitrag, sp[0]!.geheim), 1)).toEqual({ ok: false, grund: 'fremde-runde' });
    const fremd = spieler(1)[0]!;
    expect(r.annehmen(startFestlegung(fremd.priv, zus, fremd.beitrag, fremd.geheim), 1)).toEqual({ ok: false, grund: 'kein-teilnehmer' });
    expect(r.annehmen(druckFestlegung(sp[0]!.priv, zus, 200, zufallHex()), 1)).toEqual({ ok: false, grund: 'falsche-art' });
    expect(r.annehmen({ art: 'start' }, 1)).toEqual({ ok: false, grund: 'form' });
    const f = startFestlegung(sp[0]!.priv, zus, sp[0]!.beitrag, sp[0]!.geheim);
    expect(r.annehmen({ ...f, fpBeitrag: '1'.repeat(64) }, 1)).toEqual({ ok: false, grund: 'signatur' });
  });
  it('zu wenige gültige Spieler: kein Signalgeber', () => {
    const sp = spieler(3);
    const r = startAlle(zus, sp, { ohneAuf: [sp[0]!.pub, sp[1]!.pub] });
    expect(r.signalgeber(0)).toBeNull();
  });
  it('Signal: nur vom richtigen Signalgeber, mit passendem Geheimnis; Wartezeit im Bereich und nicht vorab berechenbar', () => {
    const sp = spieler(4);
    const r = startAlle(zus, sp);
    const sg = sp.find((s) => s.pub === r.signalgeber(0))!;
    const andere = sp.find((s) => s !== sg)!;
    expect(r.signalPruefen(signalSenden(andere.priv, zus, andere.geheim, 0))).toEqual({ ok: false, grund: 'falscher-signalgeber' });
    expect(r.signalPruefen(signalSenden(sg.priv, zus, zufallHex(), 0))).toEqual({ ok: false, grund: 'passt-nicht' });
    const ok = r.signalPruefen(signalSenden(sg.priv, zus, sg.geheim, 0));
    if (!ok.ok) throw new Error(ok.grund);
    expect(ok.verzoegerungMs).toBeGreaterThanOrEqual(STANDARD.startVonMs);
    expect(ok.verzoegerungMs).toBeLessThanOrEqual(STANDARD.startBisMs);
    // ohne das Geheimnis des Signalgebers ist die Wartezeit nicht bestimmt: mit anderem Geheimnis kommt eine andere heraus
    const anders = new Set(Array.from({ length: 20 }, () => startVerzoegerung(r.abschluss().samenHex, zufallHex())));
    expect(anders.size).toBeGreaterThan(10);
    expect(startVerzoegerung(r.abschluss().samenHex, sg.geheim)).toBe(ok.verzoegerungMs);
  });
  it('Ausfall des Signalgebers: nächster Versuch bestimmt einen anderen oder denselben deterministisch', () => {
    const sp = spieler(5);
    const a = startAlle(zus, sp), b = startAlle(zus, sp);
    for (let v = 0; v < 6; v++) expect(a.signalgeber(v)).toBe(b.signalgeber(v));
  });
  it('Wartezeit gleichverteilt (grob) über den Bereich', () => {
    const k = new Array(4).fill(0) as number[];
    const s = zufallHex();
    for (let i = 0; i < 2000; i++) k[Math.min(3, Math.floor((startVerzoegerung(s, zufallHex()) - 2000) / 1000))]!++;
    for (const x of k) expect(x).toBeGreaterThan(400);
  });
  it('Signal zu früh nach der Startmarke fällt auf', () => {
    expect(signalZeitOk(1000, 4000, 3000, 50)).toBe(true);
    expect(signalZeitOk(1000, 2500, 3000, 50)).toBe(false);
  });
});

// ---- Druckrunde: von Hand ----

interface Mini { sp: Sp; r: number; salz: string }
/// Runde aus Sicht eines Geräts; alle Geräte gleich schnell verbunden (Abstand = Reaktionszeit + feste Laufzeit).
function miniRunde(zeiten: number[], o: { claim?: (i: number) => number; beob?: boolean; ohneAufdecken?: number[] } = {}) {
  const sp = spieler(zeiten.length);
  const zus = 'raum/partie/9';
  const runde = new DruckRunde(zus, sp.map((s) => s.pub), 1000);
  const l = new Laufzeiten();
  const m: Mini[] = sp.map((s, i) => ({ sp: s, r: zeiten[i]!, salz: zufallHex() }));
  m.forEach((x, i) => {
    const claim = o.claim ? o.claim(i) : x.r;
    runde.annehmen(druckFestlegung(x.sp.priv, zus, claim, x.salz), 1000 + x.r + 20);
  });
  m.forEach((x, i) => { if (!o.ohneAufdecken?.includes(i)) runde.annehmen(zeitAufdecken(x.sp.priv, zus, o.claim ? o.claim(i) : x.r, x.salz), 5000); });
  return { runde, m, sp, zus, l };
}

describe('Druckrunde: Fenster, Sieger, Gleichstand', () => {
  it('Sieger = kleinste Zeit; Rangfolge sortiert', () => {
    const { runde, sp } = miniRunde([300, 220, 260]);
    const e = runde.ergebnis();
    expect(e.sieger).toBe(sp[1]!.pub);
    expect(e.rangfolge.map((r) => r.zeitMs)).toEqual([220, 260, 300]);
    expect(e.ausgeschlossen).toEqual([]);
  });
  it('Annahmefenster: 1,5 s nach dem ersten Eingang; später ist zu spät und gewinnt nie', () => {
    const { runde, sp } = miniRunde([300, 2000, 3000]);
    const e = runde.ergebnis();
    expect(e.rangfolge.map((r) => r.von)).toEqual([sp[0]!.pub]);
    expect(e.ausgeschlossen.map((x) => x.grund).sort()).toEqual(['zu-spaet', 'zu-spaet']);
    expect(e.sieger).toBe(sp[0]!.pub);
  });
  it('Fenster beginnt nie vor dem Signal: ein Druck davor startet es nicht früher', () => {
    const sp = spieler(2);
    const zus = 'z';
    const r = new DruckRunde(zus, sp.map((s) => s.pub), 1000);
    const s0 = zufallHex(), s1 = zufallHex();
    r.annehmen(druckFestlegung(sp[0]!.priv, zus, 400, s0), 900); // kam „vor“ dem Signal an (Laufzeitversatz)
    r.annehmen(druckFestlegung(sp[1]!.priv, zus, 300, s1), 2400);
    r.annehmen(zeitAufdecken(sp[0]!.priv, zus, 400, s0), 3000);
    r.annehmen(zeitAufdecken(sp[1]!.priv, zus, 300, s1), 3000);
    expect(r.ergebnis().rangfolge).toHaveLength(2); // Fenster 1000–2500
  });
  it('Gleichstand: deterministisch, unabhängig von der Reihenfolge der Annahme, anderes Salz kann anders entscheiden', () => {
    const sp = spieler(4);
    const zus = 'gl';
    const salze = sp.map(() => zufallHex());
    const druecke = sp.map((s, i) => druckFestlegung(s.priv, zus, 250, salze[i]!));
    const zeiten = sp.map((s, i) => zeitAufdecken(s.priv, zus, 250, salze[i]!));
    const baue = (ord: number[], salz?: string) => {
      const r = new DruckRunde(zus, sp.map((s) => s.pub), 0, { gleichstandSalz: salz });
      for (const i of ord) r.annehmen(druecke[i], 300 + i);
      for (const i of ord) r.annehmen(zeiten[i], 900);
      return r.ergebnis();
    };
    const a = baue([0, 1, 2, 3]), b = baue([3, 2, 1, 0]);
    expect(a.sieger).toBe(b.sieger);
    expect(a.pruefsumme).toBe(b.pruefsumme);
    const sieger = new Set(Array.from({ length: 40 }, () => baue([0, 1, 2, 3], zufallHex()).sieger));
    expect(sieger.size).toBeGreaterThan(1); // der Zufall im Salz verteilt Gleichstände gerecht
  });
  it('Zeiten unter 100 ms werden abgelehnt (genau 100 gilt)', () => {
    const sp = spieler(3);
    const zus = 'u';
    const runde = new DruckRunde(zus, sp.map((s) => s.pub), 0);
    const salz = sp.map(() => zufallHex());
    const t = [99.9, 100, 250];
    sp.forEach((s, i) => runde.annehmen(druckFestlegung(s.priv, zus, t[i]!, salz[i]!), 400));
    expect(runde.annehmen(zeitAufdecken(sp[0]!.priv, zus, 99.9, salz[0]!), 500)).toEqual({ ok: false, grund: 'unmoeglich' });
    expect(runde.annehmen(zeitAufdecken(sp[1]!.priv, zus, 100, salz[1]!), 500).ok).toBe(true);
    runde.annehmen(zeitAufdecken(sp[2]!.priv, zus, 250, salz[2]!), 500);
    const e = runde.ergebnis();
    expect(e.ausgeschlossen).toEqual([{ von: sp[0]!.pub, grund: 'unmoeglich' }]);
    expect(e.sieger).toBe(sp[1]!.pub);
  });
  it('Festlegung gilt: nachträglich andere Zeit passt nicht und wird abgelehnt', () => {
    const sp = spieler(2);
    const zus = 'f';
    const runde = new DruckRunde(zus, sp.map((s) => s.pub), 0);
    const salz = zufallHex();
    runde.annehmen(druckFestlegung(sp[0]!.priv, zus, 300, salz), 400);
    expect(runde.annehmen(zeitAufdecken(sp[0]!.priv, zus, 200, salz), 500)).toEqual({ ok: false, grund: 'passt-nicht' });
    expect(runde.annehmen(zeitAufdecken(sp[0]!.priv, zus, 300, zufallHex()), 500)).toEqual({ ok: false, grund: 'passt-nicht' });
    expect(runde.ergebnis().ausgeschlossen).toEqual([{ von: sp[0]!.pub, grund: 'kein-aufdecken' }]);
  });
  it('kopierter Fingerabdruck eines anderen lässt sich nie aufdecken', () => {
    const sp = spieler(2);
    const zus = 'k';
    const runde = new DruckRunde(zus, sp.map((s) => s.pub), 0);
    const salz = zufallHex();
    const opfer = druckFestlegung(sp[0]!.priv, zus, 300, salz);
    const kopie = unterschreibe<Druck>(sp[1]!.priv, { art: 'druck', zus, fp: opfer.fp });
    runde.annehmen(opfer, 400);
    runde.annehmen(kopie, 401);
    expect(runde.annehmen(zeitAufdecken(sp[1]!.priv, zus, 300, salz), 900)).toEqual({ ok: false, grund: 'passt-nicht' });
    runde.annehmen(zeitAufdecken(sp[0]!.priv, zus, 300, salz), 900);
    const e = runde.ergebnis();
    expect(e.sieger).toBe(sp[0]!.pub);
    expect(e.ausgeschlossen).toEqual([{ von: sp[1]!.pub, grund: 'kein-aufdecken' }]);
  });
  it('Wiederholung (Replay) desselben Drucks: Doppel ändert nichts, spätere Ankunft verbessert nichts', () => {
    const sp = spieler(2);
    const zus = 'r';
    const runde = new DruckRunde(zus, sp.map((s) => s.pub), 0);
    const d = druckFestlegung(sp[0]!.priv, zus, 300, zufallHex());
    expect(runde.annehmen(d, 400)).toEqual({ ok: true, neu: true });
    const vorher = runde.beobachtungen(sp[1]!.priv, new Laufzeiten())[0]!.abstandMs;
    expect(runde.annehmen(d, 9999)).toEqual({ ok: true, neu: false });
    expect(runde.beobachtungen(sp[1]!.priv, new Laufzeiten())[0]!.abstandMs).toBe(vorher);
  });
  it('Druck aus alter Runde wird abgelehnt', () => {
    const sp = spieler(2);
    const runde = new DruckRunde('neu', sp.map((s) => s.pub), 0);
    expect(runde.annehmen(druckFestlegung(sp[0]!.priv, 'alt', 300, zufallHex()), 10)).toEqual({ ok: false, grund: 'fremde-runde' });
  });
  it('Reihenfolgetausch: Aufdeckung vor Druck ergibt dasselbe Ergebnis', () => {
    const sp = spieler(3);
    const zus = 'rt';
    const salz = sp.map(() => zufallHex());
    const t = [310, 250, 280];
    const druecke = sp.map((s, i) => druckFestlegung(s.priv, zus, t[i]!, salz[i]!));
    const zeiten = sp.map((s, i) => zeitAufdecken(s.priv, zus, t[i]!, salz[i]!));
    const a = new DruckRunde(zus, sp.map((s) => s.pub), 0), b = new DruckRunde(zus, sp.map((s) => s.pub), 0);
    druecke.forEach((d, i) => a.annehmen(d, 300 + i)); zeiten.forEach((z) => a.annehmen(z, 900));
    zeiten.forEach((z) => b.annehmen(z, 100)); druecke.forEach((d, i) => b.annehmen(d, 300 + i));
    expect(b.ergebnis().pruefsumme).toBe(a.ergebnis().pruefsumme);
    expect(b.ergebnis().sieger).toBe(sp[1]!.pub);
  });
  it('fehlende Aufdeckung: ausgeschlossen, Sperrzeit, gewinnt nie', () => {
    const { runde, sp } = miniRunde([200, 300, 350], { ohneAufdecken: [0] });
    const e = runde.ergebnis();
    expect(e.sieger).toBe(sp[1]!.pub);
    expect(e.ausgeschlossen).toEqual([{ von: sp[0]!.pub, grund: 'kein-aufdecken' }]);
    expect(e.sperren[sp[0]!.pub]).toBe(STANDARD.sperrMs);
  });
  it('Frühdruck: offene Meldung schließt aus und sperrt; auch negative Zeit zählt', () => {
    const sp = spieler(3);
    const zus = 'fr';
    const runde = new DruckRunde(zus, sp.map((s) => s.pub), 0);
    runde.annehmen(fruehMelden(sp[0]!.priv, zus), 100);
    const s1 = zufallHex(), s2 = zufallHex();
    runde.annehmen(druckFestlegung(sp[1]!.priv, zus, -1, s1), 300);
    runde.annehmen(druckFestlegung(sp[2]!.priv, zus, 400, s2), 300);
    runde.annehmen(zeitAufdecken(sp[1]!.priv, zus, -1, s1), 900);
    runde.annehmen(zeitAufdecken(sp[2]!.priv, zus, 400, s2), 900);
    const e = runde.ergebnis();
    expect(e.sieger).toBe(sp[2]!.pub);
    expect(e.ausgeschlossen.map((x) => x.grund).sort()).toEqual(['frueh', 'frueh']);
    expect(e.sperren[sp[0]!.pub]).toBe(STANDARD.sperrMs);
    expect(e.sperren[sp[1]!.pub]).toBe(STANDARD.sperrMs);
  });
  it('Sperrzeit der Vorrunde: Zeit darunter wird abgelehnt', () => {
    const sp = spieler(2);
    const zus = 'sp';
    const runde = new DruckRunde(zus, sp.map((s) => s.pub), 0, { vorherSperre: { [sp[0]!.pub]: 2000 } });
    const salz = zufallHex();
    runde.annehmen(druckFestlegung(sp[0]!.priv, zus, 300, salz), 400);
    expect(runde.annehmen(zeitAufdecken(sp[0]!.priv, zus, 300, salz), 500)).toEqual({ ok: false, grund: 'gesperrt' });
    expect(runde.ergebnis().sieger).toBeNull();
  });
  it('Widerspruch beim Druck (zwei Festlegungen) schließt aus', () => {
    const sp = spieler(2);
    const zus = 'w';
    const runde = new DruckRunde(zus, sp.map((s) => s.pub), 0);
    runde.annehmen(druckFestlegung(sp[0]!.priv, zus, 300, zufallHex()), 400);
    expect(runde.annehmen(druckFestlegung(sp[0]!.priv, zus, 250, zufallHex()), 410)).toEqual({ ok: false, grund: 'widerspruch' });
    expect(runde.ergebnis().ausgeschlossen).toEqual([{ von: sp[0]!.pub, grund: 'widerspruch' }]);
  });
  it('niemand drückt: kein Sieger, keine Strafe', () => {
    const sp = spieler(3);
    const e = new DruckRunde('x', sp.map((s) => s.pub), 0).ergebnis();
    expect(e).toMatchObject({ sieger: null, rangfolge: [], ausgeschlossen: [], sperren: {} });
  });
});

// ---- Simulation ----

interface Welt {
  n: number;
  sp: Sp[];
  a: number[]; // Zugangslaufzeit je Gerät (ms), Einweg d(i,j) = a_i + a_j, d(i,i) = 0
  r: number[]; // wahre Reaktionszeit
  cheater: Set<number>;
  sg: number;
}
const d = (w: Welt, i: number, j: number): number => (i === j ? 0 : w.a[i]! + w.a[j]!);

function weltBauen(rnd: () => number, n: number, anzahlBetrueger: number, sp?: Sp[]): Welt {
  const s = sp ?? spieler(n);
  const cheater = new Set<number>();
  while (cheater.size < anzahlBetrueger) cheater.add(Math.floor(rnd() * n));
  // Einweg-Laufzeit zwischen zwei Geräten liegt zwischen 20 und 300 ms: a ∈ [10, 150]
  return { n, sp: s, a: s.map(() => 10 + rnd() * 140), r: s.map(() => 180 + rnd() * 320), cheater, sg: Math.floor(rnd() * n) };
}

/// Spielt die Runde: jedes Gerät sieht Signal und Drücke zu seinen Zeiten, misst Laufzeiten (Ping, mit Jitter), schickt Beobachtungen.
/// Auswertung auf Gerät `ev`. Betrüger melden immer 100 ms (kleinste erlaubte Zeit) und täuschen im Echo die Obergrenze vor.
function runde(w: Welt, rnd: () => number, o: { ev?: number; jitter?: number; schnell?: boolean; grenze?: number } = {}) {
  const grenze = o.grenze ?? STANDARD.obergrenzeMs;
  const zus = `sim/${Math.floor(rnd() * 1e9)}`;
  const ev = o.ev ?? 0;
  const jit = o.jitter ?? 0;
  const pubs = w.sp.map((s) => s.pub);
  const gesehen = w.sp.map((_, p) => d(w, w.sg, p)); // Signal sichtbar bei p
  const druckZeit = w.sp.map((_, p) => gesehen[p]! + w.r[p]!); // Zeitpunkt des Drucks bei p
  const gemeldet = w.sp.map((_, p) => (w.cheater.has(p) ? 100 : w.r[p]!));
  const salz = w.sp.map(() => zufallHex());
  const druecke = w.sp.map((s, p) => druckFestlegung(s.priv, zus, gemeldet[p]!, salz[p]!));
  const lauf = w.sp.map((_, j) => {
    const l = new Laufzeiten();
    for (let p = 0; p < w.n; p++) if (p !== j) for (let k = 0; k < 5; k++) l.probe(pubs[p]!, 2 * d(w, j, p) + (rnd() - 0.5) * 2 * jit);
    return l;
  });
  // Beobachtungen aller Geräte
  const beobs: Signiert<Beobachtung>[] = [];
  const ger = (j: number) => new DruckRunde(zus, pubs, gesehen[j]!, { obergrenzeMs: grenze });
  const evRunde = ger(ev);
  for (let j = 0; j < w.n; j++) {
    const rj = j === ev ? evRunde : ger(j);
    const reihe = w.sp.map((_, p) => p).sort((x, y) => druckZeit[x]! + d(w, x, j) - (druckZeit[y]! + d(w, y, j)));
    if (o.schnell && j !== ev) {
      for (const p of reihe) if (p !== j) beobs.push(unterschreibe<Beobachtung>(w.sp[j]!.priv, { art: 'beob', zus, ueber: pubs[p]!, abstandMs: Math.round((druckZeit[p]! + d(w, p, j) - gesehen[j]!) * 10) / 10, toleranzMs: lauf[j]!.toleranz(pubs[p]!, grenze) }));
      continue;
    }
    for (const p of reihe) rj.annehmen(druecke[p], druckZeit[p]! + d(w, p, j));
    beobs.push(...rj.beobachtungen(w.sp[j]!.priv, lauf[j]!)); // auch die eigenen: jedes Gerät zählt seine Beobachtungen mit
  }
  for (const b of beobs) evRunde.annehmen(b, 0);
  for (let p = 0; p < w.n; p++) evRunde.annehmen(zeitAufdecken(w.sp[p]!.priv, zus, gemeldet[p]!, salz[p]!), 5000);
  return { e: evRunde.ergebnis(), evRunde, lauf, zus, pubs, grenze };
}

describe('Simulation: Klammer gegen Betrüger, Fairness für Ehrliche', () => {
  it('Betrüger (meldet 100 ms) gewinnt durch die Klammer höchstens die Toleranz (Obergrenze) gegenüber seiner wahren Zeit', () => {
    const rnd = prng(42);
    let gepruft = 0;
    for (let i = 0; i < 40; i++) {
      const w = weltBauen(rnd, 3 + Math.floor(rnd() * 6), 1);
      const c = [...w.cheater][0]!;
      const { e } = runde(w, rnd, { ev: Math.floor(rnd() * w.n), schnell: true });
      const rang = e.rangfolge.find((x) => x.von === w.sp[c]!.pub);
      if (!rang) continue;
      // höchste Toleranz, die ein Beobachter für ihn hätte: Umlaufzeit, begrenzt
      const tolMax = STANDARD.obergrenzeMs;
      const gewinn = w.r[c]! - rang.zeitMs;
      expect(gewinn).toBeLessThanOrEqual(tolMax + 0.2);
      expect(rang.zeitMs).toBeGreaterThanOrEqual(w.r[c]! - STANDARD.obergrenzeMs - 0.2);
      gepruft++;
    }
    expect(gepruft).toBeGreaterThan(30);
  }, 120_000);
  it('Gewinn eines Betrügers ist nie größer als die größte Beobachter-Toleranz (auch mit Jitter bis +-3 ms plus 2·Jitter)', () => {
    const rnd = prng(43);
    for (let i = 0; i < 30; i++) {
      const w = weltBauen(rnd, 4 + Math.floor(rnd() * 5), 1);
      const c = [...w.cheater][0]!;
      const jit = 3;
      const { e, lauf, pubs } = runde(w, rnd, { jitter: jit, schnell: true });
      const rang = e.rangfolge.find((x) => x.von === w.sp[c]!.pub);
      if (!rang) continue;
      const tols = lauf.map((l, j) => (j === c ? 0 : l.toleranz(pubs[c]!, STANDARD.obergrenzeMs)));
      expect(w.r[c]! - rang.zeitMs).toBeLessThanOrEqual(Math.max(...tols) + 2 * jit + 0.2);
    }
  });
  it('mehrere Betrüger, auch einer als Signalgeber: Gewinn bleibt je Betrüger unter der Obergrenze', () => {
    const rnd = prng(44);
    for (let i = 0; i < 25; i++) {
      const w = weltBauen(rnd, 6, 2);
      const { e } = runde(w, rnd, { ev: [...w.cheater][0], schnell: true });
      for (const c of w.cheater) {
        const rang = e.rangfolge.find((x) => x.von === w.sp[c]!.pub);
        if (rang) expect(w.r[c]! - rang.zeitMs).toBeLessThanOrEqual(STANDARD.obergrenzeMs + 0.2);
      }
    }
  });
  it('Betrüger mit langsamer Leitung: Toleranz bleibt bei der Obergrenze (vorgetäuschte Laufzeit hilft nicht mehr)', () => {
    const rnd = prng(45);
    const w = weltBauen(rnd, 5, 1);
    const c = [...w.cheater][0]!;
    w.a[c] = 150; // größte Laufzeit
    const { e } = runde(w, rnd, { schnell: true });
    const rang = e.rangfolge.find((x) => x.von === w.sp[c]!.pub);
    if (rang) expect(w.r[c]! - rang.zeitMs).toBeLessThanOrEqual(STANDARD.obergrenzeMs + 0.2);
  });
  it('ohne Betrüger gewinnt überwiegend der wirklich Schnellste (Laufzeiten 20–300 ms)', () => {
    const rnd = prng(46);
    let treffer = 0, durchgaenge = 70, zweiter = 0;
    for (let i = 0; i < durchgaenge; i++) {
      const w = weltBauen(rnd, 3 + Math.floor(rnd() * 6), 0);
      const { e } = runde(w, rnd, { ev: Math.floor(rnd() * w.n), schnell: true });
      const reihe = w.r.map((x, k) => [x, k] as const).sort((x, y) => x[0] - y[0]);
      const sieger = w.sp.findIndex((s) => s.pub === e.sieger);
      if (sieger === reihe[0]![1]) treffer++;
      else if (sieger === reihe[1]![1]) zweiter++;
    }
    // Zahlen aus dem Lauf: siehe docs/recherche/reaktionszeit.md
    expect(treffer / durchgaenge).toBeGreaterThan(0.65);
    expect(treffer + zweiter).toBeGreaterThan(durchgaenge * 0.9);
  });
  it('Volle Wegstrecke (alle Geräte nehmen alle Datensätze an) liefert dasselbe wie die Kurzform und jedes Gerät dasselbe Ergebnis', () => {
    const rnd = prng(47);
    const w = weltBauen(rnd, 4, 1);
    const zufallsstand = rnd() * 1e9;
    void zufallsstand;
    const a = runde(w, prng(5), { ev: 0 }).e;
    const b = runde(w, prng(5), { ev: 3 }).e;
    expect(a.sieger).toBe(b.sieger);
    expect(a.rangfolge.map((r) => r.von)).toEqual(b.rangfolge.map((r) => r.von));
    // gleiche Zeiten bis auf die Beobachter, die der Auswerter selbst ist (sie fehlen bei ihm)
    const c = runde(w, prng(5), { ev: 0, schnell: true }).e;
    expect(c.sieger).toBe(a.sieger);
  });
});

describe('Ausreißer-Prüfung (ab drei Spielern)', () => {
  it('ehrliche Runde: nichts Auffälliges; Betrüger wird von Beobachtern markiert', () => {
    const rnd = prng(48);
    const w = weltBauen(rnd, 6, 0);
    const ehrlich = runde(w, rnd, { ev: 1 });
    expect(ehrlich.evRunde.auffaelligkeiten(w.sp[1]!.priv, ehrlich.lauf[1]!)).toEqual([]);

    const w2 = weltBauen(prng(49), 6, 1);
    const c = [...w2.cheater][0]!;
    const ev = (c + 1) % 6;
    const r = runde(w2, prng(50), { ev });
    const meldungen = r.evRunde.auffaelligkeiten(w2.sp[ev]!.priv, r.lauf[ev]!);
    expect(meldungen.every((m) => signaturOk(m) && formOk(m))).toBe(true);
    const gegen = meldungen.filter((m) => m.ueber === w2.sp[c]!.pub);
    expect(gegen.length).toBeGreaterThan(0);
    expect(gegen.map((m) => m.grund)).toEqual(expect.arrayContaining(['statistik']));
    expect(meldungen.filter((m) => m.ueber !== w2.sp[c]!.pub)).toEqual([]);
  });
  it('unter drei Spielern keine Prüfung', () => {
    const w = weltBauen(prng(51), 2, 1);
    const r = runde(w, prng(52), { ev: 0 });
    expect(r.evRunde.auffaelligkeiten(w.sp[0]!.priv, r.lauf[0]!)).toEqual([]);
  });
  it('Ausschlüsse (Frühdruck, fehlende Aufdeckung) werden als Datensatz gemeldet', () => {
    const sp = spieler(4);
    const zus = 'au';
    const runde0 = new DruckRunde(zus, sp.map((s) => s.pub), 0);
    runde0.annehmen(fruehMelden(sp[1]!.priv, zus), 5);
    runde0.annehmen(druckFestlegung(sp[2]!.priv, zus, 300, zufallHex()), 400); // nie aufgedeckt
    const s3 = zufallHex();
    runde0.annehmen(druckFestlegung(sp[3]!.priv, zus, 300, s3), 400);
    runde0.annehmen(zeitAufdecken(sp[3]!.priv, zus, 300, s3), 900);
    const m = runde0.auffaelligkeiten(sp[0]!.priv, new Laufzeiten());
    expect(m.map((x) => [x.ueber, x.grund]).sort()).toEqual([[sp[1]!.pub, 'frueh'], [sp[2]!.pub, 'kein-aufdecken']].sort());
  });
});

describe('Zufallsrunden ohne Ausnahme', () => {
  it('1000 Runden mit Betrügern, Müll, Duplikaten, Wiederholungen und vertauschter Reihenfolge', () => {
    const rnd = prng(2026);
    const sp = spieler(4);
    let sieger = 0;
    for (let i = 0; i < 1000; i++) {
      const n = 3 + Math.floor(rnd() * 2);
      const w = weltBauen(rnd, n, Math.floor(rnd() * 2), sp.slice(0, n));
      const zus = `zufall/${i}`;
      const pubs = w.sp.map((s) => s.pub);
      const rd = new DruckRunde(zus, pubs, 1000, { vorherSperre: rnd() < 0.2 ? { [pubs[0]!]: 500 } : undefined });
      const lauf = new Laufzeiten();
      const stuecke: unknown[] = [];
      for (let p = 0; p < n; p++) {
        const salz = zufallHex();
        const z = w.cheater.has(p) ? 100 + rnd() * 20 : w.r[p]!;
        const wahl = rnd();
        stuecke.push(druckFestlegung(w.sp[p]!.priv, zus, wahl < 0.05 ? -1 : z, salz));
        if (wahl > 0.1) stuecke.push(zeitAufdecken(w.sp[p]!.priv, zus, wahl < 0.05 ? -1 : wahl > 0.97 ? z + 1 : z, salz));
        if (wahl > 0.9) stuecke.push(fruehMelden(w.sp[p]!.priv, zus));
        for (let q = 0; q < n; q++) if (q !== p && rnd() < 0.35) stuecke.push(unterschreibe<Beobachtung>(w.sp[q]!.priv, { art: 'beob', zus, ueber: pubs[p]!, abstandMs: rnd() * 800 - 100, toleranzMs: rnd() * 400 }));
      }
      // Müll
      stuecke.push(null, 5, 'x', {}, { art: 'druck' }, signalSenden(w.sp[0]!.priv, zus, zufallHex()), druckFestlegung(w.sp[0]!.priv, 'alt', 200, zufallHex()));
      // Wiederholungen und Durcheinander
      const alle = stuecke.concat(stuecke.filter(() => rnd() < 0.3)).sort(() => rnd() - 0.5);
      alle.forEach((x, k) => { const a = rd.annehmen(x, 1000 + rnd() * 3000 + k * 0); expect(typeof a.ok).toBe('boolean'); });
      const e = rd.ergebnis();
      // Sieger hat die kleinste Zeit der Rangfolge, nie unter 100, nie ausgeschlossen
      if (e.sieger) {
        sieger++;
        expect(e.rangfolge[0]!.von).toBe(e.sieger);
        for (const r of e.rangfolge) { expect(r.zeitMs).toBeGreaterThanOrEqual(100); expect(r.zeitMs).toBeGreaterThanOrEqual(r.gemeldetMs); }
        expect(e.ausgeschlossen.some((x) => x.von === e.sieger)).toBe(false);
        for (let k = 1; k < e.rangfolge.length; k++) expect(e.rangfolge[k]!.zeitMs).toBeGreaterThanOrEqual(e.rangfolge[k - 1]!.zeitMs);
      }
      rd.auffaelligkeiten(w.sp[0]!.priv, lauf);
    }
    expect(sieger).toBeGreaterThan(300);
  }, 180_000);
  it('1000 zufällige Wertlisten: Median/MAD/Klammer werfen nie und bleiben endlich', () => {
    const rnd = prng(9);
    for (let i = 0; i < 1000; i++) {
      const xs = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => rnd() * 1000 - 200);
      expect(Number.isFinite(median(xs))).toBe(true);
      expect(mad(xs)).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(klammer(xs[0]!, rnd() * 900 - 100, rnd() * 200))).toBe(true);
    }
  });
});
