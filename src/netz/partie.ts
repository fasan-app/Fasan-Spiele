// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Online-Partie für jedes Spiel nach dem Vertrag Regeln<S,Z> (kern/regeln.ts). Ablauf und Ereignisarten stehen
// in docs/NETZ.md. Kurz:
// - Raum = gemeinsamer Schlüssel aus dem Einladungslink (raum.ts). Alle Ereignisse: Nostr kind 4078 (normal, in der Kind-Liste
//   der NIPs nicht vergeben; nicht 78/30078, weil NIP-78 Relays nahelegt, sie nur dem Verfasser auszuliefern – Begründung in
//   docs/NETZ.md „Risiken“; wird nie ersetzt, Beschluss 03.12.), Tag „t“ = Raumkennung, Inhalt verschlüsselt
//   (ChaCha20-Poly1305 wie Split, gebunden an Raum und Absender), signiert mit dem Raum-Schlüssel des Kontos.
//   Anwesenheit: kind 20078 (ephemer, NIP-01: Relays speichern nicht; nicht vergeben).
// - Züge bilden die Zugkette (kern/zugkette.ts); jedes Gerät rechnet sie aus allen bekannten Gliedern aus (kette.ts).
// - Zufall: Absicht → alle legen fest → alle decken auf → gemeinsamer Samen (kern/zufall.ts) → Zug mit eingesetztem Zufall.
// - Vor dem Abgleich (EOSE aller erreichbaren Relays) schreibt ein Gerät nichts (Beschluss 03.12.).
// - Laden = Nachrechnen: Das Gerät legt die (verschlüsselten) Ereignisse ab; nach dem Neuladen wird alles nachgerechnet.
//   Fehlt die Ablage (Browserspeicher gelöscht), kommt alles von den Relays.
// Die Spiel-Ansicht ruft nur zug(z) und beobachtet den Stand. MPL-2.0
import { kanonisch, summe } from '../kern/hash';
import type { Ende, Regeln } from '../kern/regeln';
import { festlegen, gemeinsamerSamen, passt, Strom } from '../kern/zufall';
import type { Glied, Kopf } from '../kern/zugkette';
import type { Konto } from '../konto/konto';
import { waehleKette } from './kette';
import { erstelle, jetztSekunden, RelayPool, tagWert, type Abo, type Ereignis, type RelayOptionen } from './nostr';
import { bindung, bindungPasst, raumAad, raumPaar, wurfBeitrag, type Paar, type Raum } from './raum';
import { jsonAuffuellen, oeffnen, versiegeln } from './verschluesselung';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

export const KIND_RAUM = 4078;
export const KIND_DA = 20078;

/// Ablage im Gerät (Standard: kern/speicher.ts, IndexedDB).
export interface Ablage {
  lesen<T>(k: string): Promise<T | undefined>;
  schreiben(k: string, v: unknown): Promise<void>;
}

export interface Mitspieler {
  pub: string; // Raum-Schlüssel
  konto: string;
  name: string;
  farbe: number;
  anwesend: boolean;
  bereit: boolean;
  ich: boolean;
}

export interface WurfStand { nr: number; von: string; wartetAuf: string[]; streit: boolean }

export interface Stand<S, Z> {
  abgeglichen: boolean;
  ich: string;
  partie: string | null;
  kopf: Kopf | null;
  zustand: S | null;
  laenge: number;
  amZug: string | null;
  ende: Ende;
  /// der letzte Zug der gewählten Kette (für Bewegung in der Ansicht), sonst null
  letzterZug: Z | null;
  /// Prüfsumme des letzten Gliedes der gewählten Kette (Zugketten-Hash, bindet alle Züge; Partie-Zeugnis der Rangliste), sonst null
  kette: string | null;
  /// Sitzreihenfolge der laufenden Partie
  spieler: Mitspieler[];
  mitglieder: Mitspieler[];
  /// eigene Züge, die bei einem gleichzeitigen Zug (Gabel) unterlegen sind
  verworfen: Glied<Z>[];
  wurf: WurfStand | null;
}

export type ZugGrund = 'nicht-abgeglichen' | 'keine-partie' | 'nicht-dabei' | 'nicht-am-zug' | 'regelwidrig' | 'beendet' | 'wurf-laeuft' | 'app-zu-alt';
export type ZugAntwort = { ok: true } | { ok: false; grund: ZugGrund };
export type StartGrund = 'nicht-abgeglichen' | 'laeuft-noch' | 'zu-wenige';

