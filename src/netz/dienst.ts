// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Schnittstelle für die Oberfläche: Konto, Räume, Online-Partien in einem Objekt. Die Oberfläche braucht nichts
// von Nostr, Schlüsseln oder Verschlüsselung zu wissen. Alles Geheime liegt verschlüsselt im Tresor (konto.ts), die Partien im
// Gerätespeicher als Chiffretext (partie.ts). Rückgaben sind Codes, Texte dazu über netz/texte.ts. MPL-2.0
import * as speicher from '../kern/speicher';
import type { Regeln } from '../kern/regeln';
import {
  IdbTresor, kontoAnlegen, kontoEreignis, kontoEreignisLesen, KontoAusnahme, kontoLaden, kontoSpeichern, kontoWiederherstellen,
  kontoZusammenfuehren, KIND_DATEN, KONTO_T, mitFarbe, mitName, type Konto, type KontoInhalt, type Tresor,
} from '../konto/konto';
import { Raumliste, type RaumEintrag } from '../konto/raeume';
import { RelayPool, STANDARD_RELAYS, type RelayOptionen } from './nostr';
import { OnlinePartie, type Ablage, type Mitspieler, type Stand, type StartGrund, type ZugAntwort } from './partie';
import { einladungsLink, neuerRaum, type EinladungsProblem } from './raum';

export type KontoStatus = { angemeldet: false } | { angemeldet: true; pub: string; name: string; farbe: number; hatWoerter: boolean };

/// Was die Oberfläche von einem Raum sieht (ohne Schlüssel).
export type RaumInfo = Omit<RaumEintrag, 'schluessel'>;

export interface PartieGriff<S, Z> {
  readonly tag: string;
  readonly aktuell: Stand<S, Z>;
  zug(z: Z): Promise<ZugAntwort>;
  beobachten(f: (s: Stand<S, Z>) => void): () => void;
  anwesende(): Mitspieler[];
  bereit(b: boolean): Promise<boolean>;
  /// neue Partie mit den Optionen des Raums (raumErstellen); Spieler: alle Bereiten oder angegeben
  neuePartie(spieler?: string[]): Promise<{ ok: true; partie: string } | { ok: false; grund: StartGrund }>;
  /// Relays sofort neu verbinden (App kam in den Vordergrund, Netz ist wieder da)
  wecken(): void;
  verbindung(): { offen: number; gesamt: number };
  verbindungBeobachten(f: () => void): () => void;
  schliessen(): Promise<void>;
}

export interface DienstOptionen {
  kontoTresor?: Tresor;
  raumTresor?: Tresor;
  ablage?: Ablage;
  /// Relays für neue Räume und das Konto-Ereignis (Standard wie Split)
  relays?: readonly string[];
  /// Anfang der Einladungslinks (Standard: EINLADUNG_BASIS). Die Oberfläche gibt die Adresse der laufenden Seite an.
  basis?: string;
  relayOptionen?: RelayOptionen;
  /// Anwesenheitstakt der Partien (ms)
  takt?: number;
  app?: number;
  /// true: Raum erstellen/beitreten wartet nicht auf das Konto-Ereignis (Oberfläche: ohne Netz soll nichts hängen). Ein
  /// fehlgeschlagenes Veröffentlichen bleibt dann unbemerkt (offen: erneut versuchen).
  imHintergrund?: boolean;
  /// wie lange kontoAbgleichen höchstens auf die Relays wartet (ms)
  abgleichFrist?: number;
}

export class NetzAusnahme extends Error {
  constructor(readonly code: 'kein-konto' | 'unbekannter-raum' | 'falsches-spiel') { super(code); }
}

export class NetzDienst {
  private readonly kontoTresor: Tresor;
  private readonly liste: Raumliste;
  private readonly ablage: Ablage;
  private relays: readonly string[];
  private konto: (Konto & { geraet: string }) | null | undefined;
  private offen = new Map<string, OnlinePartie<unknown, unknown>>();

  constructor(private readonly o: DienstOptionen = {}) {
    this.kontoTresor = o.kontoTresor ?? new IdbTresor('konto');
    this.liste = new Raumliste(o.raumTresor ?? new IdbTresor('raeume'));
    this.ablage = o.ablage ?? { lesen: speicher.lesen, schreiben: speicher.schreiben };
    this.relays = o.relays ?? STANDARD_RELAYS;
  }

  private async meins(): Promise<(Konto & { geraet: string }) | null> {
    if (this.konto === undefined) this.konto = (await kontoLaden(this.kontoTresor)) ?? null;
    return this.konto;
  }
  private async pflicht(): Promise<Konto & { geraet: string }> {
    const k = await this.meins();
    if (!k) throw new NetzAusnahme('kein-konto');
    return k;
  }

