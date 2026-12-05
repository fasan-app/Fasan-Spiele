// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Kern für zeitkritische Spiele (Buzzer, Turborunde, Reaktion) nach A29. Rein, ohne Oberfläche, ohne eigene Uhr:
// jede Zeit kommt als Zahl in ms von einer monotonen Uhr (performance.now()) oder aus dem Test. Entwurf und Grenzen:
// docs/recherche/reaktionszeit.md. Kurz:
// - Jedes Gerät misst seine Reaktionszeit selbst (Reaktionsuhr), legt sie per Commit-Reveal fest und signiert sie.
//   Der „Druck“ ist die Festlegung; ihre Ankunft bei den anderen ist die Messgröße für die Klammer.
// - Klammer: Ergebnis = max(gemeldet, Ankunft des Drucks − Ankunft des Signals − Toleranz). Toleranz = gemessene Laufzeit
//   (Ping/Echo) des Spielers, nach oben begrenzt. Mehrere Beobachter: Median ihrer Schranken (ein Lügner unter drei bleibt wirkungslos).
// - Annahmefenster ab erstem Eingang; Sieger = kleinste geklammerte Zeit; Gleichstand per Hash; unter 100 ms abgelehnt.
// - Startzeitpunkt: gemeinsamer Zufall aller Geräte; der Signalgeber deckt sein Geheimnis erst im Signal auf, niemand kann den
//   Zeitpunkt vorher berechnen. Frühdruck, fehlende Aufdeckung und Widerspruch bekommen Sperrzeit.
// - Ausreißer-Prüfung ab drei Spielern (Median/MAD) als Datensatz „auffaellig“ (Schnittstelle für A30, noch nicht angebunden).
// Nie in fremde Dienste schreiben: dieses Modul sendet nichts, es baut und prüft nur Datensätze. MPL-2.0
import { schnorr } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { kanonisch, summe } from './hash';
import { festlegen, gemeinsamerSamen, Strom } from './zufall';

// ---- Einstellungen ----

export interface Einstellungen {
  /// Annahmefenster für Drücke ab dem ersten Eingang (ms)
  fensterMs: number;
  /// kleinste mögliche Reaktionszeit; darunter wird abgelehnt (ms)
  minZeitMs: number;
  /// größte angenommene Zeit (ms)
  maxZeitMs: number;
  /// Obergrenze der Laufzeit-Toleranz (ms); mehr Toleranz kann auch ein langsamer Draht nicht gewinnen
  obergrenzeMs: number;
  /// zufälliger Start: Wartezeit nach dem Startzeichen, gleichverteilt in [von, bis] (ms)
  startVonMs: number;
  startBisMs: number;
  /// Sperrzeit nach Frühdruck / fehlender Aufdeckung (ms); Widerspruch das Doppelte
  sperrMs: number;
  /// Ausreißer: Grenze des modifizierten z-Werts (Iglewicz/Hoaglin: 3,5)
  ausreisserGrenze: number;
}

export const STANDARD: Readonly<Einstellungen> = Object.freeze({
  fensterMs: 1500, minZeitMs: 100, maxZeitMs: 30000, obergrenzeMs: 150,
  startVonMs: 2000, startBisMs: 6000, sperrMs: 2000, ausreisserGrenze: 3.5,
});

const einst = (o?: Partial<Einstellungen>): Einstellungen => ({ ...STANDARD, ...o });

// ---- kleine Hilfen ----

/// Zeiten auf 0,1 ms runden: alle Geräte vergleichen dieselben Zahlen, Gleichstand ist damit überhaupt möglich.
export const rund = (x: number): number => Math.round(x * 10) / 10;

export function median(xs: readonly number[]): number {
  if (xs.length === 0) throw new Error('leer');
  const a = xs.slice().sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 ? a[m]! : (a[m - 1]! + a[m]!) / 2;
}

/// Median der absoluten Abweichungen vom Median (MAD).
export const mad = (xs: readonly number[]): number => { const m = median(xs); return median(xs.map((x) => Math.abs(x - m))); };

const HEX64 = /^[0-9a-f]{64}$/;
const endlich = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

// ---- Messung auf dem eigenen Gerät ----

export type DruckAusgang =
  | { art: 'zeit'; zeitMs: number }
  | { art: 'frueh' }
  | { art: 'gesperrt' }
  | null;

