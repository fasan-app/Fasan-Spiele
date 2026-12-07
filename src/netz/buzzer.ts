// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Buzzer-Runde im Raum über Nostr (A29). Bindet das reine Kernmodul kern/reaktion.ts an die Netzschicht, ohne
// Oberfläche. Ablauf, Zahlen und Grenzen: docs/recherche/reaktionszeit.md („Anbindung an das Netz“). Kurz:
// - Jeder Datensatz des Kerns (start, startauf, signal, druck, zeit, frueh, beob) reist als Raumereignis kind 4078, verschlüsselt
//   wie alle Raumereignisse (ChaCha20-Poly1305, gebunden an Raum und Absender), signiert mit dem Raum-Schlüssel. Der Datensatz ist
//   zusätzlich selbst signiert (Kern); Absender des Ereignisses und des Datensatzes müssen gleich sein.
// - Ping/Echo für die Laufzeit-Toleranz: kind 20078 (ephemer, nicht gespeichert), nur während einer laufenden Runde.
// - Mehrere Relays: alles geht an alle Relays des Raums; es zählt die erste Ankunft (schnellstes Relay). Fällt eines aus, liefert
//   das nächste; die Verbindung wird mit wachsender Pause neu aufgebaut, fehlende Ereignisse werden nach EOSE nachgereicht.
// - Geschrieben wird erst nach dem Abgleich (Beschluss 03.12.). Die Uhr (created_at) entscheidet nie; gemessen wird nur mit der
//   eigenen monotonen Uhr.
// - Beitrag, Signal-Geheimnis und Salz sind aus dem Raum-Schlüssel und der Runde abgeleitet (wie wurfBeitrag): alle Geräte eines
//   Kontos legen dasselbe fest, und nach dem Neuladen kann jedes Gerät noch aufdecken, ohne Geheimnisse im Klartext abzulegen.
//   Die eigene Zeit liegt bis zum Aufdecken nur als fertiges, verschlüsseltes Ereignis in der Ablage.
// - Runde = (Nummer, Teilnehmer). Die Kennung enthält den Fingerabdruck der Teilnehmerliste; verschiedene Listen mischen sich nie.
// - Ausreißer-Datensätze `auffaellig` (A30): gehen an `auffaellig` (Rückruf) und in den Stand. kern/vertrauen hat dafür noch
//   nur für den Grund „widerspruch“ eine Schnittstelle: kern/vertrauen/raummeldung.ts (zwei signierte Datensätze + Kontobindung aus
//   der Begrüßung). Statistik und Laufzeit-Verdacht bleiben lokale Hinweise (Nutzer 07.12.); hier wird nichts gesendet.
// Nie in fremde Dienste schreiben (Beschluss 02.11.): Tests laufen nur gegen das lokale Test-Relay. MPL-2.0
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { summe } from '../kern/hash';
import { widerspruchGilt } from '../kern/vertrauen/raummeldung';
import {
  DruckRunde, Laufzeiten, Reaktionsuhr, StartRunde, STANDARD, druckFestlegung, formOk, fruehMelden, signalSenden, signalZeitOk,
  signalgeberAusgleich, startAufdeckung, startFestlegung, startVerzoegerung, unterschreibe, zeitAufdecken,
  type Auffaellig, type DruckAusgang, type Einstellungen, type Ergebnis, type Signal, type Signiert, type StartErgebnis, type ZeitAufdeckung,
} from '../kern/reaktion';
import type { Konto } from '../konto/konto';
import { erstelle, jetztSekunden, RelayPool, tagWert, type Abo, type Ereignis, type RelayOptionen } from './nostr';
import { KIND_DA, KIND_RAUM, type Ablage } from './partie';
import { raumAad, raumPaar, type Paar, type Raum } from './raum';
import { jsonAuffuellen, oeffnen, versiegeln } from './verschluesselung';

export interface BuzzerFristen {
  /// Start: so lange auf Festlegungen bzw. Aufdeckungen aller warten (ms). Fehlt eine Festlegung, bricht die Runde ab.
  startMs: number;
  /// Signal: so lange nach der spätesten erlaubten Signalzeit warten, dann ist der nächste Signalgeber dran (ms)
  signalAusfallMs: number;
  /// nach Ende des Annahmefensters: so lange auf Aufdeckungen und Beobachtungen warten (ms)
  aufdeckenMs: number;
  /// niemand drückt: so lange nach dem Signal, dann Runde ohne Sieger (ms)
  ohneDruckMs: number;
  /// Ping-Takt während einer Runde (ms)
  pingMs: number;
}

export const STANDARD_FRISTEN: Readonly<BuzzerFristen> = Object.freeze({ startMs: 4000, signalAusfallMs: 2000, aufdeckenMs: 2000, ohneDruckMs: 10000, pingMs: 1000 });
/// so viele Signalgeber werden nacheinander versucht, dann bricht die Runde ab
export const MAX_VERSUCHE = 3;
const RUNDEN_IN_ABLAGE = 10;

