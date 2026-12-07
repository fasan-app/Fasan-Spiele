// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Sicht auf einen Raum für die Oberfläche (ohne Svelte, voll testbar): macht aus dem Stand einer Online-Partie
// (netz/partie.ts) und dem Zustand der Relays ein flaches Bild: Phase (lädt, Lobby, läuft, vorbei), Teilnehmer, wer ziehen darf
// und warum nicht, ob Start möglich ist, und ein ruhiger Verbindungsstatus. Die Ansicht rechnet nichts davon selbst nach.
//
// Regeln (Beschluss 03.12.): Gezogen und gestartet wird erst nach dem Abgleich mit den Relays, nie ohne Verbindung (ein Gerät ohne
// Netz kennt den Zug des anderen nicht und würde auf altem Stand schreiben). Was offline bleibt, ist sichtbar: Stand und Verlauf
// liegen im Gerät, die Ansicht zeigt „Keine Verbindung“ und lässt nur das Zusehen zu. MPL-2.0
import type { PartieGriff } from './dienst';
import type { Mitspieler, Stand, StartGrund, ZugAntwort, ZugGrund } from './partie';

export type NetzLage = 'verbinde' | 'verbunden' | 'offline';
export type Phase = 'laedt' | 'lobby' | 'laeuft' | 'vorbei';
/// Warum die Person gerade nicht ziehen darf (null = darf)
export type Sperre = 'laedt' | 'keine-partie' | 'zuschauer' | 'vorbei' | 'nicht-am-zug' | 'offline' | null;
/// Warum „Start“ nicht geht (null = geht)
export type StartHinweis = 'laedt' | 'offline' | 'zu-wenige' | 'laeuft-noch' | null;

export interface Teilnehmer {
  pub: string;
  /// Konto-Schlüssel (in der Begrüßung vom Konto bestätigt); für Freundschaftsanfragen aus dem Raum
  konto: string;
  name: string;
  farbe: number;
  anwesend: boolean;
  bereit: boolean;
  ich: boolean;
  /// sitzt in der laufenden (oder letzten) Partie
  dabei: boolean;
}

export interface Lage<S, Z> {
  phase: Phase;
  stand: Stand<S, Z>;
  teilnehmer: Teilnehmer[];
  netz: NetzLage;
  /// Platz in der Sitzordnung der Partie, null wenn man nur zusieht
  meinPlatz: number | null;
  amZugPlatz: number | null;
  ziehenDarf: boolean;
  sperre: Sperre;
  kannStarten: boolean;
  startHinweis: StartHinweis;
  /// wie viele schon bereit sind (ich zählt immer mit, wer startet)
  bereitAnzahl: number;
  ichBereit: boolean;
}

export interface SichtOptionen {
  /// Spielerzahl des Spiels
  min: number;
  max: number;
  /// ms, bis ohne offenes Relay „offline“ statt „verbinde“ gezeigt wird (nach einem Abbruch; Standard 1500)
  frist?: number;
  /// ms für den ersten Aufbau (Standard 6000)
  startFrist?: number;
}

export type ZugErgebnis = ZugAntwort | { ok: false; grund: Exclude<Sperre, null> };
export type StartErgebnis = { ok: true; partie: string } | { ok: false; grund: StartGrund | 'offline' | 'laedt' };

const platzVon = (ids: readonly string[], pub: string) => { const i = ids.indexOf(pub); return i < 0 ? null : i; };

export class RaumSicht<S, Z> {
  private beobachter = new Set<(l: Lage<S, Z>) => void>();
  private netz: NetzLage = 'verbinde';
  private uhr: ReturnType<typeof setTimeout> | null = null;
  private ab: (() => void)[] = [];
  private zu = false;
  private letzte: Lage<S, Z>;

  constructor(private readonly griff: PartieGriff<S, Z>, private readonly o: SichtOptionen) {
    this.letzte = this.bauen();
    this.ab.push(griff.beobachten(() => this.melden()));
    this.ab.push(griff.verbindungBeobachten(() => this.verbindungGeaendert()));
    this.verbindungGeaendert();
  }

  private offen(): number { return this.griff.verbindung().offen; }

  private verbindungGeaendert(): void {
    if (this.zu) return;
    if (this.offen() > 0) {
      if (this.uhr) clearTimeout(this.uhr);
      this.uhr = null;
      this.netz = 'verbunden';
    } else if (!this.uhr && this.netz !== 'offline') {
      // erst nach einer Frist „offline“: ein kurzer Abbruch mit sofortigem Wiederverbinden flackert nicht
      this.netz = this.netz === 'verbunden' ? 'verbinde' : this.netz;
      this.uhr = setTimeout(() => { this.uhr = null; if (!this.zu && this.offen() === 0) { this.netz = 'offline'; this.melden(); } },
        this.letzte.netz === 'verbunden' ? (this.o.frist ?? 1500) : (this.o.startFrist ?? 6000));
    }
    this.melden();
  }