export interface PartieOptionen<S, Z> {
  raum: Raum;
  konto: Konto;
  regeln: Regeln<S, Z>;
  /// eigener Pool (Tests, mehrere Räume über dieselben Verbindungen); sonst neu aus raum.relays
  pool?: RelayPool;
  relayOptionen?: RelayOptionen;
  ablage?: Ablage;
  /// ms zwischen zwei Anwesenheitszeichen (Standard 15 s); 0 = aus
  takt?: number;
  /// Version dieser App (für mindestApp)
  app?: number;
  /// Sekunden für created_at (nur Tests: verstellte Uhr). Entscheidet nie etwas.
  uhr?: () => number;
}

type Nachricht<Z> =
  | { v: 1; typ: 'hallo'; seq: number; konto: string; bindung: string; name: string; farbe: number; app: number }
  | { v: 1; typ: 'bereit'; seq: number; bereit: boolean }
  | { v: 1; typ: 'kopf'; runde: number; kopf: Kopf }
  | { v: 1; typ: 'zug'; glied: Glied<Z> }
  | { v: 1; typ: 'absicht'; partie: string; nr: number; zug: Z; fp: string }
  | { v: 1; typ: 'festlegen'; partie: string; nr: number; absicht: string; fp: string }
  | { v: 1; typ: 'aufdecken'; partie: string; nr: number; absicht: string; beitrag: string }
  | { v: 1; typ: 'da' };

interface Absicht<Z> { partie: string; nr: number; von: string; zug: Z; fp: string; summe: string }

const HEX64 = /^[0-9a-f]{64}$/;
const istText = (x: unknown, max = 200): x is string => typeof x === 'string' && x.length <= max;
const istNr = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 1e9;

export class OnlinePartie<S, Z> {
  readonly ich: Paar;
  private readonly pool: RelayPool;
  private readonly eigenerPool: boolean;
  private abo: Abo | null = null;
  private takter: ReturnType<typeof setInterval> | null = null;
  private zu = false;

  // alles, was über den Raum bekannt ist (aus Ablage und Relays)
  private ereignisse = new Map<string, Ereignis>();
  private vonRelay = new Map<string, Set<string>>();
  private gelesen = new Map<string, Nachricht<Z> | null>();
  private mitglieder = new Map<string, { seq: number; id: string; konto: string; name: string; farbe: number; app: number }>();
  private bereitStand = new Map<string, { seq: number; id: string; bereit: boolean }>();
  private koepfe = new Map<string, { runde: number; kopf: Kopf; von: string }>(); // nach Prüfsumme des Kopfes
  private glieder = new Map<string, Glied<Z>>();
  private absichten = new Map<string, Absicht<Z>>(); // nach Prüfsumme
  private festlegungen = new Map<string, Map<string, Set<string>>>(); // Zusammenhang → Spieler → Fingerabdrücke
  private aufdeckungen = new Map<string, Map<string, Set<string>>>(); // Zusammenhang → Spieler → Beiträge (hex)
  private aufgedecktBei = new Map<string, Map<string, Set<string>>>(); // partie/nr → Spieler → Zusammenhänge
  private anwesend = new Map<string, number>();

  private abgeglichen = false;
  private stand: Stand<S, Z>;
  private beobachter = new Set<(s: Stand<S, Z>) => void>();
  private geplant = false;
  private speichernGeplant = false;
  private readonly takt: number;
  private readonly app: number;
  private readonly uhr: () => number;
  private readonly ablage: Ablage | null;
  private readonly ablageSchluessel: string;
  private bereit: Promise<void>;

  constructor(private readonly o: PartieOptionen<S, Z>) {
    this.ich = raumPaar(o.konto.priv, o.raum);
    this.eigenerPool = !o.pool;
    this.pool = o.pool ?? new RelayPool(o.raum.relays, o.relayOptionen);
    this.takt = o.takt ?? 15000;
    this.app = o.app ?? 1;
    this.uhr = o.uhr ?? jetztSekunden;
    this.ablage = o.ablage ?? null;
    this.ablageSchluessel = `netz/raum/${o.raum.tag}`;
    this.stand = this.berechne();
    this.bereit = this.starten();
  }

