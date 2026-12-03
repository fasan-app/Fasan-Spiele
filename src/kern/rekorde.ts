// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Rekorde für Rätsel: gelöst-Zähler, beste Zahl an Zügen und beste Zeit je Spiel und Größe. MPL-2.0
import { lesen, schreiben } from './speicher';

export interface Rekord { geloest: number; besteZuege: number | null; besteZeit: number | null }

export async function rekord(id: string): Promise<Rekord> {
  return (await lesen<Rekord>(`rekord/${id}`)) ?? { geloest: 0, besteZuege: null, besteZeit: null };
}
/// Trägt eine Lösung ein und sagt, was neu ist.
export async function geschafft(id: string, zuege: number | null, zeitMs: number | null): Promise<{ r: Rekord; neuZuege: boolean; neuZeit: boolean }> {
  const r = await rekord(id);
  const neuZuege = zuege !== null && (r.besteZuege === null || zuege < r.besteZuege);
  const neuZeit = zeitMs !== null && (r.besteZeit === null || zeitMs < r.besteZeit);
  const n: Rekord = { geloest: r.geloest + 1, besteZuege: neuZuege ? zuege : r.besteZuege, besteZeit: neuZeit ? zeitMs : r.besteZeit };
  await schreiben(`rekord/${id}`, n);
  return { r: n, neuZuege, neuZeit };
}
export const zeitText = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