  // ---- Konto ----

  async kontoStatus(): Promise<KontoStatus> {
    const k = await this.meins();
    return k ? { angemeldet: true, pub: k.pub, name: k.name, farbe: k.farbe, hatWoerter: !!k.woerter } : { angemeldet: false };
  }

  /// Neues Konto auf diesem Gerät. Liefert die 12 Wörter zum Aufschreiben. Ersetzt nie ein vorhandenes Konto.
  async kontoAnlegen(name = '', farbe = 0): Promise<{ ok: true; woerter: string } | { ok: false; grund: 'vorhanden' }> {
    if (await this.meins()) return { ok: false, grund: 'vorhanden' };
    const k = kontoAnlegen(name, farbe);
    await kontoSpeichern(this.kontoTresor, k);
    this.konto = await kontoLaden(this.kontoTresor);
    return { ok: true, woerter: k.woerter! };
  }

  /// Die 12 Wörter noch einmal zeigen (Einstellungen „Wörter anzeigen“).
  async woerter(): Promise<string | undefined> { return (await this.meins())?.woerter; }

  /// Konto aus 12 Wörtern auf diesem Gerät; holt danach Räume, Name und Farbe von den anderen Geräten (Konto-Ereignisse).
  async wiederherstellen(woerter: string): Promise<{ ok: true; raeume: number } | { ok: false; grund: 'woerter-ungueltig' | 'vorhanden' }> {
    const alt = await this.meins();
    let k: Konto;
    try { k = kontoWiederherstellen(woerter, alt?.name ?? '', alt?.farbe ?? 0); } catch (e) {
      if (e instanceof KontoAusnahme) return { ok: false, grund: e.code };
      throw e;
    }
    if (alt && alt.pub !== k.pub) return { ok: false, grund: 'vorhanden' }; // ein anderes Konto nie still überschreiben
    await kontoSpeichern(this.kontoTresor, k);
    this.konto = await kontoLaden(this.kontoTresor);
    return { ok: true, raeume: await this.kontoAbgleichen() };
  }

  /// Relays für neue Räume (bestehende Räume behalten ihre eigene Liste, sie steht im Einladungslink).
  relaysSetzen(relays: readonly string[]): void { this.relays = [...relays]; }

  async profilSetzen(name: string, farbe: number): Promise<void> {
    const k = await this.pflicht();
    const neu = mitFarbe(mitName(k, name), farbe);
    await kontoSpeichern(this.kontoTresor, neu, k.geraet);
    this.konto = { ...neu, geraet: k.geraet };
    for (const p of this.offen.values()) await p.profilGeaendert(neu.name, neu.farbe);
    await this.kontoVeroeffentlichen(true);
  }

  private async veroeffentlichen(): Promise<void> {
    if (this.o.imHintergrund) { void this.kontoVeroeffentlichen().catch(() => undefined); return; }
    await this.kontoVeroeffentlichen();
  }

  /// Eigenes Konto-Ereignis (verschlüsselt an sich selbst) an die Relays.
  private async kontoVeroeffentlichen(neuerStand = false): Promise<boolean> {
    const k = await this.pflicht();
    const inhalt = await this.liste.kontoInhalt(k.name, k.farbe, neuerStand);
    const e = kontoEreignis(k, k.geraet, inhalt, await this.liste.vorig());
    await this.liste.gesendet(e.created_at);
    const pool = new RelayPool(await this.kontoRelays(), this.o.relayOptionen);
    try { return (await pool.senden(e)).ok; } finally { pool.schliessen(); }
  }

  private async kontoRelays(): Promise<string[]> {
    return [...new Set([...this.relays, ...(await this.liste.auflisten()).flatMap((r) => r.relays)])];
  }

  /// Liest die Konto-Ereignisse aller Geräte und übernimmt Räume (und Name/Farbe vom neuesten Stand). Liefert neue/entfernte Räume.
  async kontoAbgleichen(): Promise<number> {
    const k = await this.pflicht();
    const pool = new RelayPool(await this.kontoRelays(), this.o.relayOptionen);
    const staende: { geraet: string; inhalt: KontoInhalt }[] = [];
    try {
      await new Promise<void>((fertig) => {
        const uhr = setTimeout(fertig, this.o.abgleichFrist ?? 6000);
        pool.abonnieren([{ kinds: [KIND_DATEN], authors: [k.pub], '#t': [KONTO_T] }], {
          ereignis: (e) => { const x = kontoEreignisLesen(k, e); if (x) staende.push(x); },
          eose: () => { clearTimeout(uhr); fertig(); },
        });
      });
    } finally { pool.schliessen(); }
    const eigen = await this.liste.kontoInhalt(k.name, k.farbe, false);
    // ohne eigenen Namen (frisch wiederhergestellt) zählt der eigene Stand beim Namen nicht
    const eigenFuerName = k.name ? eigen : { ...eigen, stand: -1 };
    const gesamt = kontoZusammenfuehren([...staende.filter((s) => s.geraet !== k.geraet), { geraet: k.geraet, inhalt: eigenFuerName }]);
    const n = await this.liste.uebernehmen(gesamt);
    // Name und Farbe vom höchsten Stand (bei Gleichstand entscheidet kontoZusammenfuehren fest nach Gerätekennung)
    if (gesamt.stand >= eigenFuerName.stand && (gesamt.name !== k.name || gesamt.farbe !== k.farbe)) {
      const neu = mitFarbe(mitName(k, gesamt.name), gesamt.farbe);
      await kontoSpeichern(this.kontoTresor, neu, k.geraet);
      this.konto = { ...neu, geraet: k.geraet };
    }
    return n;
  }