/// Misst ab dem Moment, in dem die Frage sichtbar wird. `sichtbar()` gehört in den Bildwechsel nach dem Zeichnen
/// (requestAnimationFrame), nicht vor dem Setzen des Inhalts. Der erste Druck zählt, jeder weitere liefert null.
export class Reaktionsuhr {
  private t0: number | null = null;
  private fertig = false;
  /// sperreMs: Strafe aus der letzten Runde – Drücke in den ersten sperreMs nach „sichtbar“ zählen nicht.
  constructor(private readonly jetzt: () => number, private readonly sperreMs = 0) {}
  sichtbar(): void { if (this.t0 === null) this.t0 = this.jetzt(); }
  druck(): DruckAusgang {
    if (this.fertig) return null;
    const t = this.jetzt();
    if (this.t0 === null) { this.fertig = true; return { art: 'frueh' }; }
    const z = rund(t - this.t0);
    if (z < this.sperreMs) return { art: 'gesperrt' };
    this.fertig = true;
    return { art: 'zeit', zeitMs: z };
  }
}

// ---- Laufzeit (Ping/Echo) ----

/// Laufzeitmessung je Gegenüber. Ping trägt eine Zufallszahl; ein Echo zählt einmal, nur vom richtigen Gegenüber.
export class Laufzeiten {
  private proben = new Map<string, number[]>();
  private offen = new Map<string, { von: string; t: number }>();
  constructor(private readonly max = 9) {}

  probe(von: string, rttMs: number): boolean {
    if (!endlich(rttMs) || rttMs < 0 || rttMs > 10000) return false;
    const l = this.proben.get(von) ?? [];
    l.push(rttMs);
    if (l.length > this.max) l.shift();
    this.proben.set(von, l);
    return true;
  }
  pingSenden(an: string, nonce: string, jetzt: number): void { this.offen.set(nonce, { von: an, t: jetzt }); }
  echoErhalten(von: string, nonce: string, jetzt: number): boolean {
    const p = this.offen.get(nonce);
    if (!p || p.von !== von) return false;
    this.offen.delete(nonce); // einmalig: Wiederholung des Echos zählt nicht
    return this.probe(von, jetzt - p.t);
  }
  /// Median der Umlaufzeiten, null ohne Messung
  rtt(von: string): number | null { const l = this.proben.get(von); return l && l.length ? median(l) : null; }
  /// Toleranz = Umlaufzeit, höchstens obergrenze; ohne Messung die Obergrenze (nie strenger als belegt).
  toleranz(von: string, obergrenzeMs: number): number {
    const r = this.rtt(von);
    return rund(Math.min(r ?? obergrenzeMs, obergrenzeMs));
  }
  /// Einweg-Laufzeit (halbe Umlaufzeit)
  einweg(von: string): number | null { const r = this.rtt(von); return r === null ? null : r / 2; }
}

// ---- Klammer ----

/// Gemeldete Zeit nie kleiner als Abstand − Toleranz. abstand = Ankunft des Drucks − Ankunft des Signals beim Beobachter.
/// Herleitung (Dreiecksungleichung) in docs/recherche/reaktionszeit.md.
export const klammer = (gemeldetMs: number, abstandMs: number, toleranzMs: number): number =>
  rund(Math.max(gemeldetMs, abstandMs - toleranzMs));

/// Ausgleich für den Signalgeber, der das Signal als Erster sieht: er zeigt die Frage um die mittlere Einweg-Laufzeit zu den
/// anderen später an (Median).
export function signalgeberAusgleich(l: Laufzeiten, andere: readonly string[]): number {
  const w = andere.map((a) => l.einweg(a)).filter((x): x is number => x !== null);
  return w.length ? rund(median(w)) : 0;
}

// ---- Datensätze (signiert, mit Raum-Schlüssel des Spielers) ----

export type Art = 'start' | 'startauf' | 'signal' | 'druck' | 'zeit' | 'frueh' | 'beob' | 'auffaellig';