  /// Wartet, bis die Ablage gelesen ist (die Verbindung läuft weiter im Hintergrund).
  geladen(): Promise<void> { return this.bereit; }

  private async starten(): Promise<void> {
    if (this.ablage) {
      const alt = (await this.ablage.lesen<Ereignis[]>(this.ablageSchluessel)) ?? [];
      for (const e of alt) this.aufnehmen(e, null);
    }
    if (this.zu) return;
    // Abgeglichen: jedes Relay hat geantwortet (Stand geliefert oder nicht erreichbar) UND mindestens eines hat seinen Stand
    // geliefert. Ist keines erreichbar, bleibt das Gerät stumm, bis eines antwortet (nie auf altem Stand schreiben).
    const offen = new Set(this.pool.relays.map((r) => r.url));
    let geliefert = 0;
    this.abo = this.pool.abonnieren([{ kinds: [KIND_RAUM, KIND_DA], '#t': [this.o.raum.tag] }], {
      ereignis: (e, relay) => this.aufnehmen(e, relay),
      // neue Verbindung: was das Relay hat, zählt ab jetzt neu (es kann inzwischen vergessen haben)
      verbunden: (relay) => this.vonRelay.set(relay, new Set()),
      eoseRelay: (relay, fehler) => {
        offen.delete(relay);
        if (!fehler) { geliefert++; void this.nachreichen(relay); }
        if (offen.size === 0 && geliefert > 0 && !this.abgeglichen) { this.abgeglichen = true; this.planen(); this.nachAbgleich(); }
      },
    });
  }

  private nachAbgleich(): void {
    if (this.zu) return;
    this.halloWennNoetig();
    if (this.takt > 0) {
      const da = () => { void this.senden({ v: 1, typ: 'da' }, KIND_DA); };
      da();
      this.takter = setInterval(da, this.takt);
    }
  }

  /// Ein Relay hat seinen Stand geliefert: was wir kennen und es nicht hat (vergessen, nie bekommen), reichen wir nach.
  private async nachreichen(relay: string): Promise<void> {
    const hat = this.vonRelay.get(relay) ?? new Set<string>();
    for (const e of this.ereignisse.values()) {
      if (this.zu) return;
      if (e.kind !== KIND_RAUM || hat.has(e.id)) continue;
      const r = await this.pool.senden(e, [relay]);
      if (r.ok) hat.add(e.id);
    }
    this.vonRelay.set(relay, hat);
  }

  // ---- Ereignisse aufnehmen ----

  private aufnehmen(e: Ereignis, relay: string | null): void {
    if (this.zu || tagWert(e, 't') !== this.o.raum.tag) return;
    if (relay) {
      const s = this.vonRelay.get(relay) ?? new Set<string>();
      s.add(e.id);
      this.vonRelay.set(relay, s);
    }
    if (e.kind === KIND_DA) {
      if (this.lies(e)?.typ === 'da') {
        const neu = !this.anwesend.has(e.pubkey) && e.pubkey !== this.ich.pub;
        this.anwesend.set(e.pubkey, Date.now());
        this.planen();
        // Wer neu dazukommt, kennt die Anwesenheit der anderen nicht (ephemer, nicht gespeichert): ein Gruß zurück, einmal je Person
        if (neu && this.abgeglichen && this.takt > 0) void this.senden({ v: 1, typ: 'da' }, KIND_DA);
      }
      return;
    }
    if (e.kind !== KIND_RAUM || this.ereignisse.has(e.id)) return;
    const m = this.lies(e);
    if (!m) return;
    this.ereignisse.set(e.id, e);
    this.verarbeiten(e, m);
    this.speichernPlanen();
    this.planen();
  }

  private lies(e: Ereignis): Nachricht<Z> | null {
    if (this.gelesen.has(e.id)) return this.gelesen.get(e.id)!;
    let m: Nachricht<Z> | null = null;
    try {
      const x = JSON.parse(oeffnen(e.content, this.o.raum.inhalt, raumAad(this.o.raum, e.pubkey))) as Nachricht<Z>;
      if (x && x.v === 1 && typeof x.typ === 'string') m = x;
    } catch { m = null; }
    if (this.gelesen.size > 20000) this.gelesen.clear();
    this.gelesen.set(e.id, m);
    return m;
  }