  private bauen(): Lage<S, Z> {
    const st = this.griff.aktuell;
    const offen = this.offen() > 0;
    const kopf = st.kopf;
    const phase: Phase = kopf ? (st.ende ? 'vorbei' : 'laeuft') : st.abgeglichen ? 'lobby' : 'laedt';
    const ids = kopf?.spieler ?? [];
    const meinPlatz = platzVon(ids, st.ich);
    const amZugPlatz = st.amZug ? platzVon(ids, st.amZug) : null;
    const teilnehmer: Teilnehmer[] = st.mitglieder.map((m: Mitspieler) => ({
      pub: m.pub, konto: m.konto, name: m.name, farbe: m.farbe, anwesend: m.anwesend, bereit: m.bereit, ich: m.ich, dabei: ids.includes(m.pub),
    }));
    let sperre: Sperre;
    if (!st.abgeglichen) sperre = 'laedt';
    else if (!kopf) sperre = 'keine-partie';
    else if (meinPlatz === null) sperre = 'zuschauer';
    else if (st.ende) sperre = 'vorbei';
    else if (!this.griff.jederDarf && st.amZug !== st.ich) sperre = 'nicht-am-zug';
    else if (!offen) sperre = 'offline';
    else sperre = null;
    const andere = teilnehmer.filter((x) => !x.ich && x.bereit).length;
    const bereitAnzahl = 1 + Math.min(andere, this.o.max - 1);
    let startHinweis: StartHinweis = null;
    if (!st.abgeglichen) startHinweis = 'laedt';
    else if (!offen) startHinweis = 'offline';
    else if (kopf && !st.ende) startHinweis = 'laeuft-noch';
    else if (bereitAnzahl < this.o.min) startHinweis = 'zu-wenige';
    return {
      phase, stand: st, teilnehmer, netz: this.netz, meinPlatz, amZugPlatz,
      ziehenDarf: sperre === null, sperre, kannStarten: startHinweis === null, startHinweis, bereitAnzahl,
      ichBereit: teilnehmer.find((x) => x.ich)?.bereit ?? false,
    };
  }

  get lage(): Lage<S, Z> { return this.letzte; }

  private melden(): void {
    if (this.zu) return;
    this.letzte = this.bauen();
    for (const b of [...this.beobachter]) b(this.letzte);
  }

  beobachten(f: (l: Lage<S, Z>) => void): () => void {
    this.beobachter.add(f);
    f(this.letzte);
    return () => this.beobachter.delete(f);
  }

  /// Einziger Weg für einen Zug aus der Oberfläche; prüft Verbindung und Abgleich, danach die Zugkette.
  async zug(z: Z): Promise<ZugErgebnis> {
    const l = this.bauen();
    if (l.sperre) return { ok: false, grund: l.sperre };
    return this.griff.zug(z);
  }

  /// Reaktionsrunden dieses Raums (Spiel „Buzzer“) über dieselben Verbindungen
  buzzer(o?: Parameters<PartieGriff<S, Z>['buzzer']>[0]) { return this.griff.buzzer(o); }

  async bereit(b: boolean): Promise<boolean> {
    if (this.offen() === 0) return false;
    return this.griff.bereit(b);
  }

  /// Startet eine Partie mit mir und den Bereiten (höchstens max). Zu wenige: nichts wird geschrieben.
  async starten(): Promise<StartErgebnis> {
    const l = this.bauen();
    if (l.startHinweis === 'offline') return { ok: false, grund: 'offline' };
    if (l.startHinweis) return { ok: false, grund: l.startHinweis };
    const andere = l.teilnehmer.filter((x) => !x.ich && x.bereit).slice(0, this.o.max - 1).map((x) => x.pub);
    return this.griff.neuePartie([l.stand.ich, ...andere]);
  }

  /// App kam in den Vordergrund oder das Netz ist wieder da.
  wecken(): void { this.griff.wecken(); }

  async schliessen(): Promise<void> {
    if (this.zu) return;
    this.zu = true;
    if (this.uhr) clearTimeout(this.uhr);
    this.ab.forEach((a) => a());
    this.beobachter.clear();
    await this.griff.schliessen();
  }
}

export const zugGrundText = (g: ZugGrund | Exclude<Sperre, null>): string => g;
