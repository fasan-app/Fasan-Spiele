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

/**
 * Text zum Kopieren: neueste Zeile zuerst, Ortszeit, eine Kopfzeile mit Stand. Höchstens `max` Zeichen (ganze Zeilen): Die Chat-App
 * schneidet Einfügungen nach rund 20 000 Zeichen ab; vorher stand das Neueste unten und fiel weg (Nutzer 21.12.: „Protokoll von heute
 * geschickt, stand nicht drin“). `max = Infinity` für die Datei.
 */
export function protokollText(z: Zeile[], kopf = '', max = 18000): string {
  const zwei = (n: number) => String(n).padStart(2, '0');
  const f = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())} ${zwei(d.getHours())}:${zwei(d.getMinutes())}:${zwei(d.getSeconds())}`; };
  const zeilen = [...z].reverse().map((x) => `${f(x.t)} ${x.spiel}/${x.art} ${x.text}`), aus: string[] = [];
  let laenge = 0;
  for (const l of zeilen) { if (laenge + l.length + 1 > max) break; aus.push(l); laenge += l.length + 1; }
  const k = `${kopf}${kopf ? ' · ' : ''}lines ${aus.length}/${z.length} · newest first`;
  return [k, ...aus].join('\n');
}

export function _zuruecksetzen(): void { puffer = null; geladen = null; if (wartet) clearTimeout(wartet); wartet = null; }
