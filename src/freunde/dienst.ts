// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Freundesystem: Dienst. Verbindet den Zustandsautomaten (stand.ts) mit Relays (nostr.ts), Umschlägen (umschlag.ts) und dem
// verschlüsselten Tresor (konto.ts). Es verbindet sich nichts, bevor `starten()` gerufen wird, und nichts, solange es kein Konto gibt.
// Gespeichert wird alles (Freunde, Chats, Blockliste, Meldungen) nur im Tresor des Geräts (AES-GCM, nicht exportierbarer Schlüssel),
// auf den Relays liegen nur Umschläge (umschlag.ts). Mehrere Geräte desselben Kontos teilen die Freundesliste noch nicht (offen). MPL-2.0
import { kontoLaden, type Konto, type Tresor } from '../konto/konto';
import { einladungLesen } from '../netz/raum';
import { jetztSekunden, RelayPool, type Ereignis, type RelayOptionen } from '../netz/nostr';
import { auspacken, einpacken, neueKennung } from './umschlag';
import { FreundeStand, type Ausgang, type Ich } from './stand';
import { freundescode, freundescodeLesen, freundesLink, type CodeProblem } from './code';
import { paarSchluessel } from './meldung';
import { KIND_UMSCHLAG, GRENZEN, leereDaten, type ChatNachricht, type Daten, type Einladung, type Freund, type MeldeGrund, type Meldeobjekt, type Pub, type Reaktion, type Rumpf } from './typen';
import type { AktionFehler } from './stand';

export interface FreundeOptionen {
  kontoTresor: Tresor;
  /// verschlüsselte Ablage der Freundesdaten
  ablage: Tresor;
  relays: readonly string[];
  relayOptionen?: RelayOptionen;
  /// Anfang der Freundeslinks (Seite, auf der die App läuft)
  basis?: string;
  jetzt?: () => number;
  /// Takt für „zuletzt gesehen“ und Aufräumen (ms); 0 = aus (Tests)
  takt?: number;
  /// Takt für erneutes Senden aus der Warteschlange (ms)
  nachsenden?: number;
}

export interface Ansicht {
  ich: { pub: Pub; name: string; farbe: number } | null;
  freunde: Freund[];
  eingehend: Freund[];
  ausgehend: Freund[];
  einladungen: (Einladung & { vonName: string })[];
  blockierte: { pub: Pub; zeit: number; name: string }[];
  zaehler: { anfragen: number; einladungen: number; ungelesen: number; summe: number };
  /// Umschläge, die auf eine Verbindung warten
  ausstehend: number;
}

export type Fehler = AktionFehler | 'kein-konto' | CodeProblem | 'schlüssel' | 'einladung-ungueltig';
export type Ergebnis<T = object> = ({ ok: true } & T) | { ok: false; grund: Fehler };


export class FreundeDienst {
  readonly stand = new FreundeStand();
  private konto: (Konto & { geraet: string }) | null = null;
  private pool: RelayPool | null = null;
  private abo: { schliessen(): void } | null = null;
  private hoerer = new Set<() => void>();
  private relays: string[];
  private offenerChat: Pub | undefined;
  private speichernUhr: ReturnType<typeof setTimeout> | null = null;
  private uhr: ReturnType<typeof setInterval> | null = null;
  private nachUhr: ReturnType<typeof setInterval> | null = null;
  private laeuft = false;
  private fertigeKette: Promise<unknown> = Promise.resolve();
  private gesendetBei = new Map<string, number>();

  constructor(private readonly o: FreundeOptionen) { this.relays = [...o.relays]; }

  private jetzt = (): number => (this.o.jetzt ?? jetztSekunden)();
  private get d(): Daten { return this.stand.d; }

  // ---- Start und Ende ----