  private verarbeiten(e: Ereignis, m: Nachricht<Z>): void {
    const von = e.pubkey;
    try {
      switch (m.typ) {
        case 'hallo': {
          if (!istNr(m.seq) || !HEX64.test(m.konto) || !istText(m.name, 80) || !istNr(m.farbe) || !bindungPasst(m.konto, this.o.raum, von, m.bindung)) return;
          const alt = this.mitglieder.get(von);
          if (alt && (alt.seq > m.seq || (alt.seq === m.seq && alt.id < e.id))) return;
          this.mitglieder.set(von, { seq: m.seq, id: e.id, konto: m.konto, name: m.name, farbe: m.farbe, app: istNr(m.app) ? m.app : 0 });
          return;
        }
        case 'bereit': {
          if (!istNr(m.seq) || typeof m.bereit !== 'boolean') return;
          const alt = this.bereitStand.get(von);
          if (alt && (alt.seq > m.seq || (alt.seq === m.seq && alt.id < e.id))) return;
          this.bereitStand.set(von, { seq: m.seq, id: e.id, bereit: m.bereit });
          return;
        }
        case 'kopf': {
          const k = m.kopf;
          if (!istNr(m.runde) || m.runde < 1 || !k || k.partie !== `${this.o.raum.tag}/${m.runde}` || k.spiel !== this.o.regeln.id || k.regelVersion !== this.o.regeln.version) return;
          if (!Array.isArray(k.spieler) || k.spieler.length < 1 || k.spieler.length > 16 || new Set(k.spieler).size !== k.spieler.length || !k.spieler.every((p) => HEX64.test(p))) return;
          if (!k.spieler.includes(von)) return; // nur wer mitspielt, eröffnet
          this.koepfe.set(summe(k), { runde: m.runde, kopf: k, von });
          return;
        }
        case 'zug': {
          const g = m.glied;
          if (!g || g.von !== von || !istNr(g.nr) || !istText(g.partie) || !istText(g.vor, 64)) return;
          this.glieder.set(summe(g), g);
          return;
        }
        case 'absicht': {
          if (!istText(m.partie) || !istNr(m.nr) || !HEX64.test(m.fp)) return;
          const a: Absicht<Z> = { partie: m.partie, nr: m.nr, von, zug: m.zug, fp: m.fp, summe: summe({ partie: m.partie, nr: m.nr, von, zug: m.zug }) };
          this.absichten.set(a.summe, a);
          this.eintragen(this.festlegungen, this.zusammenhang(a), von, m.fp);
          return;
        }
        case 'festlegen': {
          if (!istText(m.partie) || !istNr(m.nr) || !HEX64.test(m.absicht) || !HEX64.test(m.fp)) return;
          this.eintragen(this.festlegungen, `${this.o.raum.tag}/${m.partie}/${m.nr}/${m.absicht}`, von, m.fp);
          return;
        }
        case 'aufdecken': {
          if (!istText(m.partie) || !istNr(m.nr) || !HEX64.test(m.absicht) || !HEX64.test(m.beitrag)) return;
          const z = `${this.o.raum.tag}/${m.partie}/${m.nr}/${m.absicht}`;
          this.eintragen(this.aufdeckungen, z, von, m.beitrag);
          this.eintragen(this.aufgedecktBei, `${m.partie}/${m.nr}`, von, z);
          return;
        }
      }
    } catch {
      // fremder oder kaputter Inhalt: ignorieren
    }
  }

  private eintragen(m: Map<string, Map<string, Set<string>>>, k: string, von: string, w: string): void {
    const a = m.get(k) ?? new Map<string, Set<string>>();
    const s = a.get(von) ?? new Set<string>();
    s.add(w);
    a.set(von, s);
    m.set(k, a);
  }

  private zusammenhang(a: { partie: string; nr: number; summe: string }): string {
    return `${this.o.raum.tag}/${a.partie}/${a.nr}/${a.summe}`;
  }

  // ---- Zufall: Prüfung eines Zuges mit Zufall ----