interface Basis { art: Art; zus: string; von: string }
/// Festlegung zum Start: Fingerabdrücke von Beitrag und Signal-Geheimnis
export interface StartFestlegung extends Basis { art: 'start'; fpBeitrag: string; fpGeheim: string }
export interface StartAufdeckung extends Basis { art: 'startauf'; beitrag: string }
export interface Signal extends Basis { art: 'signal'; geheim: string; versuch: number }
/// Der Druck: nur die Festlegung der Zeit (Zeit selbst noch geheim)
export interface Druck extends Basis { art: 'druck'; fp: string }
export interface ZeitAufdeckung extends Basis { art: 'zeit'; zeitMs: number; salz: string }
/// Offene Meldung „zu früh gedrückt“ (ehrliche Geräte melden sich selbst)
export interface Frueh extends Basis { art: 'frueh' }
/// Beobachtung: wie weit lag der Druck von `ueber` hinter dem Signal (bei mir), und welche Toleranz hatte ich für ihn
export interface Beobachtung extends Basis { art: 'beob'; ueber: string; abstandMs: number; toleranzMs: number }
export type AuffaelligGrund = 'unter-schranke' | 'statistik' | 'vor-signal' | 'unmoeglich' | 'kein-aufdecken' | 'widerspruch' | 'frueh';
/// Meldung für die Vertrauensrechnung (A30): wer (von) hält wen (ueber) in welcher Runde (zus) für auffällig. staerke 1–3.
export interface Auffaellig extends Basis { art: 'auffaellig'; ueber: string; grund: AuffaelligGrund; staerke: 1 | 2 | 3; wert: number }

export type Rumpf = StartFestlegung | StartAufdeckung | Signal | Druck | ZeitAufdeckung | Frueh | Beobachtung | Auffaellig;
export type Signiert<T extends Rumpf = Rumpf> = T & { sig: string };
type OhneVon<T> = T extends Rumpf ? Omit<T, 'von'> : never;

const DOMAENE = 'fasan-spiele/reaktion/v1:';
const hashVon = (r: Rumpf): Uint8Array => sha256(utf8ToBytes(DOMAENE + kanonisch(r)));
export const pubVon = (priv: string): string => bytesToHex(schnorr.getPublicKey(hexToBytes(priv)));

export function unterschreibe<T extends Rumpf>(priv: string, r: OhneVon<T>): Signiert<T> {
  const voll = { ...r, von: pubVon(priv) } as unknown as T;
  return { ...voll, sig: bytesToHex(schnorr.sign(hashVon(voll), hexToBytes(priv))) };
}

export function signaturOk(r: Signiert): boolean {
  try {
    const { sig, ...rumpf } = r;
    return HEX64.test(r.von) && schnorr.verify(hexToBytes(sig), hashVon(rumpf as Rumpf), hexToBytes(r.von));
  } catch { return false; }
}

const FELDER: Record<Art, Record<string, 'h' | 'n' | 's' | 'z'>> = {
  start: { fpBeitrag: 'h', fpGeheim: 'h' },
  startauf: { beitrag: 'h' },
  signal: { geheim: 'h', versuch: 'z' },
  druck: { fp: 'h' },
  zeit: { zeitMs: 'n', salz: 'h' },
  frueh: {},
  beob: { ueber: 'h', abstandMs: 'n', toleranzMs: 'n' },
  auffaellig: { ueber: 'h', grund: 's', staerke: 'z', wert: 'n' },
};

/// Form eines Datensatzes aus dem Netz prüfen (nichts glauben): Art, Felder, Hex-Längen, endliche Zahlen, keine Zusatzfelder.
export function formOk(x: unknown): x is Signiert {
  if (typeof x !== 'object' || x === null) return false;
  const r = x as Record<string, unknown>;
  const f = FELDER[r.art as Art];
  if (!f || typeof r.zus !== 'string' || r.zus.length > 200 || typeof r.von !== 'string' || !HEX64.test(r.von)) return false;
  if (typeof r.sig !== 'string' || !/^[0-9a-f]{128}$/.test(r.sig)) return false;
  const erlaubt = new Set(['art', 'zus', 'von', 'sig', ...Object.keys(f)]);
  if (Object.keys(r).some((k) => !erlaubt.has(k))) return false;
  for (const [k, t] of Object.entries(f)) {
    const v = r[k];
    if (t === 'h' ? !(typeof v === 'string' && HEX64.test(v)) : t === 'n' ? !endlich(v) : t === 'z' ? !(Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1000) : typeof v !== 'string') return false;
  }
  return true;
}

