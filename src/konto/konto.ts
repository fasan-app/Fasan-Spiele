// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Konto: 12 Wörter (NIP-06 wie Split, schluessel.ts), Anzeigename und Farbe. Ablage verschlüsselt im Gerät.
// Wie Split gibt es kein öffentliches Profil (kein kind-0-Ereignis): Name und Farbe reisen nur verschlüsselt – im Raum
// (Begrüßung, partie.ts) und im eigenen Konto-Ereignis (NIP-44 an sich selbst, wie Split „fs:account:v1“).
//
// Konto-Ereignis je Gerät: kind 30078 mit d „fasan-spiele:konto:v1:<gerät>“. Warum je Gerät: Ein ersetzbares Ereignis für das
// ganze Konto würde ein Gerät mit altem Stand das neuere des anderen überschreiben lassen (der Split-Fehler vom 08.11.,
// Beschluss 03.12.). So schreibt jedes Gerät nur sein eigenes; gelesen wird die Vereinigung aller. Eigenes d-Präfix, damit Split
// (d „fs:account:v1“, gleicher Schlüssel, gleiche Art) nie überschrieben wird.
//
// Stufe 1 der Sicherheit (Beschluss 18.12., Spezifikation Split docs/SICHERHEIT.md): Der Inhalt ist nicht mehr NIP-44 an sich
// selbst – das kann lesen, wer später aus dem öffentlichen Schlüssel den geheimen errechnet (Quantenrechner, „heute speichern,
// später entschlüsseln“) –, sondern ChaCha20-Poly1305 mit einem Schlüssel aus dem BIP-39-Samen der Wörter (HKDF-SHA256, Salz
// „fasan/konto-archiv/v1“, info „spiele/konto“), Präfix „fsk2:“. Alte Ereignisse (NIP-44) werden noch gelesen; ein Gerät mit
// Wörtern ersetzt sein eigenes altes sofort. MPL-2.0
import { ausPrivat, ausWoertern, neueWoerter, samenAusWoertern } from './schluessel';
import { erstelle, gueltig, jetztSekunden, tagWert, type Ereignis } from '../netz/nostr';
import { jsonAuffuellen, konversationsSchluessel, nip44Entschluesseln, nip44Verschluesseln, oeffnen, versiegeln, zufall } from '../netz/verschluesselung';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

export const FARBEN = 6; // Anzahl in spiele/farben.ts (Okabe-Ito)
export const NAME_MAX = 40;

export interface Konto {
  priv: string;
  pub: string;
  /// fehlt nur bei einem Konto, das ohne Wörter übernommen wurde (heute nicht möglich, für später: Passkey, Split-Übernahme)
  woerter?: string;
  name: string;
  farbe: number;
}

export type KontoFehler = 'woerter-ungueltig';
export class KontoAusnahme extends Error {
  constructor(readonly code: KontoFehler) { super(code); }
}

/// Wörter, wie Menschen sie einfügen: Nummern („1. wort“), Kommas, Zeilen und Großschreibung egal (wie Split normalizeWords).
export const normalisiereWoerter = (w: string): string =>
  w.toLowerCase().replace(/[0-9]+[.):]?/g, ' ').split(/[^a-zäöüß]+/).filter(Boolean).join(' ');

const ordneName = (n: string) => n.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX);
const ordneFarbe = (f: number) => (Number.isInteger(f) && f >= 0 && f < FARBEN ? f : 0);

export function kontoAnlegen(name = '', farbe = 0): Konto {
  const woerter = neueWoerter();
  return { ...ausWoertern(woerter), woerter, name: ordneName(name), farbe: ordneFarbe(farbe) };
}

export function kontoWiederherstellen(woerter: string, name = '', farbe = 0): Konto {
  const w = normalisiereWoerter(woerter);
  let k;
  try { k = ausWoertern(w); } catch { throw new KontoAusnahme('woerter-ungueltig'); }
  return { ...k, woerter: w, name: ordneName(name), farbe: ordneFarbe(farbe) };
}

export const mitName = (k: Konto, name: string): Konto => ({ ...k, name: ordneName(name) });
export const mitFarbe = (k: Konto, farbe: number): Konto => ({ ...k, farbe: ordneFarbe(farbe) });

// ---- Ablage im Gerät ----

/// Ort für ein Geheimnis (Text). Browser: IdbTresor; Tests: FlüchtigerTresor.
export interface Tresor {
  lesen(): Promise<string | undefined>;
  schreiben(wert: string): Promise<void>;
  loeschen(): Promise<void>;
}

export class FluechtigerTresor implements Tresor {
  wert: string | undefined;
  async lesen() { return this.wert; }
  async schreiben(w: string) { this.wert = w; }
  async loeschen() { this.wert = undefined; }
}

