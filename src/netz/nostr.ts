// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – schlanker Nostr-Client nach NIP-01 (github.com/nostr-protocol/nips/blob/master/01.md): Ereignisse bauen, signieren
// (BIP-340 Schnorr) und prüfen; WebSocket zu mehreren Relays mit REQ/EVENT/CLOSE, Antworten EVENT/OK/EOSE/CLOSED/NOTICE;
// Wiederverbinden mit wachsender Pause, Abos werden danach neu gesendet. Gleiche Bauweise wie Fasan Split (collab/nostr.dart).
// Regel (Beschluss 02.11.): Tests sprechen nur mit einem lokalen Relay auf 127.0.0.1, nie mit Relays im Internet. MPL-2.0
import { schnorr } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

/// Ereignis wie auf dem Draht (NIP-01).
export interface Ereignis {
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
  sig: string;
}

/// Teilmenge der NIP-01-Filter. Schlüssel „#t“, „#p“, „#d“ … für Tag-Werte.
export interface Filter {
  ids?: string[];
  authors?: string[];
  kinds?: number[];
  since?: number;
  until?: number;
  limit?: number;
  [tag: `#${string}`]: string[] | undefined;
}

/// Standardliste bis 0.5.7 (wie Split, collab/nostr.dart defaultRelays). Eingefroren: Einladungen der Version 1 meinen genau diese.
export const STANDARD_RELAYS_V1: readonly string[] = Object.freeze(['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net']);
/// Standardliste ab 0.5.9 (Einladungen der Version 2). Fünf freie Relays verschiedener Betreiber; am 07.12.2026 von der Cloud-Sitzung
/// aus mit je einem verschlüsselten Wegwerf-Ereignis getestet (Schreiben und Zurücklesen ok), siehe docs/ANFORDERUNGEN.md. Damus
/// lief dort in die Frist und ist nur noch Kandidat. Nur Vorgabe; jeder Raum trägt seine eigene Liste.
export const STANDARD_RELAYS: readonly string[] = Object.freeze(['wss://nos.lol', 'wss://relay.primal.net', 'wss://offchain.pub', 'wss://nostr.mom', 'wss://relay.nostr.net']);

const HEX64 = /^[0-9a-f]{64}$/, HEX128 = /^[0-9a-f]{128}$/;