// Festlegungen (Commit-Reveal wie kern/zufall.ts, an Raum/Runde/Spieler gebunden)
const fpBeitrag = (beitragHex: string, zus: string, von: string): string => festlegen(hexToBytes(beitragHex), `${zus}/start/${von}`);
const fpGeheim = (geheimHex: string, zus: string, von: string): string => festlegen(hexToBytes(geheimHex), `${zus}/signal/${von}`);
/// Festlegung der Zeit: bindet Spieler, Runde, Zeit und Salz (ein kopierter Fingerabdruck lässt sich nie aufdecken)
export const zeitFestlegung = (zeitMs: number, salzHex: string, zus: string, von: string): string =>
  festlegen(utf8ToBytes(kanonisch({ zeitMs, salz: salzHex, von })), `${zus}/zeit`);

export const startFestlegung = (priv: string, zus: string, beitrag: string, geheim: string): Signiert<StartFestlegung> => {
  const von = pubVon(priv);
  return unterschreibe<StartFestlegung>(priv, { art: 'start', zus, fpBeitrag: fpBeitrag(beitrag, zus, von), fpGeheim: fpGeheim(geheim, zus, von) });
};
export const startAufdeckung = (priv: string, zus: string, beitrag: string): Signiert<StartAufdeckung> =>
  unterschreibe<StartAufdeckung>(priv, { art: 'startauf', zus, beitrag });
export const signalSenden = (priv: string, zus: string, geheim: string, versuch = 0): Signiert<Signal> =>
  unterschreibe<Signal>(priv, { art: 'signal', zus, geheim, versuch });
export const druckFestlegung = (priv: string, zus: string, zeitMs: number, salz: string): Signiert<Druck> =>
  unterschreibe<Druck>(priv, { art: 'druck', zus, fp: zeitFestlegung(rund(zeitMs), salz, zus, pubVon(priv)) });
export const zeitAufdecken = (priv: string, zus: string, zeitMs: number, salz: string): Signiert<ZeitAufdeckung> =>
  unterschreibe<ZeitAufdeckung>(priv, { art: 'zeit', zus, zeitMs: rund(zeitMs), salz });
export const fruehMelden = (priv: string, zus: string): Signiert<Frueh> => unterschreibe<Frueh>(priv, { art: 'frueh', zus });

// ---- Annahme ----

export type Ablehnung =
  | 'form' | 'signatur' | 'fremde-runde' | 'kein-teilnehmer' | 'widerspruch' | 'passt-nicht' | 'unmoeglich' | 'gesperrt'
  | 'falsche-art' | 'falscher-signalgeber' | 'unbekannt';
export type Annahme = { ok: true; neu: boolean } | { ok: false; grund: Ablehnung };

const gleich = (a: Signiert, b: Signiert): boolean => kanonisch(a) === kanonisch(b);

/// Gemeinsame Pforte: Form, Runde, Teilnehmer, Signatur. Gibt den Datensatz zurück oder den Grund.
function pforte(x: unknown, zus: string, teilnehmer: ReadonlySet<string>, arten: readonly Art[]): { r: Signiert } | { grund: Ablehnung } {
  if (!formOk(x)) return { grund: 'form' };
  if (x.zus !== zus) return { grund: 'fremde-runde' }; // Wiederholung aus anderer Runde
  if (!arten.includes(x.art)) return { grund: 'falsche-art' };
  if (!teilnehmer.has(x.von)) return { grund: 'kein-teilnehmer' };
  if (!signaturOk(x)) return { grund: 'signatur' };
  return { r: x };
}

/// Ein Datensatz je (Art, Absender); gleicher Inhalt noch einmal = Doppel (kein Fehler), anderer Inhalt = Widerspruch.
function ablegen<T extends Signiert>(m: Map<string, T>, widerspruch: Set<string>, r: T): Annahme {
  const alt = m.get(r.von);
  if (!alt) { m.set(r.von, r); return { ok: true, neu: true }; }
  if (gleich(alt, r)) return { ok: true, neu: false };
  widerspruch.add(r.von);
  return { ok: false, grund: 'widerspruch' };
}

// ---- Strafen ----

export type Ausschluss = 'frueh' | 'kein-aufdecken' | 'widerspruch' | 'vor-signal' | 'unmoeglich' | 'zu-spaet' | 'passt-nicht' | 'gesperrt';
const MIT_SPERRE: Record<Ausschluss, number> = { frueh: 1, 'kein-aufdecken': 1, widerspruch: 2, 'vor-signal': 1, unmoeglich: 0, 'zu-spaet': 0, 'passt-nicht': 1, gesperrt: 0 };