export interface BuzzerOptionen {
  raum: Raum;
  konto: Pick<Konto, 'priv'>;
  /// gemeinsamer Pool (z. B. der der Online-Partie); sonst neu aus raum.relays
  pool?: RelayPool;
  relayOptionen?: RelayOptionen;
  ablage?: Ablage;
  /// Kern-Einstellungen. Obergrenze der Toleranz: Kern-Standard 150 ms (Nutzer bestätigt 07.12.; für weltweite Ranglisten 100 ms wählbar).
  einstellungen?: Partial<Einstellungen>;
  fristen?: Partial<BuzzerFristen>;
  /// Signalgeber zeigt die Frage um den Median der Einweg-Laufzeiten später an. Standard an (Nutzer bestätigt 07.12.).
  signalgeberAusgleich?: boolean;
  /// monotone Uhr in ms. Standard: performance.timeOrigin + performance.now() (übersteht auch das Neuladen ungefähr)
  uhr?: () => number;
  /// Sekunden für created_at (nur Tests). Entscheidet nie etwas.
  sekunden?: () => number;
  /// Die Oberfläche zeichnet die Frage und ruft dann sichtbar() im Bildwechsel danach (requestAnimationFrame), am besten mit dem
  /// Zeitstempel des Bildes. Standard: sofort sichtbar.
  frage?: (nr: number, sichtbar: (zeitpunkt?: number) => void) => void;
  /// „unter-schranke“ erst ab so viel ms melden (Standard 30). Darunter liegt Rauschen: Zeitgeber, Rechenzeit, und mit mehreren
  /// Relays gilt die Dreiecksungleichung nur ungefähr (Test: Ehrliche lagen bis 6 ms darunter). Eigene Festlegung, siehe Doku.
  rauschMs?: number;
  /// Ausreißer-Datensätze nach Abschluss einer Runde (für A30). Nichts davon wird gesendet.
  auffaellig?: (nr: number, liste: Signiert<Auffaellig>[]) => void;
  /// Zwei verschiedene, gültig signierte Datensätze desselben Absenders am selben Platz (beweisbar, siehe kern/vertrauen/raummeldung.ts).
  /// Der Aufrufer baut daraus mit netz/widerspruch.ts die Meldung; hier wird nichts gesendet.
  widerspruch?: (w: { raumPub: string; a: Signiert; b: Signiert }) => void;
}

export type BuzzerPhase = 'festlegen' | 'aufdecken' | 'warten' | 'frage' | 'auswerten' | 'fertig' | 'abgebrochen';
export type AbbruchGrund = 'fehlt-festlegung' | 'zu-wenige' | 'kein-signal';
export interface Hinweis { art: 'signal-zu-frueh'; von: string; wertMs: number }

export interface BuzzerStand {
  nr: number;
  zus: string;
  phase: BuzzerPhase;
  ich: string;
  dabei: boolean;
  teilnehmer: string[];
  start: StartErgebnis | null;
  signalgeber: string | null;
  versuch: number;
  /// eigene Uhr: seit wann die Frage hier sichtbar ist
  sichtbarSeit: number | null;
  meinDruck: DruckAusgang;
  /// ab dem Ende des Annahmefensters; wird mit nachkommenden Datensätzen noch genauer, bis die Runde fertig ist
  ergebnis: Ergebnis | null;
  abbruch: { grund: AbbruchGrund; wer: string[] } | null;
  hinweise: Hinweis[];
  auffaellig: Signiert<Auffaellig>[];
  /// Seite wurde während der sichtbaren Frage neu geladen: Drücken geht in dieser Runde nicht mehr (Messbeginn verloren)
  neuGeladen: boolean;
}

export type DruckAntwort = DruckAusgang | { art: 'ungueltig'; grund: 'keine-runde' | 'nicht-dabei' | 'neu-geladen' | 'vorbei' | 'nicht-abgeglichen' };

type Nachricht =
  | { v: 1; typ: 'bz'; d: Signiert }
  | { v: 1; typ: 'bz-ping'; n: string }
  | { v: 1; typ: 'bz-echo'; n: string; an: string };

interface Gespeichert { nr: number; teil: string[]; ein: [Ereignis, number][]; halt: Ereignis | null; start: boolean; fertig: boolean }
interface Ablagestand { v: 1; runden: Record<string, Gespeichert> }

interface Runde {
  nr: number; zus: string; teil: string[]; dabei: boolean;
  sr: StartRunde;
  ein: [Ereignis, number][];
  festVon: Set<string>; aufVon: Set<string>;
  /// erster Datensatz je Platz (Art, Absender, Versuch): ein zweiter, anderer, signierter am selben Platz ist ein beweisbarer Widerspruch
  erst: Map<string, Signiert>; widerspruchVon: Set<string>;
  startBeginn: number; aufBeginn: number | null;
  festGesendet: boolean; aufGesendet: boolean;
  start: StartErgebnis | null; startmarke: number;
  versuch: number; signalGesendet: Set<number>;
  signalPuffer: { r: Signiert<Signal>; ankunft: number }[];
  signal: { von: string; versuch: number; ankunft: number } | null;
  dr: DruckRunde | null;
  puffer: { r: Signiert; ankunft: number }[];
  ersterDruck: number | null;
  druckVon: Set<string>; zeitVon: Set<string>; fruehVon: Set<string>; beobPaare: Set<string>;
  messzeit: number; reaktion: Reaktionsuhr; meinDruck: DruckAusgang; gedrueckt: boolean;
  sichtbarSeit: number | null; neuGeladen: boolean;
  halt: Ereignis | null;
  fensterEnde: number | null; aufgedeckt: boolean; beobGesendet: Set<string>; auswertEnde: number | null;
  fertig: boolean; abbruch: { grund: AbbruchGrund; wer: string[] } | null;
  hinweise: Hinweis[]; auffaellig: Signiert<Auffaellig>[];
  sperreVorher: Record<string, number>;
  laden: boolean;
  wecker: ReturnType<typeof setTimeout> | null; weckZeit: number | null;
  imSchritt: boolean; nochmal: boolean;
  extra: Set<ReturnType<typeof setTimeout>>;
}