  /// Lädt das Konto und die Ablage und verbindet sich. 'kein-konto': nichts geschieht (keine Verbindung).
  async starten(): Promise<'ok' | 'kein-konto'> {
    if (this.laeuft) return 'ok';
    this.konto = (await kontoLaden(this.o.kontoTresor)) ?? null;
    if (!this.konto) return 'kein-konto';
    const roh = await this.o.ablage.lesen();
    let d: Daten = leereDaten();
    try { if (roh) d = { ...leereDaten(), ...(JSON.parse(roh) as Daten) }; } catch { d = leereDaten(); }
    if (d.konto && d.konto !== this.konto.pub) d = leereDaten(); // anderes Konto: nie fremde Freunde zeigen
    d.konto = this.konto.pub;
    this.stand.d = d;
    this.laeuft = true;
    this.stand.aufraeumen(this.jetzt());
    this.pool = new RelayPool(this.relays, this.o.relayOptionen);
    const k = this.konto;
    const seit = Math.max(0, (d.sync || this.jetzt() - 14 * 24 * 3600) - 3 * 3600);
    this.abo = this.pool.abonnieren([{ kinds: [KIND_UMSCHLAG], '#p': [k.pub], since: seit }], {
      ereignis: (e) => { void this.kette(async () => { const i = this.meinIch(); if (i) await this.empfangen(i, e); }); },
      eose: () => { this.kette(async () => { this.d.sync = Math.max(this.d.sync, this.jetzt()); this.geaendert(); }); },
    });
    const takt = this.o.takt ?? 60000;
    if (takt > 0) this.uhr = setInterval(() => { this.kette(() => this.takt()); }, takt);
    const nach = this.o.nachsenden ?? 15000;
    if (nach > 0) this.nachUhr = setInterval(() => { this.kette(() => this.nachsenden()); }, nach);
    this.kette(async () => { await this.sendenAlle(this.stand.gesehenSenden(this.jetzt())); await this.nachsenden(); });
    this.geaendert();
    return 'ok';
  }

  private ich(k: Konto): Ich { return { pub: k.pub, name: k.name, farbe: k.farbe, relays: this.relays.slice(0, GRENZEN.relaysMax) }; }
  private meinIch(): Ich | null { return this.konto ? this.ich(this.konto) : null; }

  /// Name oder Farbe des Kontos wurden geändert.
  async kontoNeuLesen(): Promise<void> { this.konto = (await kontoLaden(this.o.kontoTresor)) ?? this.konto; this.geaendert(); }
  relaysSetzen(relays: readonly string[]): void { this.relays = [...relays]; }

  /// Warten, bis alles bisher Angestoßene (Empfang, Senden, Speichern) fertig ist (Tests und Abschluss).
  async fertig(): Promise<void> { await this.fertigeKette; await this.sichern(); }

  async beenden(): Promise<void> {
    this.laeuft = false;
    if (this.uhr) clearInterval(this.uhr);
    if (this.nachUhr) clearInterval(this.nachUhr);
    this.uhr = this.nachUhr = null;
    await this.fertigeKette.catch(() => undefined);
    this.abo?.schliessen(); this.abo = null;
    await this.sichern();
    this.pool?.schliessen(); this.pool = null;
  }

  wecken(): void { this.pool?.wecken(); }
  verbindung(): { offen: number; gesamt: number } { return this.pool?.zaehlen() ?? { offen: 0, gesamt: 0 }; }
  verbindungBeobachten(f: () => void): () => void { return this.pool?.zustandBeobachten(f) ?? (() => undefined); }

  // ---- Beobachten ----

  beobachten(f: () => void): () => void { this.hoerer.add(f); return () => this.hoerer.delete(f); }
  private geaendert(): void {
    for (const h of [...this.hoerer]) h();
    if (this.speichernUhr) return;
    this.speichernUhr = setTimeout(() => { this.speichernUhr = null; void this.sichern(); }, 120);
  }
  private async sichern(): Promise<void> {
    if (this.speichernUhr) { clearTimeout(this.speichernUhr); this.speichernUhr = null; }
    if (!this.konto) return;
    await this.o.ablage.schreiben(JSON.stringify(this.d));
  }

  /// Alles in einer Reihe abarbeiten: kein Wettlauf zwischen Empfang, Aktionen und Speichern.
  private kette(f: () => Promise<unknown>): Promise<unknown> {
    const n = this.fertigeKette.then(f).catch(() => undefined);
    this.fertigeKette = n;
    return n;
  }

