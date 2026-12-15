// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Protokoll: kurze Ereigniszeilen (Zug, Entscheidung des Computers, Tonstand) zum Finden und Festhalten von Fehlern.
// Nur im Gerät (IndexedDB), nie gesendet. Enthält keine Personendaten: Spieler erscheinen als Platznummer, Texte sind Spieldaten
// (Rätsel, Lösungsversuch). Ein Ring: die letzten HOECHSTENS Zeilen, ältere fallen weg. Eintragen schlägt nie fehl und blockiert nie.
import { lesen, schreiben } from './speicher';

export const HOECHSTENS = 600;
const SCHLUESSEL = 'protokoll:v1';
export interface Zeile { t: number; spiel: string; art: string; text: string }

let puffer: Zeile[] | null = null;
let geladen: Promise<void> | null = null;
let wartet: ReturnType<typeof setTimeout> | null = null;
const START = Date.now();

async function laden(): Promise<void> {
  geladen ??= (async () => {
    try { const alt = await lesen<Zeile[]>(SCHLUESSEL); puffer = [...(Array.isArray(alt) ? alt : []), ...(puffer ?? [])].slice(-HOECHSTENS); } catch { puffer ??= []; }
  })();
  return geladen;
}

function sichern(): void {
  if (wartet) return;
  wartet = setTimeout(() => { wartet = null; if (puffer) void schreiben(SCHLUESSEL, puffer).catch(() => {}); }, 1500);
}

/// Trägt eine Zeile ein. `spiel`: Katalog-ID, `art`: kurzes Stichwort (z. B. „zug“, „ki“, „ton“), `text`: eine Zeile.
export function protokolliere(spiel: string, art: string, text: string): void {
  const z: Zeile = { t: Date.now(), spiel, art, text: text.replace(/\s+/g, ' ').slice(0, 300) };
  if (puffer) { puffer.push(z); if (puffer.length > HOECHSTENS) puffer.splice(0, puffer.length - HOECHSTENS); }
  else { puffer = [z]; void laden(); }
  sichern();
}

export async function protokollLesen(): Promise<Zeile[]> { await laden(); return [...(puffer ?? [])]; }

export async function protokollLeeren(): Promise<void> {
  await laden(); puffer = [];
  if (wartet) { clearTimeout(wartet); wartet = null; }
  await schreiben(SCHLUESSEL, []).catch(() => {});
}

/// Text zum Kopieren: eine Zeile je Eintrag, Zeit in Sekunden seit Sitzungsbeginn (oder ISO-Zeit für ältere Sitzungen).
export function protokollText(z: Zeile[]): string {
  const f = (t: number) => (t >= START ? `+${((t - START) / 1000).toFixed(1)}s` : new Date(t).toISOString().slice(0, 19).replace('T', ' '));
  return z.map((x) => `${f(x.t)} ${x.spiel}/${x.art} ${x.text}`).join('\n');
}

export function _zuruecksetzen(): void { puffer = null; geladen = null; if (wartet) clearTimeout(wartet); wartet = null; }