const HEX64 = /^[0-9a-f]{64}$/;
const standardUhr = (): number => performance.timeOrigin + performance.now();

/// Kennung einer Runde: Raum, Nummer, Fingerabdruck der (sortierten) Teilnehmerliste.
export const rundenKennung = (tag: string, nr: number, teilnehmer: readonly string[]): string =>
  `${tag}/buzzer/${nr}/${summe([...new Set(teilnehmer)].sort()).slice(0, 16)}`;

export class BuzzerRaum {
  readonly ich: Paar;
  private readonly pool: RelayPool;
  private readonly eigenerPool: boolean;
  private readonly e: Einstellungen;
  private readonly f: BuzzerFristen;
  private readonly uhr: () => number;
  private readonly sek: () => number;
  private readonly ablageSchluessel: string;
  private readonly lauf = new Laufzeiten();
  private abo: Abo | null = null;
  private abgeglichen = false;
  private zu = false;
  private runden = new Map<string, Runde>(); // nach zus
  private nachNr = new Map<number, Runde>();
  private fremd = new Map<string, [Ereignis, number][]>(); // Ereignisse zu Runden, denen dieses Gerät (noch) nicht beigetreten ist
  private gesehen = new Set<string>();
  private vonRelay = new Map<string, Set<string>>();
  private pinger: ReturnType<typeof setInterval> | null = null;
  private beobachter = new Set<(s: BuzzerStand) => void>();
  private geaendert = new Set<Runde>();
  private meldenGeplant = false;
  private speichernGeplant = false;
  private abgleichWarten: (() => void)[] = [];

  constructor(private readonly o: BuzzerOptionen) {
    this.ich = raumPaar(o.konto.priv, o.raum);
    this.eigenerPool = !o.pool;
    this.pool = o.pool ?? new RelayPool(o.raum.relays, o.relayOptionen);
    this.e = { ...STANDARD, ...o.einstellungen };
    this.f = { ...STANDARD_FRISTEN, ...o.fristen };
    this.uhr = o.uhr ?? standardUhr;
    this.sek = o.sekunden ?? jetztSekunden;
    this.ablageSchluessel = `netz/buzzer/${o.raum.tag}`;
    this.verbinden();
  }

  // ---- Verbindung und Abgleich (wie netz/partie.ts) ----

  private verbinden(): void {
    const offen = new Set(this.pool.relays.map((r) => r.url));
    let geliefert = 0;
    this.abo = this.pool.abonnieren([{ kinds: [KIND_RAUM, KIND_DA], '#t': [this.o.raum.tag] }], {
      ereignis: (e, relay) => {
        (this.vonRelay.get(relay) ?? this.vonRelay.set(relay, new Set()).get(relay)!).add(e.id);
        this.ereignis(e, this.uhr());
      },
      verbunden: (relay) => this.vonRelay.set(relay, new Set()),
      eoseRelay: (relay, fehler) => {
        offen.delete(relay);
        if (!fehler) { geliefert++; void this.nachreichen(relay); }
        if (offen.size === 0 && geliefert > 0 && !this.abgeglichen) {
          this.abgeglichen = true;
          for (const f of this.abgleichWarten.splice(0)) f();
          for (const r of this.runden.values()) this.schritt(r);
        }
      },
    });
  }

  /// Wartet auf den Abgleich mit den Relays (Tests, Oberfläche).
  abgleich(): Promise<void> {
    return this.abgeglichen ? Promise.resolve() : new Promise((r) => this.abgleichWarten.push(r));
  }

  /// Ein Relay hat seinen Stand geliefert: was es von offenen Runden nicht hat, reichen wir nach (signierte, fertige Ereignisse).
  private async nachreichen(relay: string): Promise<void> {
    const hat = this.vonRelay.get(relay) ?? new Set<string>();
    for (const r of this.runden.values()) {
      if (r.fertig || r.abbruch) continue;
      for (const [e] of r.ein) {
        if (this.zu) return;
        if (hat.has(e.id)) continue;
        if ((await this.pool.senden(e, [relay])).ok) hat.add(e.id);
      }
    }
  }

  private lies(e: Ereignis): Nachricht | null {
    try {
      const m = JSON.parse(oeffnen(e.content, this.o.raum.inhalt, raumAad(this.o.raum, e.pubkey))) as Nachricht;
      return m && m.v === 1 && typeof m.typ === 'string' && m.typ.startsWith('bz') ? m : null;
    } catch { return null; }
  }

  /// Jedes Ereignis zählt bei seiner ersten Ankunft (über welches Relay auch immer).
  private ereignis(e: Ereignis, ankunft: number): void {
    if (this.zu || tagWert(e, 't') !== this.o.raum.tag || this.gesehen.has(e.id)) return;
    if (this.gesehen.size > 50000) this.gesehen.clear();
    this.gesehen.add(e.id);
    const m = this.lies(e);
    if (!m) return;
    if (e.kind === KIND_DA) { this.ephemer(e, m, ankunft); return; }
    if (e.kind !== KIND_RAUM || m.typ !== 'bz' || !formOk(m.d) || m.d.von !== e.pubkey) return;
    const r = this.runden.get(m.d.zus);
    if (!r) {
      if (!m.d.zus.startsWith(`${this.o.raum.tag}/buzzer/`)) return;
      const l = this.fremd.get(m.d.zus) ?? [];
      if (l.length < 500 && this.fremd.size < 50) { l.push([e, ankunft]); this.fremd.set(m.d.zus, l); }
      return;
    }
    r.ein.push([e, ankunft]);
    this.datensatz(r, m.d, ankunft);
    this.speichernPlanen();
    this.schritt(r);
  }

