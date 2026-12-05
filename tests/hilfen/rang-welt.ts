// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Testwelt für Ranglisten: erfundene Personen (tests/hilfen/vertrauen-welt.ts), erfundene Partien mit echten Signaturen. MPL-2.0
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { Ereignis } from '../../src/netz/nostr';
import { ausgaenge, haelfte, inhaltBauen, sammle, type Zeugnis, type ZeugnisInhalt } from '../../src/kern/rangliste';
import { person, tag, T0, type Person } from './vertrauen-welt';
export { person, tag, T0, strom } from './vertrauen-welt';
export type { Person } from './vertrauen-welt';

let zaehler = 0;
export const kette = (n: string | number) => bytesToHex(sha256(utf8ToBytes(`kette:${n}`)));

export interface PartieAngabe { spiel?: string; klasse?: string; zuege?: number; punkte?: number[]; id?: string }
export function inhalt(spieler: Person[], sieger: number[], zeit: number, a: PartieAngabe = {}): ZeugnisInhalt {
  const id = a.id ?? `partie-${zaehler++}`;
  const aus = ausgaenge(sieger, spieler.length);
  const i = inhaltBauen({ spiel: a.spiel ?? 'dame', klasse: a.klasse ?? 'deutsch', partie: id, kette: kette(id), zuege: a.zuege ?? 30,
    teilnehmer: spieler.map((p, n) => ({ konto: p.pub, ausgang: aus[n]!, punkte: a.punkte?.[n] ?? (aus[n] === 's' ? 2 : aus[n] === 'u' ? 1 : 0) })) });
  if (!i) throw new Error('Testinhalt ungültig');
  void zeit;
  return i;
}
/// Alle Hälften einer Partie (jede Seite signiert den gleichen Inhalt, Zeiten knapp versetzt).
export function haelften(spieler: Person[], sieger: number[], zeit: number, a: PartieAngabe = {}): Ereignis[] {
  const i = inhalt(spieler, sieger, zeit, a);
  return spieler.map((p, n) => haelfte(p.priv, i, zeit + n));
}
export function partie(spieler: Person[], sieger: number[], zeit: number, a: PartieAngabe = {}): Zeugnis {
  const z = sammle(haelften(spieler, sieger, zeit, a))[0];
  if (!z) throw new Error('Zeugnis unvollständig');
  return z;
}
export { sammle };