  // ---- Räume ----

  async raumErstellen(spielId: string, optionen: Record<string, unknown> = {}): Promise<{ link: string; tag: string }> {
    await this.pflicht();
    const raum = neuerRaum(spielId, this.relays);
    const e = await this.liste.hinzufuegen(raum, optionen);
    await this.veroeffentlichen();
    return { link: einladungsLink(raum, this.o.basis), tag: e.tag };
  }

  async beitreten(link: string): Promise<{ ok: true; tag: string; spiel: string } | { ok: false; grund: EinladungsProblem }> {
    await this.pflicht();
    const r = await this.liste.beitreten(link);
    if (!('eintrag' in r)) return { ok: false, grund: r.problem };
    await this.veroeffentlichen();
    return { ok: true, tag: r.eintrag.tag, spiel: r.eintrag.spiel };
  }

  async raeume(): Promise<RaumInfo[]> {
    return (await this.liste.auflisten()).map(({ schluessel: _s, ...rest }) => rest);
  }

  /// Einladungslink eines Raums erneut (zum Teilen).
  async link(tag: string): Promise<string> {
    const e = await this.liste.finden(tag);
    if (!e) throw new NetzAusnahme('unbekannter-raum');
    return einladungsLink(Raumliste.raum(e), this.o.basis);
  }

  /// Raum verlassen: verschwindet auf allen Geräten des Kontos. Die anderen spielen weiter; der Schlüssel bleibt ihnen.
  async verlassen(tag: string): Promise<boolean> {
    const p = this.offen.get(tag);
    if (p) { await p.schliessen(); this.offen.delete(tag); }
    const ok = await this.liste.verlassen(tag);
    if (ok) await this.kontoVeroeffentlichen();
    return ok;
  }

  // ---- Partie ----

  async partie<S, Z>(tag: string, regeln: Regeln<S, Z>): Promise<PartieGriff<S, Z>> {
    const k = await this.pflicht();
    const e = await this.liste.finden(tag);
    if (!e) throw new NetzAusnahme('unbekannter-raum');
    if (e.spiel !== regeln.id) throw new NetzAusnahme('falsches-spiel');
    let p = this.offen.get(tag) as OnlinePartie<S, Z> | undefined;
    if (!p) {
      p = new OnlinePartie<S, Z>({ raum: Raumliste.raum(e), konto: { ...k }, regeln, ablage: this.ablage, relayOptionen: this.o.relayOptionen, takt: this.o.takt, app: this.o.app });
      this.offen.set(tag, p as OnlinePartie<unknown, unknown>);
      // letzter Stand und Namen für die Raumliste (ohne Raum zu öffnen sichtbar)
      p.beobachten((s) => {
        const andere = s.mitglieder.filter((m) => !m.ich && m.name).map((m) => m.name);
        void this.liste.aktualisieren(tag, { mitspieler: andere, stand: s.kopf ? { laenge: s.laenge, vorbei: !!s.ende, amZugIch: s.amZug === s.ich } : null });
      });
      await p.geladen();
    }
    const q = p;
    return {
      tag,
      get aktuell() { return q.aktuell; },
      zug: (z) => q.zug(z),
      beobachten: (f) => q.beobachten(f),
      anwesende: () => q.aktuell.mitglieder.filter((m) => m.anwesend),
      bereit: (b) => q.bereitSetzen(b),
      neuePartie: (spieler) => q.neuePartie(e.optionen, spieler),
      wecken: () => q.wecken(),
      verbindung: () => q.verbindung(),
      verbindungBeobachten: (f) => q.verbindungBeobachten(f),
      schliessen: async () => { await q.schliessen(); this.offen.delete(tag); },
    };
  }

  /// Alles schließen (Seite wird verlassen).
  async beenden(): Promise<void> {
    for (const p of this.offen.values()) await p.schliessen();
    this.offen.clear();
  }
}