  private ephemer(e: Ereignis, m: Nachricht, ankunft: number): void {
    if (e.pubkey === this.ich.pub) return;
    if (m.typ === 'bz-ping' && typeof m.n === 'string' && HEX64.test(m.n)) {
      // nur Mitspielern einer laufenden Runde antworten
      if (this.aktive().some((r) => r.dabei && r.teil.includes(e.pubkey))) this.raus(this.bauen({ v: 1, typ: 'bz-echo', n: m.n, an: e.pubkey }, KIND_DA));
    } else if (m.typ === 'bz-echo' && m.an === this.ich.pub && typeof m.n === 'string') {
      this.lauf.echoErhalten(e.pubkey, `${m.n}|${e.pubkey}`, ankunft);
    }
  }

  // ---- Datensätze einer Runde ----

  private datensatz(r: Runde, d: Signiert, ankunft: number): void {
    const platz = `${d.art}:${d.von}:${(d as { versuch?: number }).versuch ?? 0}`;
    const alt = r.erst.get(platz);
    if (!alt) r.erst.set(platz, d);
    else if (!r.widerspruchVon.has(d.von) && widerspruchGilt(alt, d, d.von)) { r.widerspruchVon.add(d.von); this.o.widerspruch?.({ raumPub: d.von, a: alt, b: d }); }
    switch (d.art) {
      case 'start': case 'startauf': {
        const a = r.sr.annehmen(d, ankunft);
        if (a.ok) (d.art === 'start' ? r.festVon : r.aufVon).add(d.von);
        return;
      }
      case 'signal':
        if (!r.start) r.signalPuffer.push({ r: d as Signiert<Signal>, ankunft });
        else this.signal(r, d as Signiert<Signal>, ankunft);
        return;
      case 'druck': case 'zeit': case 'frueh': case 'beob':
        if (!r.dr) r.puffer.push({ r: d, ankunft });
        else this.druckDatensatz(r, d, ankunft);
        return;
      default: return; // auffaellig wird nie gesendet; Fremdes ignorieren
    }
  }

  private signal(r: Runde, d: Signiert<Signal>, ankunft: number): void {
    if (r.signal || !r.start) return;
    const p = r.sr.signalPruefen(d);
    if (!p.ok) return;
    r.signal = { von: d.von, versuch: d.versuch, ankunft };
    r.versuch = d.versuch;
    // Kam das Signal zu früh nach der Startmarke? Dann kannte der Signalgeber den Zeitpunkt vorher (Hinweis, kein Ausschluss:
    // alle Geräte sollen dieselbe Runde werten).
    if (d.von !== this.ich.pub && !r.laden) {
      const basis = this.basis(r, d.versuch);
      const tol = this.lauf.toleranz(d.von, this.e.obergrenzeMs);
      if (!signalZeitOk(basis, ankunft, p.verzoegerungMs, tol)) r.hinweise.push({ art: 'signal-zu-frueh', von: d.von, wertMs: Math.round(p.verzoegerungMs - tol - (ankunft - basis)) });
    }
    r.dr = new DruckRunde(r.zus, r.start.gueltig, ankunft, { ...this.e, vorherSperre: r.sperreVorher, gleichstandSalz: r.start.samenHex });
    for (const x of r.puffer.splice(0)) this.druckDatensatz(r, x.r, x.ankunft);
    if (r.laden || r.neuGeladen) return; // nach dem Neuladen: Sichtbarkeit wird nicht nachgespielt
    if (!r.dabei || !r.start.gueltig.includes(this.ich.pub)) return;
    const zeigen = () => {
      if (this.zu) return;
      const fertig = (t?: number) => {
        if (r.sichtbarSeit !== null || this.zu) return;
        r.messzeit = t ?? this.uhr();
        r.reaktion.sichtbar();
        r.sichtbarSeit = r.messzeit;
        this.melden(r);
      };
      if (this.o.frage) this.o.frage(r.nr, fertig); else fertig();
    };
    const ausgleich = d.von === this.ich.pub && (this.o.signalgeberAusgleich ?? true) ? signalgeberAusgleich(this.lauf, r.start.gueltig.filter((x) => x !== this.ich.pub)) : 0;
    if (ausgleich > 0) { const h = setTimeout(() => { r.extra.delete(h); zeigen(); }, ausgleich); r.extra.add(h); } else zeigen();
  }

  private druckDatensatz(r: Runde, d: Signiert, ankunft: number): void {
    const dr = r.dr!;
    const a = dr.annehmen(d, ankunft);
    const zaehlt = a.ok || (d.art === 'zeit' && (a.grund === 'unmoeglich' || a.grund === 'gesperrt'));
    if (!zaehlt) return;
    if (d.art === 'druck') {
      r.druckVon.add(d.von);
      const t = Math.max(ankunft, r.signal!.ankunft);
      if (r.ersterDruck === null || t < r.ersterDruck) r.ersterDruck = t;
      if (r.aufgedeckt) this.beobSenden(r); // später Druck: eigene Beobachtung nachliefern
    } else if (d.art === 'zeit') r.zeitVon.add(d.von);
    else if (d.art === 'frueh') r.fruehVon.add(d.von);
    else if (d.art === 'beob') r.beobPaare.add(`${d.von}|${(d as { ueber: string }).ueber}`);
  }