  /// Für eine Absicht: alle Spieler genau eine Festlegung und ein passendes Aufdecken? Dann der Samen, sonst was fehlt.
  private wurfLage(kopf: Kopf, a: Absicht<Z>): { samen: Uint8Array } | { fehlt: string[]; betrug: boolean } {
    const z = this.zusammenhang(a);
    const fest = this.festlegungen.get(z), auf = this.aufdeckungen.get(z);
    const beitraege: Record<string, Uint8Array> = {};
    const fehlt: string[] = [];
    let betrug = false;
    for (const p of kopf.spieler) {
      const fp = fest?.get(p);
      if (!fp || fp.size === 0) { fehlt.push(p); continue; }
      if (fp.size > 1) { betrug = true; continue; } // zwei verschiedene Festlegungen eines Spielers: dieser Wurf gilt nie
      const f = [...fp][0]!;
      const b = [...(auf?.get(p) ?? [])].find((x) => passt(hexToBytes(x), z, f));
      if (!b) { fehlt.push(p); continue; }
      beitraege[p] = hexToBytes(b);
    }
    if (betrug || fehlt.length) return { fehlt, betrug };
    return { samen: gemeinsamerSamen(beitraege, z) };
  }

  private mitZufall(s: S, a: Absicht<Z>, samen: Uint8Array): Z | null {
    const r = this.o.regeln;
    if (!r.mitZufall) return null;
    try { return r.mitZufall(s, a.zug, new Strom(samen)); } catch { return null; }
  }

  private zufallPruefen(kopf: Kopf, s: S, g: Glied<Z>): 'ok' | 'warten' | 'nein' {
    const r = this.o.regeln;
    let braucht = false;
    try { braucht = !!r.zufall?.(s, g.zug); } catch { return 'nein'; }
    if (!braucht) return 'ok';
    if (!r.mitZufall) return 'nein';
    for (const a of this.absichten.values()) {
      if (a.partie !== kopf.partie || a.nr !== g.nr || a.von !== g.von) continue;
      const l = this.wurfLage(kopf, a);
      if ('samen' in l) {
        const z = this.mitZufall(s, a, l.samen);
        if (z !== null && kanonisch(z) === kanonisch(g.zug)) return 'ok';
      }
    }
    // keine vollständige passende Absicht: vielleicht fehlen noch Ereignisse. Ein gefälschter Zufallszug bleibt so für immer
    // draußen, ohne die Kette zu blockieren (der ehrliche Zug daneben wird gewählt).
    return 'warten';
  }

  // ---- Berechnen ----

  private aktuellerKopf(): Kopf | null {
    let best: { runde: number; kopf: Kopf; h: string } | null = null;
    for (const [h, k] of this.koepfe) {
      if (!best || k.runde > best.runde || (k.runde === best.runde && h < best.h)) best = { runde: k.runde, kopf: k.kopf, h };
    }
    return best?.kopf ?? null;
  }

  private berechne(): Stand<S, Z> {
    const jetzt = Date.now();
    const kopf = this.aktuellerKopf();
    const mitspieler = (pub: string): Mitspieler => {
      const m = this.mitglieder.get(pub);
      const ich = pub === this.ich.pub;
      return {
        pub,
        konto: m?.konto ?? (ich ? this.o.konto.pub : ''),
        name: m?.name ?? (ich ? this.o.konto.name : ''),
        farbe: m?.farbe ?? (ich ? this.o.konto.farbe : 0),
        anwesend: ich || (this.takt > 0 && jetzt - (this.anwesend.get(pub) ?? -Infinity) < this.takt * 2.5),
        bereit: this.bereitStand.get(pub)?.bereit ?? false,
        ich,
      };
    };
    const mitglieder = [...new Set([...this.mitglieder.keys(), this.ich.pub])].sort().map(mitspieler);
    const grund = { abgeglichen: this.abgeglichen, ich: this.ich.pub, mitglieder, verworfen: [], wurf: null, letzterZug: null, kette: null };
    if (!kopf) return { ...grund, partie: null, kopf: null, zustand: null, laenge: 0, amZug: null, ende: null, spieler: [] };
    let w;
    try {
      w = waehleKette(kopf, this.o.regeln, [...this.glieder.values()], (s, g) => this.zufallPruefen(kopf, s, g));
    } catch {
      return { ...grund, partie: kopf.partie, kopf, zustand: null, laenge: 0, amZug: null, ende: null, spieler: kopf.spieler.map(mitspieler) };
    }
    const k = w.kette;
    const ende = this.o.regeln.ende(k.zustand);
    return {
      ...grund,
      partie: kopf.partie,
      kopf,
      zustand: k.zustand,
      laenge: k.laenge,
      amZug: k.amZug ?? null,
      ende,
      letzterZug: k.alle.length ? k.alle[k.alle.length - 1]!.zug : null,
      kette: k.laenge ? k.letzteSumme : null,
      spieler: kopf.spieler.map(mitspieler),
      verworfen: w.verworfen.filter((g) => g.von === this.ich.pub),
      wurf: this.wurfStand(kopf, k.laenge, k.amZug ?? null),
    };
  }