// ---- Start: gemeinsamer Zufall, Signalgeber ----

export interface StartErgebnis {
  /// Spieler mit gültiger Festlegung und Aufdeckung, sortiert
  gueltig: string[];
  ausgeschlossen: { von: string; grund: Ausschluss }[];
  sperren: Record<string, number>;
  samenHex: string;
  /// Zeit, zu der die letzte gültige Aufdeckung eintraf (Startmarke dieses Geräts)
  startmarke: number;
}

export class StartRunde {
  private festl = new Map<string, Signiert<StartFestlegung>>();
  private auf = new Map<string, Signiert<StartAufdeckung>>();
  private ankunftAuf = new Map<string, number>();
  private widerspruch = new Set<string>();
  private teil: ReadonlySet<string>;
  private e: Einstellungen;
  private ergebnisCache: StartErgebnis | null = null;
  constructor(readonly zus: string, teilnehmer: readonly string[], o?: Partial<Einstellungen>) {
    this.teil = new Set(teilnehmer);
    this.e = einst(o);
  }

  annehmen(x: unknown, ankunft: number): Annahme {
    const p = pforte(x, this.zus, this.teil, ['start', 'startauf']);
    if ('grund' in p) return { ok: false, grund: p.grund };
    const r = p.r;
    if (r.art === 'start') return ablegen(this.festl, this.widerspruch, r as Signiert<StartFestlegung>);
    const a = r as Signiert<StartAufdeckung>;
    const f = this.festl.get(a.von);
    // Reihenfolgetausch: kommt die Aufdeckung vor der Festlegung, wird sie gemerkt und beim Abschluss geprüft
    if (f && fpBeitrag(a.beitrag, this.zus, a.von) !== f.fpBeitrag) return { ok: false, grund: 'passt-nicht' };
    const res = ablegen(this.auf, this.widerspruch, a);
    if (res.ok && res.neu) this.ankunftAuf.set(a.von, ankunft);
    return res;
  }

  /// Abschluss nach Ablauf der Frist (die Frist setzt die Spielschicht). Danach ist das Ergebnis fest.
  abschluss(): StartErgebnis {
    if (this.ergebnisCache) return this.ergebnisCache;
    const gueltig: string[] = [];
    const aus: { von: string; grund: Ausschluss }[] = [];
    let marke = 0;
    for (const v of [...this.teil].sort()) {
      const f = this.festl.get(v), a = this.auf.get(v);
      if (this.widerspruch.has(v)) aus.push({ von: v, grund: 'widerspruch' });
      else if (!f || !a) aus.push({ von: v, grund: 'kein-aufdecken' });
      else if (fpBeitrag(a.beitrag, this.zus, v) !== f.fpBeitrag) aus.push({ von: v, grund: 'passt-nicht' });
      else { gueltig.push(v); marke = Math.max(marke, this.ankunftAuf.get(v) ?? 0); }
    }
    const beitraege: Record<string, Uint8Array> = {};
    for (const v of gueltig) beitraege[v] = hexToBytes(this.auf.get(v)!.beitrag);
    const sperren: Record<string, number> = {};
    for (const x of aus) { const k = MIT_SPERRE[x.grund]; if (k) sperren[x.von] = k * this.e.sperrMs; }
    return (this.ergebnisCache = { gueltig, ausgeschlossen: aus, sperren, samenHex: bytesToHex(gemeinsamerSamen(beitraege, this.zus)), startmarke: marke });
  }

  /// Signalgeber des Versuchs: aus dem gemeinsamen Samen, ohne Einfluss der Ankunftsreihenfolge. Nach Ausfall (versuch+1) der Nächste.
  signalgeber(versuch = 0): string | null {
    const s = this.abschluss();
    if (s.gueltig.length < 2) return null;
    const strom = new Strom(hexToBytes(s.samenHex));
    let v = '';
    for (let i = 0; i <= versuch; i++) v = s.gueltig[strom.zahl(s.gueltig.length)]!;
    return v;
  }