  // ---- Ablauf (wird nach jedem Ereignis und jeder Frist neu bewertet) ----

  private basis(r: Runde, versuch: number): number { return r.startmarke + versuch * (this.e.startBisMs + this.f.signalAusfallMs); }

  private geheim(zus: string, art: string): string {
    return bytesToHex(hmac(sha256, hexToBytes(this.ich.priv), utf8ToBytes(`fasan-spiele/buzzer/v1:${art}:${zus}`)));
  }

  /// Ablauf neu bewerten. Was ein Schritt selbst sendet, kommt sofort wieder herein; statt verschachtelt läuft es dann als nächste
  /// Runde der Schleife.
  private schritt(r: Runde): void {
    if (r.imSchritt) { r.nochmal = true; return; }
    r.imSchritt = true;
    try {
      do { r.nochmal = false; this.schrittEinmal(r); } while (r.nochmal && !this.zu);
    } finally { r.imSchritt = false; }
    if (r.fertig || r.abbruch) this.pingPruefen();
  }

  private schrittEinmal(r: Runde): void {
    this.melden(r);
    if (this.zu || r.laden || !this.abgeglichen || r.fertig || r.abbruch) return;
    const jetzt = this.uhr();
    const ich = this.ich.pub;
    // 1. Start: alle legen fest, dann decken alle auf
    if (!r.start) {
      if (r.dabei && !r.festGesendet) {
        r.festGesendet = true;
        r.startBeginn = jetzt;
        this.sendeDatensatz(r, startFestlegung(this.ich.priv, r.zus, this.geheim(r.zus, 'beitrag'), this.geheim(r.zus, 'signal')));
      }
      const fehlen = r.teil.filter((p) => !r.festVon.has(p));
      if (fehlen.length) {
        // Ohne alle Festlegungen wird nie aufgedeckt (sonst könnte ein Nachzügler den Samen wählen). Neue Runde ohne sie.
        if (jetzt >= r.startBeginn + this.f.startMs) { r.abbruch = { grund: 'fehlt-festlegung', wer: fehlen }; this.melden(r); }
        else this.weckerStellen(r, r.startBeginn + this.f.startMs);
        return;
      }
      if (r.dabei && !r.aufGesendet) {
        r.aufGesendet = true;
        r.aufBeginn = jetzt;
        this.sendeDatensatz(r, startAufdeckung(this.ich.priv, r.zus, this.geheim(r.zus, 'beitrag')));
      }
      r.aufBeginn ??= jetzt;
      if (r.teil.some((p) => !r.aufVon.has(p)) && jetzt < r.aufBeginn + this.f.startMs) { this.weckerStellen(r, r.aufBeginn + this.f.startMs); return; }
      r.start = r.sr.abschluss();
      r.startmarke = r.start.startmarke || jetzt;
      if (r.start.gueltig.length < 2) { r.abbruch = { grund: 'zu-wenige', wer: r.start.ausgeschlossen.map((x) => x.von) }; this.melden(r); return; }
      for (const x of r.signalPuffer.splice(0)) this.signal(r, x.r, x.ankunft);
      if (r.signal) { r.nochmal = true; return; }
    }
    const start = r.start;
    // 2. Signal: der Signalgeber wartet die Zeit aus Samen und seinem Geheimnis ab; fällt er aus, ist der nächste dran
    if (!r.signal) {
      const sg = r.sr.signalgeber(r.versuch);
      if (sg === null || r.versuch >= MAX_VERSUCHE) { r.abbruch = { grund: 'kein-signal', wer: sg ? [sg] : [] }; this.melden(r); return; }
      const basis = this.basis(r, r.versuch);
      if (sg === ich && r.dabei && !r.signalGesendet.has(r.versuch)) {
        const geheim = this.geheim(r.zus, 'signal');
        const zeit = basis + startVerzoegerung(start.samenHex, geheim, this.e);
        if (jetzt >= zeit) {
          r.signalGesendet.add(r.versuch);
          this.sendeDatensatz(r, signalSenden(this.ich.priv, r.zus, geheim, r.versuch));
          r.nochmal = true; // der eigene Datensatz ist schon angenommen
          return;
        }
        this.weckerStellen(r, zeit);
      }
      const ende = basis + this.e.startBisMs + this.f.signalAusfallMs;
      if (jetzt >= ende) { r.versuch++; r.nochmal = true; return; }
      this.weckerStellen(r, ende);
      return;
    }
    // 3. Annahmefenster ab dem ersten Druck; danach aufdecken und eigene Beobachtungen senden
    if (r.ersterDruck === null) {
      const ende = r.signal.ankunft + this.f.ohneDruckMs;
      if (jetzt >= ende) { this.abschliessen(r); return; }
      this.weckerStellen(r, ende);
      return;
    }
    r.fensterEnde = r.ersterDruck + this.e.fensterMs;
    if (!r.aufgedeckt) {
      if (jetzt < r.fensterEnde) { this.weckerStellen(r, r.fensterEnde); return; }
      r.aufgedeckt = true;
      if (r.halt) { const h = r.halt; this.raus(h); this.ereignis(h, jetzt); }
      this.beobSenden(r);
    }
    r.auswertEnde ??= r.fensterEnde + this.f.aufdeckenMs;
    // 4. Fertig, wenn alles da ist oder die Frist um ist
    if (jetzt >= r.auswertEnde! || this.vollstaendig(r)) this.abschliessen(r);
    else this.weckerStellen(r, r.auswertEnde!);
  }

