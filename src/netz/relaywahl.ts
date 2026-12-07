// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Relay-Auswahl für neue Räume: aus einer Kandidatenliste die schnellsten erreichbaren Relays nehmen (nur lesend:
// Verbinden und ein leeres Abo, nichts wird geschrieben). Gemessen wird im Hintergrund und gemerkt; beim Anlegen eines Raums wartet
// nichts auf eine Messung. Eigene Relay-Listen des Nutzers gelten unverändert. Bestehende Räume behalten ihre Liste. MPL-2.0
import { lesen, schreiben } from '../kern/speicher';
import { Relay, STANDARD_RELAYS, type RelayOptionen } from './nostr';

/// Standard plus weitere freie Relays, die am 07.12.2026 Schreiben und Lesen konnten (docs/ANFORDERUNGEN.md).
export const KANDIDATEN: readonly string[] = Object.freeze([...STANDARD_RELAYS, 'wss://nostr.oxtr.dev', 'wss://nostr.bitcoiner.social', 'wss://relay.snort.social']);
export const AKTIV = 5;
const SCHLUESSEL = 'netz/relaygesundheit';
const GUELTIG_MS = 12 * 3600_000;

export interface Messung { url: string; ok: boolean; ms: number }
interface Stand { zeit: number; messungen: Messung[] }

/// Reine Wahl: die schnellsten erreichbaren zuerst, bis `n`; bei zu wenigen Erreichbaren füllt die Vorgabe auf (nie weniger als 3).
export function waehle(messungen: readonly Messung[], n = AKTIV, vorgabe: readonly string[] = STANDARD_RELAYS): string[] {
  const gut = messungen.filter((m) => m.ok).sort((a, b) => a.ms - b.ms || (a.url < b.url ? -1 : 1)).map((m) => m.url);
  const aus = gut.slice(0, n);
  for (const v of vorgabe) { if (aus.length >= Math.min(n, 3)) break; if (!aus.includes(v)) aus.push(v); }
  return aus;
}

/// Ein Relay messen: Zeit bis zum Ende der gespeicherten Ereignisse eines leeren Abos. Fehler oder Frist = nicht ok.
export function messe(url: string, o: RelayOptionen & { frist?: number } = {}): Promise<Messung> {
  const frist = o.frist ?? 4000;
  return new Promise((fertig) => {
    const t0 = Date.now();
    const r = new Relay(url, { ...o, verbindeFrist: frist });
    let aus = false;
    const ende = (ok: boolean): void => { if (aus) return; aus = true; clearTimeout(uhr); abo?.schliessen(); r.schliessen(); fertig({ url, ok, ms: Date.now() - t0 }); };
    const uhr = setTimeout(() => ende(false), frist);
    const abo = r.abonnieren([{ kinds: [4078], limit: 0 }], { ereignis: () => {}, eose: (_r, fehler) => ende(!fehler) });
  });
}

export async function messeAlle(kandidaten: readonly string[] = KANDIDATEN, o: RelayOptionen & { frist?: number } = {}): Promise<Messung[]> {
  const m = await Promise.all(kandidaten.map((u) => messe(u, o)));
  await schreiben(SCHLUESSEL, { zeit: Date.now(), messungen: m });
  return m;
}

/// Für einen neuen Raum: frische gemerkte Messung nutzen, sonst die Vorgabe; eine veraltete Messung wird im Hintergrund erneuert.
export async function relaysFuerRaum(vorgabe: readonly string[] = STANDARD_RELAYS, jetzt = Date.now()): Promise<string[]> {
  const s = await lesen<Stand>(SCHLUESSEL);
  if (!s || jetzt - s.zeit > GUELTIG_MS) { void messeAlle().catch(() => {}); if (!s) return [...vorgabe]; }
  return waehle(s.messungen, AKTIV, vorgabe);
}
