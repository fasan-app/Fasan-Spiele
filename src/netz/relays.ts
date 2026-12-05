// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Relay-Liste als Konfiguration: Standard wie Split, änderbar in „Profil“. Es verbindet sich nichts, solange keine
// Online-Funktion benutzt wird. Erlaubt sind wss://; ws:// nur für den eigenen Rechner (Entwicklung, Prüfung), nie für fremde. MPL-2.0
import { lesen, schreiben } from '../kern/speicher';
import { STANDARD_RELAYS } from './nostr';

const SCHLUESSEL = 'netz/relays';
export const MAX_RELAYS = 6;

export type RelayProblem = 'leer' | 'ungueltig' | 'unsicher' | 'zu-viele';

/// Prüft eine Adresse je Zeile; liefert die bereinigte Liste oder den Grund.
export function relaysPruefen(zeilen: readonly string[]): { ok: true; relays: string[] } | { ok: false; grund: RelayProblem; zeile: string } {
  const aus: string[] = [];
  for (const roh of zeilen) {
    const z = roh.trim();
    if (!z) continue;
    let u: URL;
    try { u = new URL(z); } catch { return { ok: false, grund: 'ungueltig', zeile: z }; }
    if (u.protocol === 'wss:') { /* ok */ }
    else if (u.protocol === 'ws:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)) { /* nur eigener Rechner */ }
    else return { ok: false, grund: u.protocol === 'ws:' ? 'unsicher' : 'ungueltig', zeile: z };
    if (u.username || u.password || u.hash || u.search) return { ok: false, grund: 'ungueltig', zeile: z };
    const norm = `${u.protocol}//${u.host}${u.pathname === '/' ? '' : u.pathname}`;
    if (!aus.includes(norm)) aus.push(norm);
  }
  if (!aus.length) return { ok: false, grund: 'leer', zeile: '' };
  if (aus.length > MAX_RELAYS) return { ok: false, grund: 'zu-viele', zeile: '' };
  return { ok: true, relays: aus };
}

/// Nur für die Browser-Prüfung: `window.__fasanNetz = { relays: [...] }` (nie gespeichert) ersetzt die Liste.
export async function relaysLesen(): Promise<{ relays: string[]; eigene: boolean }> {
  const t = (globalThis as unknown as { __fasanNetz?: { relays?: string[] } }).__fasanNetz?.relays;
  if (t) { const p = relaysPruefen(t); if (p.ok) return { relays: p.relays, eigene: true }; }
  const g = await lesen<string[]>(SCHLUESSEL);
  const p = g ? relaysPruefen(g) : null;
  return p?.ok ? { relays: p.relays, eigene: true } : { relays: [...STANDARD_RELAYS], eigene: false };
}

/// null = Standard wiederherstellen
export async function relaysSchreiben(relays: readonly string[] | null): Promise<void> {
  await schreiben(SCHLUESSEL, relays ? [...relays] : undefined);
}