  /// Alle, die gedrückt haben, haben aufgedeckt, und jeder andere gültige Teilnehmer hat sie beobachtet.
  private vollstaendig(r: Runde): boolean {
    const g = r.start!.gueltig;
    const gedrueckt = [...r.druckVon].filter((q) => !r.fruehVon.has(q));
    return gedrueckt.every((q) => r.zeitVon.has(q) && g.every((o) => o === q || r.beobPaare.has(`${o}|${q}`)));
  }

  private abschliessen(r: Runde): void {
    if (r.fertig) return;
    r.fertig = true;
    this.uhrenAus(r);
    if (r.dabei && r.dr && r.teil.length >= 3) {
      const rausch = this.o.rauschMs ?? 30;
      const liste = r.dr.auffaelligkeiten(this.ich.priv, this.lauf).filter((a) => a.grund !== 'unter-schranke' || a.wert >= rausch);
      for (const h of r.hinweise) {
        liste.push(unterschreibe<Auffaellig>(this.ich.priv, { art: 'auffaellig', zus: r.zus, ueber: h.von, grund: 'vor-signal', staerke: 2, wert: h.wertMs }));
      }
      r.auffaellig = liste;
      if (liste.length) this.o.auffaellig?.(r.nr, liste);
    }
    this.pingPruefen();
    this.melden(r);
  }

  private beobSenden(r: Runde): void {
    if (!r.dabei || !r.dr || !r.start?.gueltig.includes(this.ich.pub)) return;
    for (const b of r.dr.beobachtungen(this.ich.priv, this.lauf)) {
      if (r.beobGesendet.has(b.ueber)) continue;
      r.beobGesendet.add(b.ueber);
      this.sendeDatensatz(r, b);
    }
  }

  private weckerStellen(r: Runde, zeit: number): void {
    if (r.weckZeit !== null && r.weckZeit <= zeit && r.wecker) return;
    if (r.wecker) clearTimeout(r.wecker);
    r.weckZeit = zeit;
    r.wecker = setTimeout(() => { r.wecker = null; r.weckZeit = null; this.schritt(r); }, Math.max(0, zeit - this.uhr()) + 1);
  }

  private uhrenAus(r: Runde): void {
    if (r.wecker) clearTimeout(r.wecker);
    r.wecker = null; r.weckZeit = null;
    for (const h of r.extra) clearTimeout(h);
    r.extra.clear();
  }

  // ---- Senden ----

  private bauen(m: Nachricht, kind = KIND_RAUM): Ereignis {
    const inhalt = versiegeln(jsonAuffuellen(JSON.stringify(m)), this.o.raum.inhalt, raumAad(this.o.raum, this.ich.pub));
    return erstelle(this.ich.priv, { kind, tags: [['t', this.o.raum.tag]], content: inhalt, created_at: this.sek() });
  }

  /// An alle Relays; nicht abwarten (zeitkritisch). Wer angenommen hat, wird für das Nachreichen gemerkt.
  private raus(e: Ereignis): void {
    if (this.zu) return;
    void this.pool.senden(e).then((r) => { for (const x of r.je) if (x.ok) (this.vonRelay.get(x.relay) ?? this.vonRelay.set(x.relay, new Set()).get(x.relay)!).add(e.id); });
  }

  /// Erst senden, dann selbst aufnehmen (Ankunft beim eigenen Gerät = Sendezeit).
  private sendeDatensatz(r: Runde, d: Signiert): void {
    if (this.zu || r.laden) return;
    const t = this.uhr();
    const e = this.bauen({ v: 1, typ: 'bz', d });
    this.raus(e);
    this.ereignis(e, t);
  }

  private aktive(): Runde[] { return [...this.runden.values()].filter((r) => !r.fertig && !r.abbruch); }

  /// Ping nur während laufender Runden: einmal an alle, jedes Gegenüber antwortet mit eigenem Echo.
  private pingPruefen(): void {
    const an = new Set(this.aktive().filter((r) => r.dabei).flatMap((r) => r.teil).filter((p) => p !== this.ich.pub));
    if (an.size && !this.pinger && this.f.pingMs > 0 && !this.zu) {
      const ping = () => {
        if (!this.abgeglichen) return;
        const ziel = new Set(this.aktive().filter((r) => r.dabei).flatMap((r) => r.teil).filter((p) => p !== this.ich.pub));
        if (!ziel.size) return;
        const n = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
        const t = this.uhr();
        for (const p of ziel) this.lauf.pingSenden(p, `${n}|${p}`, t);
        this.raus(this.bauen({ v: 1, typ: 'bz-ping', n }, KIND_DA));
      };
      ping();
      this.pinger = setInterval(ping, this.f.pingMs);
    } else if (!an.size && this.pinger) { clearInterval(this.pinger); this.pinger = null; }
  }

  // ---- Ablage (Laden = Nachrechnen) ----

  private speichernPlanen(): void {
    if (!this.o.ablage || this.speichernGeplant) return;
    this.speichernGeplant = true;
    setTimeout(() => { this.speichernGeplant = false; void this.sichern(); }, 0);
  }