  /// Signal prüfen: richtiger Absender, Geheimnis passt zur Festlegung. Liefert die Wartezeit nach der Startmarke.
  signalPruefen(x: unknown): { ok: true; verzoegerungMs: number } | { ok: false; grund: Ablehnung } {
    const p = pforte(x, this.zus, this.teil, ['signal']);
    if ('grund' in p) return { ok: false, grund: p.grund };
    const sg = p.r as Signiert<Signal>;
    if (this.signalgeber(sg.versuch) !== sg.von) return { ok: false, grund: 'falscher-signalgeber' };
    const f = this.festl.get(sg.von);
    if (!f || fpGeheim(sg.geheim, this.zus, sg.von) !== f.fpGeheim) return { ok: false, grund: 'passt-nicht' };
    return { ok: true, verzoegerungMs: startVerzoegerung(this.abschluss().samenHex, sg.geheim, this.e) };
  }
}

/// Wartezeit nach der Startmarke: aus dem gemeinsamen Samen UND dem Geheimnis des Signalgebers. Das Geheimnis kennt vorher nur er
/// (festgelegt, nicht aufgedeckt) – niemand kann das Signal vorausberechnen und vor dem Signal drücken.
export function startVerzoegerung(samenHex: string, geheimHex: string, o?: Partial<Einstellungen>): number {
  const e = einst(o);
  const strom = new Strom(sha256(utf8ToBytes(`${samenHex}:${geheimHex}`)));
  return e.startVonMs + strom.zahl(e.startBisMs - e.startVonMs + 1);
}

/// Kam das Signal nicht zu früh nach der Startmarke? (Beobachter: Ankunft Signal − Startmarke ≥ Wartezeit − Toleranz.)
export const signalZeitOk = (startmarke: number, signalAnkunft: number, verzoegerungMs: number, toleranzMs: number): boolean =>
  signalAnkunft - startmarke >= verzoegerungMs - toleranzMs;

// ---- Druckrunde: Fenster, Klammer, Sieger ----

export interface Rang { von: string; zeitMs: number; gemeldetMs: number; schrankeMs: number | null; geklammert: boolean }
export interface Ergebnis {
  sieger: string | null;
  rangfolge: Rang[];
  ausgeschlossen: { von: string; grund: Ausschluss }[];
  /// Sperrzeit je Spieler für die nächste Runde (ms)
  sperren: Record<string, number>;
  /// gleich auf allen Geräten mit gleicher Datenmenge; Abweichung = Geräte haben nicht dieselben Datensätze
  pruefsumme: string;
}

export interface DruckOptionen extends Partial<Einstellungen> {
  /// Spielerkennung → Sperrzeit aus der letzten Runde
  vorherSperre?: Record<string, number>;
  /// Salz für den Gleichstand (Standard: Samen der Startrunde; sonst die Runde)
  gleichstandSalz?: string;
}

interface Eingang<T> { r: T; ankunft: number }

export class DruckRunde {
  private druck = new Map<string, Eingang<Signiert<Druck>>>();
  private zeit = new Map<string, Signiert<ZeitAufdeckung>>();
  private frueh = new Map<string, Signiert<Frueh>>();
  private beob = new Map<string, Signiert<Beobachtung>>(); // Schlüssel beobachter|ueber
  private widerspruch = new Set<string>();
  private unmoeglich = new Set<string>();
  private teil: ReadonlySet<string>;
  private e: Einstellungen;
  private o: DruckOptionen;
  /// signalAnkunft: Ankunft des Signals bei diesem Gerät (beim Signalgeber: sein Sendezeitpunkt) auf der eigenen monotonen Uhr
  constructor(readonly zus: string, teilnehmer: readonly string[], readonly signalAnkunft: number, o: DruckOptionen = {}) {
    this.teil = new Set(teilnehmer);
    this.e = einst(o);
    this.o = o;
  }