  ansicht(): Ansicht {
    const jetzt = this.jetzt(), s = this.stand;
    const name = (p: Pub) => s.freund(p)?.name ?? '';
    return {
      ich: this.konto ? { pub: this.konto.pub, name: this.konto.name, farbe: this.konto.farbe } : null,
      freunde: s.freunde().map((f) => ({ ...f })), eingehend: s.eingehend().map((f) => ({ ...f })), ausgehend: s.ausgehend().map((f) => ({ ...f })),
      einladungen: s.einladungen(jetzt).map((e) => ({ ...e, vonName: name(e.von) })),
      blockierte: s.blockierte(), zaehler: s.zaehler(jetzt), ausstehend: this.d.warteschlange.length,
    };
  }
  chat(pub: Pub): ChatNachricht[] { return this.stand.chat(pub).map((n) => ({ ...n })); }
  meldungen(): Meldeobjekt[] { return this.d.meldungen; }
  meinCode(): string { return this.konto ? freundescode(this.konto.pub, this.relays.slice(0, GRENZEN.relaysMax)) : ''; }
  meinLink(): string { return this.konto ? freundesLink(this.konto.pub, this.relays.slice(0, GRENZEN.relaysMax), this.o.basis ?? '') : ''; }

  // ---- Empfangen ----

  private async empfangen(ich: Ich, e: Ereignis): Promise<void> {
    if (!this.konto || !this.stand.neuerUmschlag(e.id)) return;
    const a = auspacken(this.konto.priv, ich.pub, e);
    if (!a) { this.geaendert(); return; }
    const w = this.stand.empfangen(ich, a.von, a.rumpf, a.siegel, this.jetzt(), this.offenerChat);
    if (w.folge === 'angewendet' && this.offenerChat === a.von) this.stand.lesen(a.von);
    this.geaendert();
    await this.sendenAlle(w.antworten);
  }

  /// Der geöffnete Chat zählt nicht als ungelesen.
  chatOeffnen(pub: Pub | undefined): void { this.offenerChat = pub; if (pub) { this.stand.lesen(pub); this.geaendert(); } }

  // ---- Senden ----

  private rumpf(a: Ausgang, ich: Ich): Rumpf {
    return { ...a.felder, v: 1, typ: a.typ, id: a.id ?? neueKennung(), an: a.an, t: this.jetzt() } as Rumpf;
  }

  private async sendenAlle(antworten: Ausgang[]): Promise<void> {
    const k = this.konto, ich = this.meinIch();
    if (!k || !ich) return;
    for (const a of antworten) {
      const g = einpacken(k.priv, a.an, this.rumpf(a, ich), this.jetzt());
      const extra = (this.stand.freund(a.an)?.relays ?? []).filter((u) => !this.relays.includes(u));
      const ziele = [...this.relays, ...extra];
      this.d.warteschlange.push({ umschlag: g.umschlag, relays: ziele, zeit: this.jetzt() });
      if (this.d.warteschlange.length > GRENZEN.warteschlangeMax) this.d.warteschlange.shift();
    }
    this.geaendert();
    await this.nachsenden();
  }

  /// Schickt alles aus der Warteschlange ab; was ein Relay angenommen hat, ist erledigt.
  private async nachsenden(): Promise<void> {
    if (!this.pool || !this.laeuft) return;
    const jetzt = this.jetzt();
    this.d.warteschlange = this.d.warteschlange.filter((w) => jetzt - w.zeit < GRENZEN.warteschlangeFrist);
    for (const w of [...this.d.warteschlange]) {
      const letzte = this.gesendetBei.get(w.umschlag.id) ?? 0;
      if (Date.now() - letzte < 3000) continue;
      this.gesendetBei.set(w.umschlag.id, Date.now());
      if (await this.zustellen(w.umschlag, w.relays)) this.d.warteschlange = this.d.warteschlange.filter((x) => x !== w);
    }
    this.geaendert();
  }

  private async zustellen(u: Ereignis, ziele: string[]): Promise<boolean> {
    if (!this.pool) return false;
    const meine = ziele.filter((z) => this.relays.includes(z));
    const fremde = ziele.filter((z) => !this.relays.includes(z));
    const erg: boolean[] = [];
    erg.push((await this.pool.senden(u, meine.length ? meine : undefined)).ok);
    if (fremde.length) {
      const p = new RelayPool(fremde, this.o.relayOptionen);
      try { erg.push((await p.senden(u)).ok); } finally { p.schliessen(); }
    }
    return erg.some(Boolean);
  }

  private async takt(): Promise<void> {
    const jetzt = this.jetzt();
    if (this.stand.aufraeumen(jetzt)) this.geaendert();
    await this.sendenAlle(this.stand.gesehenSenden(jetzt));
  }

  // ---- Aktionen ----