  private wurfStand(kopf: Kopf, nr: number, amZug: string | null): WurfStand | null {
    if (!amZug) return null;
    const as = [...this.absichten.values()].filter((a) => a.partie === kopf.partie && a.nr === nr && a.von === amZug).sort((a, b) => (a.summe < b.summe ? -1 : 1));
    if (!as.length) return null;
    const auf = this.aufgedecktBei.get(`${kopf.partie}/${nr}`);
    // Streit: jeder Zusammenhang ist blockiert, weil jemand schon für einen anderen aufgedeckt hat
    const blockiert = (a: Absicht<Z>) => kopf.spieler.some((p) => { const z = auf?.get(p); return !!z && z.size > 0 && !z.has(this.zusammenhang(a)); });
    const streit = as.every(blockiert);
    const a = as.find((x) => !blockiert(x)) ?? as[0]!;
    const l = this.wurfLage(kopf, a);
    return { nr, von: amZug, wartetAuf: 'samen' in l ? [] : l.fehlt, streit: streit || ('betrug' in l && l.betrug) };
  }

  private planen(): void {
    if (this.geplant || this.zu) return;
    this.geplant = true;
    queueMicrotask(() => {
      this.geplant = false;
      if (this.zu) return;
      this.stand = this.berechne();
      this.handeln();
      for (const b of this.beobachter) b(this.stand);
    });
  }

  /// Selbsttätige Schritte nach dem Abgleich: Festlegen, Aufdecken, Zug mit Zufall abschließen.
  private handeln(): void {
    const st = this.stand;
    if (!this.abgeglichen || !st.kopf || !st.zustand || st.ende || !st.amZug || !st.kopf.spieler.includes(this.ich.pub)) return;
    const kopf = st.kopf, nr = st.laenge;
    const as = [...this.absichten.values()].filter((a) => a.partie === kopf.partie && a.nr === nr && a.von === st.amZug).sort((a, b) => (a.summe < b.summe ? -1 : 1));
    if (!as.length) return;
    const r = this.o.regeln;
    const tauglich = as.filter((a) => { try { return !!r.zufall?.(st.zustand as S, a.zug) && r.erlaubt(st.zustand as S, a.zug); } catch { return false; } });
    if (!tauglich.length) return;
    const meine = this.aufgedecktBei.get(`${kopf.partie}/${nr}`)?.get(this.ich.pub);
    // An einer Absicht festhalten: für die, für die ich schon aufgedeckt habe; sonst die mit der kleinsten Prüfsumme.
    const a = (meine && tauglich.find((x) => meine.has(this.zusammenhang(x)))) || tauglich[0]!;
    const z = this.zusammenhang(a);
    const beitrag = wurfBeitrag(this.ich.priv, z);
    const fp = festlegen(beitrag, z);
    const fest = this.festlegungen.get(z);
    if (!fest?.get(this.ich.pub)?.has(fp)) {
      void this.senden({ v: 1, typ: 'festlegen', partie: kopf.partie, nr, absicht: a.summe, fp });
      return;
    }
    // aufdecken erst, wenn alle festgelegt haben – und nur einmal je Wurf (nie für zwei Absichten)
    if (!kopf.spieler.every((p) => (fest.get(p)?.size ?? 0) >= 1)) return;
    if (!meine || meine.size === 0) {
      void this.senden({ v: 1, typ: 'aufdecken', partie: kopf.partie, nr, absicht: a.summe, beitrag: bytesToHex(beitrag) });
      return;
    }
    // Wer würfelt, schließt den Zug ab (jedes Gerät dieses Kontos rechnet dasselbe Glied aus)
    if (a.von !== this.ich.pub) return;
    const l = this.wurfLage(kopf, a);
    if (!('samen' in l)) return;
    const zug = this.mitZufall(st.zustand, a, l.samen);
    if (zug === null) return;
    const g: Glied<Z> = { partie: kopf.partie, nr, vor: this.vorSumme(), von: this.ich.pub, zug };
    if (!this.glieder.has(summe(g))) void this.senden({ v: 1, typ: 'zug', glied: g });
  }