  annehmen(x: unknown, ankunft: number): Annahme {
    const p = pforte(x, this.zus, this.teil, ['druck', 'zeit', 'frueh', 'beob']);
    if ('grund' in p) return { ok: false, grund: p.grund };
    const r = p.r;
    switch (r.art) {
      case 'druck': {
        const alt = this.druck.get(r.von);
        if (!alt) { this.druck.set(r.von, { r: r as Signiert<Druck>, ankunft }); return { ok: true, neu: true }; }
        if (gleich(alt.r, r)) return { ok: true, neu: false }; // Wiederholung: die erste Ankunft bleibt
        this.widerspruch.add(r.von);
        return { ok: false, grund: 'widerspruch' };
      }
      case 'zeit': {
        const z = r as Signiert<ZeitAufdeckung>;
        const d = this.druck.get(z.von);
        // Reihenfolgetausch: Aufdeckung vor dem Druck wird gemerkt und beim Ergebnis geprüft
        if (d && zeitFestlegung(z.zeitMs, z.salz, this.zus, z.von) !== d.r.fp) return { ok: false, grund: 'passt-nicht' };
        if (z.zeitMs >= 0 && z.zeitMs < this.e.minZeitMs) { this.unmoeglich.add(z.von); this.zeit.set(z.von, z); return { ok: false, grund: 'unmoeglich' }; }
        const g = this.o.vorherSperre?.[z.von] ?? 0;
        if (z.zeitMs < g) { this.zeit.set(z.von, z); return { ok: false, grund: 'gesperrt' }; }
        return ablegen(this.zeit, this.widerspruch, z);
      }
      case 'frueh': return ablegen(this.frueh, this.widerspruch, r as Signiert<Frueh>);
      case 'beob': {
        const b = r as Signiert<Beobachtung>;
        if (b.ueber === b.von || !this.teil.has(b.ueber) || b.toleranzMs < 0) return { ok: false, grund: 'form' };
        const k = `${b.von}|${b.ueber}`;
        const alt = this.beob.get(k);
        if (!alt) { this.beob.set(k, b); return { ok: true, neu: true }; }
        if (gleich(alt, b)) return { ok: true, neu: false };
        this.widerspruch.add(b.von);
        return { ok: false, grund: 'widerspruch' };
      }
      default: return { ok: false, grund: 'falsche-art' };
    }
  }

  /// Eigene Beobachtungen aller bisher eingetroffenen Drücke (Spieler ≠ ich), unterschrieben. Abstand wie in der Klammer.
  beobachtungen(priv: string, l: Laufzeiten): Signiert<Beobachtung>[] {
    const ich = pubVon(priv);
    return [...this.druck.entries()].filter(([v]) => v !== ich).sort(([a], [b]) => (a < b ? -1 : 1)).map(([v, d]) =>
      unterschreibe<Beobachtung>(priv, { art: 'beob', zus: this.zus, ueber: v, abstandMs: rund(d.ankunft - this.signalAnkunft), toleranzMs: l.toleranz(v, this.e.obergrenzeMs) }));
  }

  /// Fenster: ab dem ersten Eingang (nicht vor dem Signal) gilt fensterMs.
  private fenster(): { start: number; ende: number } | null {
    if (this.druck.size === 0) return null;
    const start = Math.min(...[...this.druck.values()].map((d) => Math.max(d.ankunft, this.signalAnkunft)));
    return { start, ende: start + this.e.fensterMs };
  }

  /// Schranke für p: Median der Schranken (Abstand − Toleranz) aller Beobachter außer p selbst; null ohne Beobachter.
  private schranke(p: string): number | null {
    const w: number[] = [];
    for (const b of this.beob.values()) {
      if (b.ueber !== p || b.von === p || this.widerspruch.has(b.von)) continue;
      w.push(b.abstandMs - Math.min(b.toleranzMs, this.e.obergrenzeMs));
    }
    return w.length ? rund(median(w)) : null;
  }

  /// Abstand-Median der Beobachter (für „Druck vor dem Signal“)
  private abstandMedian(p: string): number | null {
    const w = [...this.beob.values()].filter((b) => b.ueber === p && b.von !== p && !this.widerspruch.has(b.von)).map((b) => b.abstandMs);
    return w.length ? median(w) : null;
  }

