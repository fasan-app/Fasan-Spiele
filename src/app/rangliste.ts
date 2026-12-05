// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Ranglisten für die Oberfläche (A31): holt die Zeugnisse dieses Geräts, ruft auf Wunsch Relays ab (nur lesend und
// nachreichend, nie ohne Profil), rechnet Ranglisten aus Sicht des Profils. Rechnen steht im Kern (kern/rangliste/*). MPL-2.0
import { ranglisten, vertrauensSicht, type Ranglisten, type Zeugnis } from '../kern/rangliste';
import { RANG_SPIELE } from '../spiele/rangklassen';
import { dienst, netz } from './netz/netz.svelte';

export interface RangDaten { ich: string; zeugnisse: Zeugnis[]; vertrauen: (k: string) => number; jetzt: number }
export interface AbrufStand { gelesen: number; ausgefallen: number }

let cache: RangDaten | null = null;

/** Zeugnisse dieses Geräts (ohne Netz) und Vertrauensfunktion; null ohne Profil. */
export async function rangDaten(neu = false): Promise<RangDaten | null> {
  const d = await dienst();
  if (!netz.konto?.angemeldet) return null;
  if (cache && !neu) return cache;
  const zeugnisse = await (await d.zeugnisDienst()).zeugnisse();
  const jetzt = Math.floor(Date.now() / 1000), ich = netz.konto.pub;
  cache = { ich, zeugnisse, vertrauen: vertrauensSicht(ich, zeugnisse, jetzt), jetzt };
  return cache;
}

/** Holt Umschläge und öffentliche Ergebnisse aller Spiele von den Relays (mit Ersatz und Abgleich). */
export async function rangAbrufen(): Promise<AbrufStand | null> {
  const d = await dienst();
  if (!netz.konto?.angemeldet) return null;
  const b = await (await d.zeugnisDienst()).abrufen(RANG_SPIELE.flatMap((s) => s.klassen.map((klasse) => ({ spiel: s.id, klasse }))));
  cache = null;
  return { gelesen: b.gelesen.length, ausgefallen: b.ausgefallen.length };
}

export const rangFuer = (d: RangDaten, spiel: string, klasse: string): Ranglisten => ranglisten(d.ich, d.zeugnisse, spiel, klasse, d.jetzt, d.vertrauen);

/** Kurzname eines Schlüssels (Pseudonym): erste vier Zeichen. */
export const kurz = (k: string): string => k.slice(0, 4);