  private async aktion<T extends object>(f: (ich: Ich, jetzt: number) => { ok: true; antworten: Ausgang[] } & T | { ok: false; grund: AktionFehler }): Promise<Ergebnis<T>> {
    return (await this.kette(async () => {
      const ich = this.meinIch();
      if (!ich) return { ok: false, grund: 'kein-konto' } as const;
      const r = f(ich, this.jetzt());
      if (!r.ok) return r;
      this.geaendert();
      await this.sendenAlle(r.antworten);
      const { antworten: _a, ...rest } = r;
      return rest as { ok: true } & T;
    })) as Ergebnis<T> ?? { ok: false, grund: 'unbekannt' };
  }

  /// Anfrage an einen Freundescode oder -link. Neue Anfrage, annehmen (hat er schon gefragt) oder Fehlergrund.
  anfrageAnCode(eingabe: string): Promise<Ergebnis<{ pub: Pub }>> {
    const c = freundescodeLesen(eingabe);
    if ('problem' in c) return Promise.resolve({ ok: false, grund: c.problem });
    return this.anfrageAnKonto(c.pub, c.relays);
  }

  /// Anfrage an ein Konto, dessen Schlüssel ich schon kenne (aus einem gemeinsamen Raum). Name/Farbe: Anzeige-Hinweis bis zur Antwort.
  anfrageAnKonto(pub: Pub, relays: string[] = [], name = '', farbe = 0): Promise<Ergebnis<{ pub: Pub }>> {
    return this.aktion((ich, jetzt) => {
      const r = this.stand.anfrageSenden(ich, pub, relays, jetzt, name, farbe);
      return r.ok ? { ...r, pub } : r;
    });
  }
  annehmen(pub: Pub): Promise<Ergebnis> { return this.aktion((ich, jetzt) => this.stand.annehmen(ich, pub, jetzt)); }
  ablehnen(pub: Pub): Promise<Ergebnis> { return this.aktion((_i, jetzt) => this.stand.ablehnen(pub, jetzt)); }
  zurueckziehen(pub: Pub): Promise<Ergebnis> { return this.aktion(() => this.stand.zurueckziehen(pub)); }
  entfernen(pub: Pub): Promise<Ergebnis> { return this.aktion(() => this.stand.entfernen(pub)); }
  blockieren(pub: Pub, name = ''): Promise<Ergebnis> { return this.aktion((ich, jetzt) => this.stand.blockieren(pub, name, jetzt, ich.pub)); }
  entblocken(pub: Pub): Promise<Ergebnis> { return this.aktion(() => this.stand.entblocken(pub)); }
  nachricht(pub: Pub, text: string): Promise<Ergebnis<{ id: string }>> { return this.aktion((_i, jetzt) => this.stand.nachrichtSenden(pub, text, jetzt)); }
  reaktion(pub: Pub, code: Reaktion): Promise<Ergebnis<{ id: string }>> { return this.aktion((_i, jetzt) => this.stand.reaktionSenden(pub, code, jetzt)); }
  zeigeMich(pub: Pub, an: boolean): Promise<Ergebnis> { return this.aktion((_i, jetzt) => this.stand.zeigeMich(pub, an, jetzt)); }
  einladungVerwerfen(id: string): void { this.stand.einladungVerwerfen(id); this.geaendert(); }

  /// Freund in einen Raum einladen. `raum` = Einladungslink oder -code des Raums (netz/dienst.ts raumErstellen).
  einladen(pub: Pub, raum: string): Promise<Ergebnis> {
    const l = einladungLesen(raum);
    if (!('raum' in l)) return Promise.resolve({ ok: false, grund: 'einladung-ungueltig' });
    const code = /#\/raum\/([A-Za-z0-9_-]+)/.exec(raum)?.[1] ?? raum.trim();
    return this.aktion((_i, jetzt) => this.stand.einladen(pub, l.raum.spiel, code, jetzt));
  }

  /// Meldeobjekt nur lokal speichern (nichts senden).
  melden(pub: Pub, grund: MeldeGrund): Promise<Ergebnis<{ meldung: Meldeobjekt }>> {
    return this.aktion((_i, jetzt) => {
      let konv: string | null = null;
      try { konv = this.konto ? paarSchluessel(this.konto.priv, pub) : null; } catch { konv = null; }
      return this.stand.melden(pub, grund, jetzt, konv);
    });
  }

  /// Zähler ohne Ablaufprüfung für Plaketten
  get hatAktivitaet(): boolean { const f = this.d.freunde; return Object.keys(f).length > 0 || Object.keys(this.d.blockiert).length > 0; }
}