  private vorSumme(): string {
    const kopf = this.stand.kopf!;
    const w = waehleKette(kopf, this.o.regeln, [...this.glieder.values()], (s, g) => this.zufallPruefen(kopf, s, g));
    return w.kette.letzteSumme;
  }

  // ---- Senden ----

  private hallo(): Nachricht<Z> {
    const alt = this.mitglieder.get(this.ich.pub);
    return { v: 1, typ: 'hallo', seq: (alt?.seq ?? 0) + 1, konto: this.o.konto.pub, bindung: bindung(this.o.konto.priv, this.o.raum, this.ich.pub), name: this.o.konto.name, farbe: this.o.konto.farbe, app: this.app };
  }

  private halloWennNoetig(): void {
    const m = this.mitglieder.get(this.ich.pub);
    if (!m || m.name !== this.o.konto.name || m.farbe !== this.o.konto.farbe || m.konto !== this.o.konto.pub) void this.senden(this.hallo());
  }

  /// Name oder Farbe geändert: neue Begrüßung (höhere Folgenummer gewinnt).
  async profilGeaendert(name: string, farbe: number): Promise<void> {
    this.o.konto.name = name;
    this.o.konto.farbe = farbe;
    if (this.abgeglichen) await this.senden(this.hallo());
  }

  /// Baut, nimmt sofort selbst auf (damit nichts doppelt entsteht) und schickt an alle Relays.
  private async senden(m: Nachricht<Z>, kind = KIND_RAUM): Promise<boolean> {
    if (this.zu) return false;
    const inhalt = versiegeln(jsonAuffuellen(JSON.stringify(m)), this.o.raum.inhalt, raumAad(this.o.raum, this.ich.pub));
    const e = erstelle(this.ich.priv, { kind, tags: [['t', this.o.raum.tag]], content: inhalt, created_at: this.uhr() });
    this.gelesen.set(e.id, m);
    this.aufnehmen(e, null);
    // schnell: ein hängendes Relay hält den Zug nicht auf; wer später antwortet, wird trotzdem vermerkt
    const r = await this.pool.senden(e, undefined, { schnell: true, je: (x) => { if (x.ok) { const s = this.vonRelay.get(x.relay) ?? new Set<string>(); s.add(e.id); this.vonRelay.set(x.relay, s); } } });
    return r.ok;
  }

  private speichernPlanen(): void {
    if (!this.ablage || this.speichernGeplant) return;
    this.speichernGeplant = true;
    setTimeout(() => {
      this.speichernGeplant = false;
      void this.ablage!.schreiben(this.ablageSchluessel, [...this.ereignisse.values()]);
    }, 0);
  }

  /// Wartet, bis die Ablage geschrieben ist (Tests, vor dem Schließen).
  async sichern(): Promise<void> {
    if (this.ablage) await this.ablage.schreiben(this.ablageSchluessel, [...this.ereignisse.values()]);
  }

  // ---- Schnittstelle für die Ansicht ----

  get aktuell(): Stand<S, Z> { return this.stand; }
  /// Verbindungen dieses Raums; andere Teile desselben Raums (Buzzer) nutzen sie mit, statt eigene zu öffnen
  get verbindungen(): RelayPool { return this.pool; }

  beobachten(f: (s: Stand<S, Z>) => void): () => void {
    this.beobachter.add(f);
    f(this.stand);
    return () => this.beobachter.delete(f);
  }

  async bereitSetzen(b: boolean): Promise<boolean> {
    if (!this.abgeglichen) return false;
    return this.senden({ v: 1, typ: 'bereit', seq: (this.bereitStand.get(this.ich.pub)?.seq ?? 0) + 1, bereit: b });
  }