/// NIP-01: id = sha256 über [0, pubkey, created_at, kind, tags, content] als JSON ohne Leerraum. JSON.stringify maskiert genau die
/// in NIP-01 genannten Zeichen als Kurzform; andere Steuerzeichen als \u00XX wie alle verbreiteten Clients (nostr-tools).
export function ereignisHash(e: Pick<Ereignis, 'pubkey' | 'created_at' | 'kind' | 'tags' | 'content'>): Uint8Array {
  return sha256(utf8ToBytes(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
}

/// Sekunden seit 1970 – nur fürs Feld created_at, das NIP-01 verlangt. Die Uhr entscheidet nie etwas im Spiel (Beschluss 03.12.).
export const jetztSekunden = (): number => Math.floor(Date.now() / 1000);

export function erstelle(priv: string, e: { kind: number; tags: string[][]; content: string; created_at?: number }): Ereignis {
  const sk = hexToBytes(priv);
  const pubkey = bytesToHex(schnorr.getPublicKey(sk));
  const roh = { pubkey, created_at: e.created_at ?? jetztSekunden(), kind: e.kind, tags: e.tags, content: e.content };
  const h = ereignisHash(roh);
  return { id: bytesToHex(h), ...roh, sig: bytesToHex(schnorr.sign(h, sk)) };
}

// Geprüfte Ereignisse (id+sig+pubkey): Relays schicken bei jedem Abo alles erneut; die Prüfung kostet je ~1 ms. Wie in Split nur
// gültige merken; die id wird trotzdem jedes Mal aus dem Inhalt nachgerechnet, ein veränderter Inhalt kommt nie durch.
const geprueft = new Set<string>();

/// Form, id und Signatur stimmen (NIP-01, BIP-340).
export function gueltig(e: unknown): e is Ereignis {
  try {
    const x = e as Ereignis;
    if (!x || typeof x !== 'object' || typeof x.content !== 'string' || !Number.isInteger(x.created_at) || !Number.isInteger(x.kind)) return false;
    if (x.kind < 0 || x.kind > 65535 || !HEX64.test(x.pubkey) || !HEX64.test(x.id) || !HEX128.test(x.sig)) return false;
    if (!Array.isArray(x.tags) || !x.tags.every((t) => Array.isArray(t) && t.every((s) => typeof s === 'string'))) return false;
    const h = ereignisHash(x);
    if (bytesToHex(h) !== x.id) return false;
    const k = x.id + x.sig + x.pubkey;
    if (geprueft.has(k)) return true;
    if (!schnorr.verify(hexToBytes(x.sig), h, hexToBytes(x.pubkey))) return false;
    if (geprueft.size > 5000) geprueft.clear();
    geprueft.add(k);
    return true;
  } catch {
    return false;
  }
}

export const tagWert = (e: Ereignis, name: string): string | undefined => e.tags.find((t) => t[0] === name && t.length > 1)?.[1];

/// Passt das Ereignis zum Filter (NIP-01: alle Bedingungen eines Filters, mehrere Filter = oder)?
export function passt(f: Filter, e: Ereignis): boolean {
  if (f.ids && !f.ids.includes(e.id)) return false;
  if (f.authors && !f.authors.includes(e.pubkey)) return false;
  if (f.kinds && !f.kinds.includes(e.kind)) return false;
  if (f.since !== undefined && e.created_at < f.since) return false;
  if (f.until !== undefined && e.created_at > f.until) return false;
  for (const [k, v] of Object.entries(f)) {
    if (k[0] !== '#' || !Array.isArray(v)) continue;
    const name = k.slice(1);
    if (!e.tags.some((t) => t[0] === name && t.length > 1 && v.includes(t[1]!))) return false;
  }
  return true;
}
export const passtEiner = (fs: Filter[], e: Ereignis): boolean => fs.some((f) => passt(f, e));

// ---- Verbindung zu einem Relay ----

export type RelayZustand = 'zu' | 'verbinde' | 'offen';
export interface SendeErgebnis { relay: string; ok: boolean; nachricht: string }
export interface AboHandler {
  ereignis(e: Ereignis, relay: string): void;
  /// Ende der gespeicherten Ereignisse (EOSE) – oder das Relay hat das Abo verweigert/ist nicht erreichbar (dann mit fehler).
  eose?(relay: string, fehler?: string): void;
  /// Das Abo wurde (neu) an das Relay geschickt; es liefert jetzt seinen ganzen Stand erneut.
  verbunden?(relay: string): void;
}
export interface Abo { schliessen(): void }

/// Kleinster Teil von WebSocket, den wir brauchen (Browser und Node 22 haben ihn eingebaut).
export interface SocketArt {
  new (url: string): {
    readyState: number;
    onopen: ((ev: unknown) => void) | null;
    onclose: ((ev: unknown) => void) | null;
    onerror: ((ev: unknown) => void) | null;
    onmessage: ((ev: { data: unknown }) => void) | null;
    send(d: string): void;
    close(): void;
  };
}

export interface RelayOptionen {
  socket?: SocketArt;
  /// erste Pause vor dem Wiederverbinden (ms); verdoppelt sich bis hoechstePause
  pause?: number;
  hoechstePause?: number;
  /// wie lange auf OK gewartet wird (ms)
  okFrist?: number;
  /// wie lange ein Verbindungsaufbau dauern darf (ms)
  verbindeFrist?: number;
}

type Sock = InstanceType<SocketArt>;

export class Relay {
  private z: RelayZustand = 'zu';
  private hoerer = new Set<() => void>();
  get zustand(): RelayZustand { return this.z; }
  /// Jeder Wechsel (zu, verbinde, offen) wird gemeldet; die Oberfläche zeigt daraus den Verbindungsstatus.
  set zustand(neu: RelayZustand) { if (neu === this.z) return; this.z = neu; for (const h of [...this.hoerer]) h(); }
  zustandBeobachten(f: () => void): () => void { this.hoerer.add(f); return () => this.hoerer.delete(f); }
  /// Verbindungen seit dem Start (Diagnose und Tests)
  verbindungen = 0;
  private ws: Sock | null = null;
  private abos = new Map<string, { filter: Filter[]; h: AboHandler; eose: boolean }>();
  private warteOk = new Map<string, { fertig: (r: SendeErgebnis) => void; uhr: ReturnType<typeof setTimeout> }>();
  private schlange: string[] = []; // Nachrichten, die auf die Verbindung warten
  private versuch = 0;
  private naechster: ReturnType<typeof setTimeout> | null = null;
  private verbindeUhr: ReturnType<typeof setTimeout> | null = null;
  private zu = false;
  private zaehler = 0;
  private readonly o: Required<RelayOptionen>;

  constructor(readonly url: string, o: RelayOptionen = {}) {
    this.o = {
      socket: o.socket ?? (globalThis.WebSocket as unknown as SocketArt),
      pause: o.pause ?? 1000,
      hoechstePause: o.hoechstePause ?? 30000,
      okFrist: o.okFrist ?? 8000,
      verbindeFrist: o.verbindeFrist ?? 10000,
    };
  }

  private verbinde(): void {
    if (this.zu || this.ws) return;
    if (this.naechster) { clearTimeout(this.naechster); this.naechster = null; }
    this.zustand = 'verbinde';
    let ws: Sock;
    try {
      ws = new this.o.socket(this.url);
    } catch {
      this.verloren();
      return;
    }
    this.ws = ws;
    this.verbindeUhr = setTimeout(() => { if (ws.readyState !== 1) { try { ws.close(); } catch { /* egal */ } this.verloren(ws); } }, this.o.verbindeFrist);
    ws.onopen = () => {
      if (this.verbindeUhr) clearTimeout(this.verbindeUhr);
      this.zustand = 'offen';
      this.versuch = 0;
      this.verbindungen++;
      for (const [id, a] of this.abos) { a.eose = false; a.h.verbunden?.(this.url); ws.send(JSON.stringify(['REQ', id, ...a.filter])); }
      const s = this.schlange; this.schlange = [];
      for (const m of s) ws.send(m);
    };
    ws.onmessage = (ev) => this.nachricht(ev.data);
    ws.onclose = () => this.verloren(ws);
    ws.onerror = () => { /* onclose folgt */ };
  }

  private verloren(ws?: Sock): void {
    if (ws && ws !== this.ws) return;
    if (this.verbindeUhr) clearTimeout(this.verbindeUhr);
    this.ws = null;
    this.zustand = 'zu';
    // Abos, die noch auf EOSE warten, erfahren, dass dieses Relay gerade nichts liefert (Abgleich wartet nicht ewig auf ein totes Relay).
    for (const a of this.abos.values()) if (!a.eose) { a.eose = true; a.h.eose?.(this.url, 'nicht-erreichbar'); }
    if (this.zu || (this.abos.size === 0 && this.schlange.length === 0 && this.warteOk.size === 0)) return;
    const pause = Math.min(this.o.hoechstePause, this.o.pause * 2 ** Math.min(this.versuch++, 10));
    // Streuung bis 25 %, damit nicht alle Geräte im selben Takt anklopfen (nur Netz, keine Spielentscheidung)
    this.naechster = setTimeout(() => { this.naechster = null; this.verbinde(); }, pause * (1 + Math.random() * 0.25));
  }

  private nachricht(roh: unknown): void {
    let m: unknown[];
    try {
      m = JSON.parse(String(roh));
      if (!Array.isArray(m)) return;
    } catch {
      return; // Unverständliches nie zum Absturz führen lassen
    }
    const art = m[0];
    if (art === 'EVENT' && typeof m[1] === 'string') {
      const a = this.abos.get(m[1]);
      const e = m[2];
      // nur gültige und zum Filter passende Ereignisse: ein Relay kann alles schicken
      if (a && gueltig(e) && passtEiner(a.filter, e)) a.h.ereignis(e, this.url);
    } else if (art === 'EOSE' && typeof m[1] === 'string') {
      const a = this.abos.get(m[1]);
      if (a && !a.eose) { a.eose = true; a.h.eose?.(this.url); }
    } else if (art === 'CLOSED' && typeof m[1] === 'string') {
      const a = this.abos.get(m[1]);
      if (a) { this.abos.delete(m[1]); if (!a.eose) a.h.eose?.(this.url, String(m[2] ?? 'closed')); }
    } else if (art === 'OK' && typeof m[1] === 'string') {
      const w = this.warteOk.get(m[1]);
      if (w) { this.warteOk.delete(m[1]); clearTimeout(w.uhr); w.fertig({ relay: this.url, ok: m[2] === true, nachricht: String(m[3] ?? '') }); }
    }
    // NOTICE: NIP-01 legt keine Behandlung fest – ignoriert.
  }

  private sende(m: string): void {
    if (this.ws && this.zustand === 'offen') this.ws.send(m);
    else { this.schlange.push(m); this.verbinde(); }
  }

  abonnieren(filter: Filter[], h: AboHandler): Abo {
    const id = `fs${(this.zaehler++).toString(36)}`;
    this.abos.set(id, { filter, h, eose: false });
    if (this.ws && this.zustand === 'offen') { h.verbunden?.(this.url); this.ws.send(JSON.stringify(['REQ', id, ...filter])); }
    else this.verbinde();
    return {
      schliessen: () => {
        if (!this.abos.delete(id)) return;
        if (this.ws && this.zustand === 'offen') this.ws.send(JSON.stringify(['CLOSE', id]));
      },
    };
  }

  senden(e: Ereignis): Promise<SendeErgebnis> {
    return new Promise((fertig) => {
      const alt = this.warteOk.get(e.id);
      if (alt) { clearTimeout(alt.uhr); alt.fertig({ relay: this.url, ok: false, nachricht: 'ersetzt' }); }
      const uhr = setTimeout(() => { this.warteOk.delete(e.id); fertig({ relay: this.url, ok: false, nachricht: 'zeit' }); }, this.o.okFrist);
      this.warteOk.set(e.id, { fertig, uhr });
      this.sende(JSON.stringify(['EVENT', e]));
    });
  }

  /// Sofort neu verbinden (App kam in den Vordergrund; eingefrorene Verbindung sieht offen aus und ist tot).
  wecken(): void {
    if (this.zu) return;
    this.versuch = 0;
    const ws = this.ws;
    this.ws = null;
    this.zustand = 'zu';
    if (ws) { ws.onclose = null; try { ws.close(); } catch { /* egal */ } }
    if (this.abos.size || this.schlange.length || this.warteOk.size) this.verbinde();
  }

  schliessen(): void {
    this.zu = true;
    if (this.naechster) clearTimeout(this.naechster);
    if (this.verbindeUhr) clearTimeout(this.verbindeUhr);
    for (const w of this.warteOk.values()) { clearTimeout(w.uhr); w.fertig({ relay: this.url, ok: false, nachricht: 'geschlossen' }); }
    this.warteOk.clear();
    this.abos.clear();
    this.schlange = [];
    const ws = this.ws;
    this.ws = null;
    this.zustand = 'zu';
    if (ws) { ws.onclose = null; try { ws.close(); } catch { /* egal */ } }
  }
}

// ---- mehrere Relays als eines ----

export class RelayPool {
  readonly relays: Relay[];
  constructor(urls: readonly string[], o: RelayOptionen = {}) {
    this.relays = [...new Set(urls)].map((u) => new Relay(u, o));
  }

  /// Hört auf allen Relays; jedes Ereignis kommt nur einmal. eose(alle) meldet, wenn jedes Relay seine gespeicherten Ereignisse
  /// geliefert hat oder gerade nicht erreichbar ist; eoseRelay meldet je Relay (für das Nachreichen fehlender Ereignisse).
  abonnieren(filter: Filter[], h: { ereignis(e: Ereignis, relay: string): void; eose?(): void; eoseRelay?(relay: string, fehler?: string): void; verbunden?(relay: string): void }): Abo {
    const gesehen = new Set<string>();
    const offen = new Set(this.relays.map((r) => r.url));
    let gemeldet = false;
    const abos = this.relays.map((r) => r.abonnieren(filter, {
      verbunden: (relay) => h.verbunden?.(relay),
      ereignis: (e, relay) => {
        h.ereignis(e, relay); // je Relay melden (wer hat was), Doppelte filtert der Empfänger über gesehen
        gesehen.add(e.id);
      },
      eose: (relay, fehler) => {
        h.eoseRelay?.(relay, fehler);
        offen.delete(relay);
        if (offen.size === 0 && !gemeldet) { gemeldet = true; h.eose?.(); }
      },
    }));
    return { schliessen: () => abos.forEach((a) => a.schliessen()) };
  }

  /// An alle Relays; ok, wenn mindestens eines angenommen hat. Standard: wartet auf alle (auch auf ein stummes bis zur Frist).
  /// `schnell`: kehrt zurück, sobald das erste Relay angenommen hat (oder alle geantwortet haben); die übrigen Antworten kommen
  /// danach einzeln über `je` (so hält ein hängendes Relay keinen Spielzug auf).
  async senden(e: Ereignis, nur?: readonly string[], o: { schnell?: boolean; je?: (x: SendeErgebnis) => void } = {}): Promise<{ ok: boolean; je: SendeErgebnis[] }> {
    const ziel = nur ? this.relays.filter((r) => nur.includes(r.url)) : this.relays;
    if (!o.schnell) {
      const je = await Promise.all(ziel.map((r) => r.senden(e)));
      for (const x of je) o.je?.(x);
      return { ok: je.some((x) => x.ok), je };
    }
    return new Promise((fertig) => {
      const je: SendeErgebnis[] = [];
      let aus = false;
      const ende = (ok: boolean): void => { if (!aus) { aus = true; fertig({ ok, je: [...je] }); } };
      if (!ziel.length) return ende(false);
      for (const r of ziel) {
        void r.senden(e).then((x) => {
          je.push(x); o.je?.(x);
          if (x.ok) ende(true); else if (je.length === ziel.length) ende(false);
        });
      }
    });
  }

  wecken(): void { this.relays.forEach((r) => r.wecken()); }
  schliessen(): void { this.relays.forEach((r) => r.schliessen()); }

  /// Wie viele Relays gerade offen sind (für den Verbindungsstatus).
  zaehlen(): { offen: number; gesamt: number } {
    return { offen: this.relays.filter((r) => r.zustand === 'offen').length, gesamt: this.relays.length };
  }
  /// Meldet jeden Wechsel eines Relays; liefert die Abmeldung.
  zustandBeobachten(f: () => void): () => void {
    const ab = this.relays.map((r) => r.zustandBeobachten(f));
    return () => ab.forEach((a) => a());
  }
}