  /// Schreibt die Ereignisse (Chiffretext) und Ankunftszeiten der letzten Runden; dazu die eigene, noch zurückgehaltene Aufdeckung.
  async sichern(): Promise<void> {
    const a = this.o.ablage;
    if (!a) return;
    const alt = (await a.lesen<Ablagestand>(this.ablageSchluessel))?.runden ?? {};
    const runden: Record<string, Gespeichert> = { ...alt };
    for (const r of this.runden.values()) if (!r.laden) runden[r.zus] = { nr: r.nr, teil: r.teil, ein: r.ein, halt: r.halt, start: !!r.start, fertig: r.fertig };
    const behalten = Object.entries(runden).sort((x, y) => y[1].nr - x[1].nr).slice(0, RUNDEN_IN_ABLAGE);
    await a.schreiben(this.ablageSchluessel, { v: 1, runden: Object.fromEntries(behalten) } satisfies Ablagestand);
  }

  // ---- Schnittstelle ----

  /// Einer Runde beitreten (alle Geräte mit derselben Nummer und Teilnehmerliste). Stellt nach dem Neuladen den Stand aus der Ablage
  /// her; danach läuft die Runde von selbst: festlegen, aufdecken, Signal, Fenster, Aufdecken der Zeit, Beobachtungen, Ergebnis.
  async runde(nr: number, teilnehmer: readonly string[]): Promise<BuzzerStand> {
    if (!Number.isInteger(nr) || nr < 0) throw new Error('Rundennummer ungültig');
    const teil = [...new Set(teilnehmer)].sort();
    if (teil.length < 2 || teil.some((p) => !HEX64.test(p))) throw new Error('Teilnehmer ungültig');
    const zus = rundenKennung(this.o.raum.tag, nr, teil);
    const da = this.runden.get(zus);
    if (da) return this.standVon(da);
    const vorher = this.nachNr.get(nr - 1);
    const sperreVorher = vorher ? { ...vorher.start?.sperren, ...(vorher.dr && vorher.fertig ? vorher.dr.ergebnis().sperren : {}) } : {};
    const r: Runde = {
      nr, zus, teil, dabei: teil.includes(this.ich.pub), sr: new StartRunde(zus, teil, this.e), ein: [],
      festVon: new Set(), aufVon: new Set(), erst: new Map(), widerspruchVon: new Set(), startBeginn: this.uhr(), aufBeginn: null, festGesendet: false, aufGesendet: false,
      start: null, startmarke: 0, versuch: 0, signalGesendet: new Set(), signalPuffer: [], signal: null, dr: null, puffer: [], ersterDruck: null,
      druckVon: new Set(), zeitVon: new Set(), fruehVon: new Set(), beobPaare: new Set(),
      messzeit: 0, reaktion: null as unknown as Reaktionsuhr, meinDruck: null, gedrueckt: false, sichtbarSeit: null, neuGeladen: false,
      halt: null, fensterEnde: null, aufgedeckt: false, beobGesendet: new Set(), auswertEnde: null, fertig: false, abbruch: null,
      hinweise: [], auffaellig: [], sperreVorher, laden: true, wecker: null, weckZeit: null, imSchritt: false, nochmal: false, extra: new Set(),
    };
    r.reaktion = new Reaktionsuhr(() => r.messzeit, sperreVorher[this.ich.pub] ?? 0);
    this.runden.set(zus, r);
    this.nachNr.set(nr, r);
    // Neuladen: gespeicherte Ereignisse mit ihren damaligen Ankunftszeiten nachspielen
    const g = this.o.ablage ? (await this.o.ablage.lesen<Ablagestand>(this.ablageSchluessel))?.runden?.[zus] : undefined;
    const vorgemerkt = [...(g?.ein ?? []), ...(this.fremd.get(zus) ?? [])].sort((a, b) => a[1] - b[1]);
    this.fremd.delete(zus);
    for (const [e, t] of vorgemerkt) this.ereignis(e, t);
    if (g?.halt) r.halt = g.halt;
    // Laden = Nachrechnen: war der Start (bzw. die Runde) schon abgeschlossen, steht alles sofort wieder da, auch ohne Relay
    if (g?.start && r.start === null) {
      r.start = r.sr.abschluss();
      r.startmarke = r.start.startmarke;
      for (const x of r.signalPuffer.splice(0)) this.signal(r, x.r, x.ankunft);
    }
    this.wiederherstellen(r);
    if (g?.fertig) r.fertig = true;
    r.laden = false;
    this.pingPruefen();
    this.schritt(r);
    return this.standVon(r);
  }

  /// Nach dem Nachspielen: was dieses Konto schon gesendet hatte, nicht doppelt senden; Fristen ab den damaligen Zeitpunkten.
  private wiederherstellen(r: Runde): void {
    const eigene = r.ein.filter(([e]) => e.pubkey === this.ich.pub).map(([e, t]) => ({ d: (this.lies(e) as { d: Signiert }).d, t }));
    for (const { d, t } of eigene) {
      if (d.art === 'start') { r.festGesendet = true; r.startBeginn = Math.min(r.startBeginn, t); }
      else if (d.art === 'startauf') { r.aufGesendet = true; r.aufBeginn = t; }
      else if (d.art === 'signal') r.signalGesendet.add((d as Signiert<Signal>).versuch);
      else if (d.art === 'druck') r.gedrueckt = true;
      else if (d.art === 'frueh') { r.gedrueckt = true; r.meinDruck = { art: 'frueh' }; }
      else if (d.art === 'zeit') r.aufgedeckt = true;
      else if (d.art === 'beob') r.beobGesendet.add((d as { ueber: string }).ueber);
    }
    if (r.halt) {
      const z = (this.lies(r.halt) as { d: Signiert<ZeitAufdeckung> } | null)?.d;
      if (z) r.meinDruck = { art: 'zeit', zeitMs: z.zeitMs };
    }
    // eigene Aufdeckung schon gesendet, oder Beobachtungen ohne zurückgehaltene Aufdeckung (nicht gedrückt): Fenster war schon zu
    if (r.beobGesendet.size && !r.halt) r.aufgedeckt = true;
    // Die Frage war schon da und es wurde nicht gedrückt: Messbeginn ist verloren, in dieser Runde kein Druck mehr
    const signalDa = r.ein.some(([e]) => (this.lies(e) as { d?: Signiert } | null)?.d?.art === 'signal');
    if (signalDa && !r.gedrueckt) r.neuGeladen = true;
    if (r.ein.length && !eigene.length) r.startBeginn = Math.min(r.startBeginn, r.ein[0]![1]);
  }