/// Verschlüsselt mit AES-GCM; der Schlüssel ist ein nicht exportierbarer CryptoKey in IndexedDB. Schützt gegen das Mitlesen
/// gespeicherter Dateien (Sicherungen, Kopien des Profilordners, Ausleseprogramme für Browserdaten): die Rohbytes des Schlüssels
/// verlassen die Krypto-Schicht des Browsers nie. Schützt NICHT gegen Schadcode im selben Browserprofil oder in dieser Seite,
/// der den Schlüssel benutzen kann. Stärker wäre ein Passkey mit PRF (Probe in proben/passkey.js; Firefox Android lieferte kein PRF).
export class IdbTresor implements Tresor {
  private static DB = 'fasan-spiele-tresor';
  constructor(private readonly name = 'konto') {}

  private db(): Promise<IDBDatabase> {
    return new Promise((res, rej) => {
      const r = indexedDB.open(IdbTresor.DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('t');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  /// Seite wird verlassen: Firefox wirft „InvalidStateError: Navigated away from page“. Der Zugriff bleibt dann offen (nie „kein Konto“ melden).
  private tx(d: IDBDatabase, art?: IDBTransactionMode): IDBTransaction | null {
    try { return d.transaction('t', art); } catch (f) { if (f instanceof DOMException && f.name === 'InvalidStateError') return null; throw f; }
  }
  private async get<T>(k: string): Promise<T | undefined> {
    const d = await this.db();
    return new Promise((res, rej) => {
      const t = this.tx(d);
      if (!t) return;
      const r = t.objectStore('t').get(k);
      r.onsuccess = () => res(r.result as T | undefined);
      r.onerror = () => rej(r.error);
    });
  }
  private async put(k: string, v: unknown): Promise<void> {
    const d = await this.db();
    return new Promise((res, rej) => {
      const tx = this.tx(d, 'readwrite');
      if (!tx) return;
      if (v === undefined) tx.objectStore('t').delete(k); else tx.objectStore('t').put(v, k);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
  private async schluessel(): Promise<CryptoKey> {
    const da = await this.get<CryptoKey>('schluessel');
    if (da) return da;
    const neu = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await this.put('schluessel', neu);
    return neu;
  }
  async lesen(): Promise<string | undefined> {
    const z = await this.get<{ iv: Uint8Array; daten: ArrayBuffer }>(this.name);
    if (!z) return undefined;
    const k = await this.schluessel();
    const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: z.iv as BufferSource, additionalData: new TextEncoder().encode(this.name) }, k, z.daten);
    return new TextDecoder().decode(klar);
  }
  async schreiben(wert: string): Promise<void> {
    const k = await this.schluessel();
    const iv = zufall(12);
    const daten = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: new TextEncoder().encode(this.name) }, k, new TextEncoder().encode(wert));
    await this.put(this.name, { iv, daten });
  }
  async loeschen(): Promise<void> { await this.put(this.name, undefined); }
}

interface Abgelegt { v: 1; priv: string; woerter?: string; name: string; farbe: number; geraet: string }

export async function kontoSpeichern(t: Tresor, k: Konto, geraet?: string): Promise<void> {
  const alt = await geraetVon(t);
  const a: Abgelegt = { v: 1, priv: k.priv, woerter: k.woerter, name: k.name, farbe: k.farbe, geraet: geraet ?? alt ?? bytesToHex(zufall(8)) };
  await t.schreiben(JSON.stringify(a));
}

async function geraetVon(t: Tresor): Promise<string | undefined> {
  const s = await t.lesen();
  return s ? (JSON.parse(s) as Abgelegt).geraet : undefined;
}

export async function kontoLaden(t: Tresor): Promise<(Konto & { geraet: string }) | undefined> {
  const s = await t.lesen();
  if (!s) return undefined;
  const a = JSON.parse(s) as Abgelegt;
  const k = ausPrivat(a.priv);
  if (a.woerter && ausWoertern(a.woerter).priv !== a.priv) throw new Error('Ablage widersprüchlich');
  return { ...k, woerter: a.woerter, name: a.name, farbe: a.farbe, geraet: a.geraet };
}

export const kontoVergessen = (t: Tresor): Promise<void> => t.loeschen();

// ---- Konto-Ereignis (verschlüsselt an sich selbst) ----

export const KIND_DATEN = 30078; // NIP-78, wie Split
export const KONTO_T = 'fasan-spiele:konto';
const kontoD = (geraet: string) => `fasan-spiele:konto:v1:${geraet}`;

export interface KontoRaum { schluessel: string; relays: string[]; spiel?: string }
export interface KontoInhalt {
  v: 1;
  /// Zähler für Name und Farbe: höherer Stand gewinnt, bei Gleichstand die kleinere Gerätekennung. Nie die Uhr.
  stand: number;
  name: string;
  farbe: number;
  raeume: KontoRaum[];
  /// verlassene Räume (Raumschlüssel), damit sie auf anderen Geräten nicht wieder auftauchen
  entfernt: string[];
}

/// vorig = created_at des letzten eigenen Konto-Ereignisses dieses Geräts: Das Relay behält je d nur das Ereignis mit dem
/// größten created_at (NIP-01), zwei Änderungen in derselben Sekunde würden sonst verloren gehen.
export function kontoEreignis(k: Konto, geraet: string, inhalt: KontoInhalt, vorig = 0): Ereignis {
  const d = kontoD(geraet);
  const json = JSON.stringify(inhalt);
  const content = k.woerter
    ? KONTO_SIEGEL + versiegeln(jsonAuffuellen(json), kontoArchivSchluessel(k.woerter), `${d}|${k.pub}`)
    : nip44Verschluesseln(json, konversationsSchluessel(k.priv, k.pub)); // ohne Wörter (heute nicht möglich) bleibt nur die alte Form
  return erstelle(k.priv, { kind: KIND_DATEN, tags: [['d', d], ['t', KONTO_T]], content, created_at: Math.max(jetztSekunden(), vorig + 1) });
}

/// Präfix des versiegelten Konto-Ereignisses (gleich wie Split).
export const KONTO_SIEGEL = 'fsk2:';

const archivSchluessel = new Map<string, Uint8Array>();

/// Konto-Archivschlüssel (32 Bytes) der Wörter; einmal je Wörter berechnet (der Samen sind 2048 Runden PBKDF2).
export function kontoArchivSchluessel(woerter: string): Uint8Array {
  const w = normalisiereWoerter(woerter);
  let s = archivSchluessel.get(w);
  if (!s) {
    s = hkdf(sha256, samenAusWoertern(w), utf8ToBytes('fasan/konto-archiv/v1'), utf8ToBytes('spiele/konto'), 32);
    archivSchluessel.set(w, s);
  }
  return s;
}

/// Liest ein eigenes Konto-Ereignis; null, wenn es nicht von diesem Konto ist oder nicht lesbar. versiegelt = neue Form (Stufe 1).
export function kontoEreignisLesen(k: Konto, e: Ereignis): { geraet: string; inhalt: KontoInhalt; versiegelt: boolean } | null {
  if (!gueltig(e) || e.pubkey !== k.pub || e.kind !== KIND_DATEN) return null;
  const d = tagWert(e, 'd') ?? '';
  if (!d.startsWith('fasan-spiele:konto:v1:')) return null;
  try {
    const versiegelt = e.content.startsWith(KONTO_SIEGEL);
    if (versiegelt && !k.woerter) return null;
    const klar = versiegelt
      ? oeffnen(e.content.slice(KONTO_SIEGEL.length), kontoArchivSchluessel(k.woerter!), `${d}|${k.pub}`)
      : nip44Entschluesseln(e.content, konversationsSchluessel(k.priv, k.pub));
    const i = JSON.parse(klar) as KontoInhalt;
    if (i.v !== 1 || !Array.isArray(i.raeume)) return null;
    return { geraet: d.slice('fasan-spiele:konto:v1:'.length), inhalt: i, versiegelt };
  } catch {
    return null;
  }
}

/// Vereinigung der Stände aller Geräte: Räume = alle minus entfernte; Name/Farbe vom höchsten Stand. Reihenfolge egal.
export function kontoZusammenfuehren(staende: { geraet: string; inhalt: KontoInhalt }[]): KontoInhalt {
  const entfernt = new Set(staende.flatMap((s) => s.inhalt.entfernt ?? []));
  const raeume = new Map<string, KontoRaum>();
  for (const s of [...staende].sort((a, b) => (a.geraet < b.geraet ? -1 : 1))) for (const r of s.inhalt.raeume) if (!entfernt.has(r.schluessel) && !raeume.has(r.schluessel)) raeume.set(r.schluessel, r);
  const kopf = [...staende].sort((a, b) => b.inhalt.stand - a.inhalt.stand || (a.geraet < b.geraet ? -1 : 1))[0];
  return {
    v: 1,
    stand: kopf?.inhalt.stand ?? 0,
    name: kopf?.inhalt.name ?? '',
    farbe: kopf?.inhalt.farbe ?? 0,
    raeume: [...raeume.values()].sort((a, b) => (a.schluessel < b.schluessel ? -1 : 1)),
    entfernt: [...entfernt].sort(),
  };
}