  /// Neue Partie. Spieler: angegeben, sonst alle Bereiten; Sitzordnung aus Raum und Runde abgeleitet (für alle gleich, ohne Uhr).
  async neuePartie(optionen: Record<string, unknown> = {}, spieler?: string[], mindestApp = 1): Promise<{ ok: true; partie: string } | { ok: false; grund: StartGrund }> {
    if (!this.abgeglichen) return { ok: false, grund: 'nicht-abgeglichen' };
    const st = this.berechne();
    if (st.kopf && !st.ende) return { ok: false, grund: 'laeuft-noch' };
    const runde = Math.max(0, ...[...this.koepfe.values()].map((k) => k.runde)) + 1;
    const wer = spieler ?? [...this.bereitStand.entries()].filter(([, b]) => b.bereit).map(([p]) => p);
    if (!wer.includes(this.ich.pub)) wer.push(this.ich.pub);
    if (wer.length < 1) return { ok: false, grund: 'zu-wenige' };
    const partie = `${this.o.raum.tag}/${runde}`;
    const sitz = [...new Set(wer)].sort((a, b) => (summe([partie, a]) < summe([partie, b]) ? -1 : 1));
    const kopf: Kopf = { partie, spiel: this.o.regeln.id, regelVersion: this.o.regeln.version, spieler: sitz, optionen, mindestApp };
    await this.senden({ v: 1, typ: 'kopf', runde, kopf });
    return { ok: true, partie };
  }

  /// Der einzige Weg für die Ansicht, etwas zu ändern.
  async zug(z: Z): Promise<ZugAntwort> {
    if (!this.abgeglichen) return { ok: false, grund: 'nicht-abgeglichen' };
    const st = this.berechne();
    this.stand = st;
    if (!st.kopf || !st.zustand) return { ok: false, grund: 'keine-partie' };
    if (this.app < st.kopf.mindestApp) return { ok: false, grund: 'app-zu-alt' };
    if (!st.kopf.spieler.includes(this.ich.pub)) return { ok: false, grund: 'nicht-dabei' };
    if (st.ende) return { ok: false, grund: 'beendet' };
    if (!this.o.regeln.jederDarf && st.amZug !== this.ich.pub) return { ok: false, grund: 'nicht-am-zug' };
    const r = this.o.regeln;
    let erlaubt = false;
    try { erlaubt = r.erlaubt(st.zustand, z); } catch { erlaubt = false; }
    if (!erlaubt) return { ok: false, grund: 'regelwidrig' };
    if (r.zufall?.(st.zustand, z)) {
      if (!r.mitZufall) return { ok: false, grund: 'regelwidrig' };
      if (st.wurf) return { ok: false, grund: 'wurf-laeuft' };
      const a = { partie: st.kopf.partie, nr: st.laenge, summe: summe({ partie: st.kopf.partie, nr: st.laenge, von: this.ich.pub, zug: z }) };
      const zh = this.zusammenhang(a);
      await this.senden({ v: 1, typ: 'absicht', partie: a.partie, nr: a.nr, zug: z, fp: festlegen(wurfBeitrag(this.ich.priv, zh), zh) });
      return { ok: true };
    }
    const kopf = st.kopf;
    const g: Glied<Z> = { partie: kopf.partie, nr: st.laenge, vor: this.vorSumme(), von: this.ich.pub, zug: z };
    await this.senden({ v: 1, typ: 'zug', glied: g });
    return { ok: true };
  }

  /// App kam in den Vordergrund: Verbindungen sofort erneuern.
  wecken(): void { this.pool.wecken(); }

  /// Wie viele Relays offen sind; Wechsel melden (für den Verbindungsstatus der Oberfläche).
  verbindung(): { offen: number; gesamt: number } { return this.pool.zaehlen(); }
  verbindungBeobachten(f: () => void): () => void { return this.pool.zustandBeobachten(f); }

  async schliessen(): Promise<void> {
    if (this.zu) return;
    await this.sichern();
    this.zu = true;
    this.abo?.schliessen();
    if (this.takter) clearInterval(this.takter);
    if (this.eigenerPool) this.pool.schliessen();
    this.beobachter.clear();
  }

  /// Rohdaten für Tests und Diagnose: Anzahl bekannter Ereignisse.
  get anzahlEreignisse(): number { return this.ereignisse.size; }
}