  ergebnis(): Ergebnis {
    const f = this.fenster();
    const aus = new Map<string, Ausschluss>();
    const kandidaten: Rang[] = [];
    for (const v of [...this.teil].sort()) {
      if (this.widerspruch.has(v)) { aus.set(v, 'widerspruch'); continue; }
      if (this.frueh.has(v)) { aus.set(v, 'frueh'); continue; }
      const d = this.druck.get(v);
      if (!d) continue; // nicht gedrückt: keine Strafe
      if (!f || d.ankunft > f.ende) { aus.set(v, 'zu-spaet'); continue; }
      const z = this.zeit.get(v);
      if (!z) { aus.set(v, 'kein-aufdecken'); continue; }
      if (zeitFestlegung(z.zeitMs, z.salz, this.zus, v) !== d.r.fp) { aus.set(v, 'passt-nicht'); continue; }
      if (this.unmoeglich.has(v) || (z.zeitMs >= 0 && z.zeitMs < this.e.minZeitMs) || z.zeitMs > this.e.maxZeitMs) { aus.set(v, 'unmoeglich'); continue; }
      if (z.zeitMs < 0 || z.zeitMs < (this.o.vorherSperre?.[v] ?? 0)) { aus.set(v, z.zeitMs < 0 ? 'frueh' : 'gesperrt'); continue; }
      const am = this.abstandMedian(v);
      if (am !== null && am < -this.e.obergrenzeMs) { aus.set(v, 'vor-signal'); continue; }
      const s = this.schranke(v);
      const k = s === null ? z.zeitMs : rund(Math.max(z.zeitMs, s));
      kandidaten.push({ von: v, zeitMs: k, gemeldetMs: z.zeitMs, schrankeMs: s, geklammert: k > z.zeitMs });
    }
    const salz = this.o.gleichstandSalz ?? this.zus;
    const tie = (v: string) => bytesToHex(sha256(utf8ToBytes(`${salz}:${v}`)));
    const rang = kandidaten.sort((a, b) => a.zeitMs - b.zeitMs || (tie(a.von) < tie(b.von) ? -1 : tie(a.von) > tie(b.von) ? 1 : 0));
    const ausgeschlossen = [...aus.entries()].map(([von, grund]) => ({ von, grund }));
    const sperren: Record<string, number> = {};
    for (const x of ausgeschlossen) { const k = MIT_SPERRE[x.grund]; if (k) sperren[x.von] = k * this.e.sperrMs; }
    return { sieger: rang[0]?.von ?? null, rangfolge: rang, ausgeschlossen, sperren, pruefsumme: summe({ rang, ausgeschlossen, sperren }) };
  }

  /// Ausreißer-Prüfung dieses Geräts (ab drei Spielern): eigene Laufzeitmessung gegen die gemeldeten Zeiten, dazu robuste Statistik
  /// über alle gemeldeten Zeiten. Liefert Datensätze für die spätere Vertrauensrechnung (A30); hier wird nichts gesendet.
  auffaelligkeiten(priv: string, l: Laufzeiten): Signiert<Auffaellig>[] {
    if (this.teil.size < 3) return [];
    const ich = pubVon(priv);
    const erg = this.ergebnis();
    const aus: Signiert<Auffaellig>[] = [];
    const melde = (ueber: string, grund: AuffaelligGrund, staerke: 1 | 2 | 3, wert: number) =>
      aus.push(unterschreibe<Auffaellig>(priv, { art: 'auffaellig', zus: this.zus, ueber, grund, staerke, wert: rund(wert) }));
    for (const x of erg.ausgeschlossen) if (x.von !== ich) melde(x.von, x.grund === 'frueh' || x.grund === 'vor-signal' ? 'frueh' : x.grund === 'kein-aufdecken' ? 'kein-aufdecken' : x.grund === 'widerspruch' ? 'widerspruch' : 'unmoeglich', x.grund === 'widerspruch' ? 3 : 1, 0);
    const zeiten = erg.rangfolge.map((r) => r.gemeldetMs);
    const m = zeiten.length >= 3 ? median(zeiten) : 0;
    const d = zeiten.length >= 3 ? mad(zeiten) : 0;
    for (const r of erg.rangfolge) {
      if (r.von === ich) continue;
      const dr = this.druck.get(r.von);
      const rtt = l.rtt(r.von);
      if (dr && rtt !== null) {
        // eigene Messung mit unbegrenzter Umlaufzeit: ein ehrliches Gerät liegt nie darunter
        const unter = (dr.ankunft - this.signalAnkunft) - rtt - r.gemeldetMs;
        if (unter > 0) melde(r.von, 'unter-schranke', unter > 100 ? 3 : unter > 30 ? 2 : 1, unter);
      }
      if (d > 0) {
        const mz = 0.6745 * (r.gemeldetMs - m) / d;
        if (mz < -this.e.ausreisserGrenze) melde(r.von, 'statistik', 1, mz);
      }
    }
    return aus;
  }
}

/// Zufallswert für Salz/Beitrag/Geheimnis/Ping-Nonce (64 Hex-Zeichen)
export const zufallHex = (): string => { const b = new Uint8Array(32); crypto.getRandomValues(b); return bytesToHex(b); };