  /// Buzzer drücken. zeitpunkt = Zeitstempel des Eingabeereignisses (gleiche Uhr wie `uhr`), sonst jetzt.
  /// Vor der sichtbaren Frage ist es ein Frühdruck (Ausschluss, Sperrzeit in der nächsten Runde).
  druecken(nr: number, zeitpunkt?: number): DruckAntwort {
    const r = this.nachNr.get(nr);
    if (!r) return { art: 'ungueltig', grund: 'keine-runde' };
    if (!r.dabei || (r.start && !r.start.gueltig.includes(this.ich.pub))) return { art: 'ungueltig', grund: 'nicht-dabei' };
    if (!this.abgeglichen) return { art: 'ungueltig', grund: 'nicht-abgeglichen' };
    if (r.fertig || r.abbruch || r.aufgedeckt) return { art: 'ungueltig', grund: 'vorbei' };
    if (r.neuGeladen) return { art: 'ungueltig', grund: 'neu-geladen' };
    if (r.gedrueckt) return null;
    r.messzeit = zeitpunkt ?? this.uhr();
    const a = r.reaktion.druck();
    if (!a || a.art === 'gesperrt') return a;
    r.gedrueckt = true;
    r.meinDruck = a;
    if (a.art === 'frueh') { this.sendeDatensatz(r, fruehMelden(this.ich.priv, r.zus)); return a; }
    const salz = this.geheim(r.zus, 'salz');
    // Druck sofort senden; die Aufdeckung gleich mit bauen, aber erst nach dem Fenster senden (liegt bis dahin nur verschlüsselt vor)
    this.sendeDatensatz(r, druckFestlegung(this.ich.priv, r.zus, a.zeitMs, salz));
    r.halt = this.bauen({ v: 1, typ: 'bz', d: zeitAufdecken(this.ich.priv, r.zus, a.zeitMs, salz) });
    this.speichernPlanen();
    this.schritt(r);
    return a;
  }

  private standVon(r: Runde): BuzzerStand {
    const phase: BuzzerPhase = r.abbruch ? 'abgebrochen' : r.fertig ? 'fertig' : r.aufgedeckt ? 'auswerten' : r.signal ? 'frage'
      : r.start ? 'warten' : r.teil.every((p) => r.festVon.has(p)) ? 'aufdecken' : 'festlegen';
    return {
      nr: r.nr, zus: r.zus, phase, ich: this.ich.pub, dabei: r.dabei, teilnehmer: r.teil, start: r.start,
      signalgeber: r.start && r.start.gueltig.length >= 2 ? r.sr.signalgeber(r.signal?.versuch ?? r.versuch) : null,
      versuch: r.signal?.versuch ?? r.versuch, sichtbarSeit: r.sichtbarSeit, meinDruck: r.meinDruck,
      ergebnis: r.dr && (r.aufgedeckt || r.fertig) ? r.dr.ergebnis() : null,
      abbruch: r.abbruch, hinweise: [...r.hinweise], auffaellig: [...r.auffaellig], neuGeladen: r.neuGeladen,
    };
  }

  stand(nr: number): BuzzerStand | null { const r = this.nachNr.get(nr); return r ? this.standVon(r) : null; }

  /// Meldet jede Änderung einer Runde (gebündelt je Mikroaufgabe).
  beobachten(f: (s: BuzzerStand) => void): () => void { this.beobachter.add(f); return () => this.beobachter.delete(f); }

  private melden(r: Runde): void {
    if (this.zu || r.laden) return;
    this.geaendert.add(r);
    if (this.meldenGeplant) return;
    this.meldenGeplant = true;
    queueMicrotask(() => {
      this.meldenGeplant = false;
      const l = [...this.geaendert];
      this.geaendert.clear();
      if (this.zu) return;
      for (const x of l) { const s = this.standVon(x); for (const b of this.beobachter) b(s); }
    });
  }

  /// Gemessene Umlaufzeit zu einem Mitspieler (Diagnose, Tests)
  rtt(pub: string): number | null { return this.lauf.rtt(pub); }

  /// App kam in den Vordergrund: Verbindungen sofort erneuern.
  wecken(): void { this.pool.wecken(); }

  async schliessen(): Promise<void> {
    if (this.zu) return;
    await this.sichern();
    this.zu = true;
    for (const r of this.runden.values()) this.uhrenAus(r);
    if (this.pinger) clearInterval(this.pinger);
    this.abo?.schliessen();
    if (this.eigenerPool) this.pool.schliessen();
    this.beobachter.clear();
  }
}
