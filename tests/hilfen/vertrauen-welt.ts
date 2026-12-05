// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Testwelt für das Vertrauensmodul: erfundene Schlüssel (aus festen Namen abgeleitet), erfundene Partien. MPL-2.0
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { erstelle, type Ereignis } from '../../src/netz/nostr';
import { TAG, leereDaten, oeffentlich, zeugnisHaelfte, buergschaft, meldung, type Daten, type Zeugnis } from '../../src/kern/vertrauen';

export const T0 = 1_800_000_000; // erfundener Nullpunkt
export const tag = (n: number): number => T0 + n * TAG;

export interface Person { priv: string; pub: string; name: string }
const pool = new Map<string, Person>();
export function person(name: string): Person {
  let p = pool.get(name);
  if (!p) {
    const priv = bytesToHex(sha256(utf8ToBytes(`fasan-vertrauen-test:${name}`)));
    pool.set(name, (p = { priv, pub: oeffentlich(priv), name }));
  }
  return p;
}

export function strom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Welt {
  daten = { ...leereDaten() } as { -readonly [K in keyof Daten]: Daten[K] extends readonly (infer E)[] ? E[] : never };
  private zaehler = 0;
  partie(a: Person, b: Person, zeit: number, id?: string): Zeugnis {
    const pid = id ?? `p${this.zaehler++}`;
    const z: Zeugnis = { a: zeugnisHaelfte(a.priv, b.pub, pid, zeit), b: zeugnisHaelfte(b.priv, a.pub, pid, zeit + 1) };
    this.daten.zeugnisse.push(z);
    return z;
  }
  /// Mehrere Partien an aufeinanderfolgenden Tagen (so, dass die Tagesdeckel nicht greifen).
  freundschaft(a: Person, b: Person, ab: number, anzahl: number): void {
    for (let i = 0; i < anzahl; i++) this.partie(a, b, tag(ab + i) + 100);
  }
  buerge(b: Person, e: Person, zeit: number): void { this.daten.buergschaften.push(buergschaft(b.priv, e.pub, zeit)); }
  /// Beweis: ein vom Gemeldeten signiertes Ereignis (erfundener Inhalt).
  beweis(ziel: Person, zeit: number): Ereignis { return erstelle(ziel.priv, { kind: 1, tags: [], content: `erfundener Verstoß ${this.zaehler++}`, created_at: zeit }); }
  melde(m: Person, ziel: Person, zeit: number, beweis?: Ereignis): Ereignis {
    const e = meldung(m.priv, beweis ?? this.beweis(ziel, zeit - 1), 'beleidigung', zeit);
    this.daten.meldungen.push(e);
    return e;
  }
}

/// Ehrliches Netz: n Personen, jede spielt mit etwa `grad` anderen, je `partien` Partien an verschiedenen Tagen in [0, tage).
export function ehrlichesNetz(w: Welt, n: number, grad: number, partien: number, tage: number, seed: number, vorsilbe = 'e'): Person[] {
  const r = strom(seed);
  const ps = Array.from({ length: n }, (_, i) => person(`${vorsilbe}${i}`));
  const paare = new Set<string>();
  // Ring sichert Zusammenhang, dazu Zufallskanten
  for (let i = 0; i < n; i++) paare.add(`${i}-${(i + 1) % n}`);
  for (let i = 0; i < n; i++) for (let j = 0; j < grad / 2 - 1; j++) { const k = Math.floor(r() * n); if (k !== i) paare.add(i < k ? `${i}-${k}` : `${k}-${i}`); }
  for (const s of paare) {
    const [i, j] = s.split('-').map(Number) as [number, number];
    if (i === j) continue;
    const start = Math.floor(r() * Math.max(1, tage - partien));
    w.freundschaft(ps[i]!, ps[j]!, start, partien);
  }
  return ps;
}
