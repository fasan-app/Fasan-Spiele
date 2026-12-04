// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Verbindung zwischen Spielrahmen und Vorschaltseite (Entwurf V2): Der Rahmen kennt Spiel und Anleitung,
// das Spiel kennt seine Einstellungen und seinen Stand. MPL-2.0
import { getContext, setContext } from 'svelte';
import type { SpielEintrag } from '../spiele/katalog';

export interface Wert<W> { wert: W; text: string; aus?: string }
export interface RahmenZugang { spiel: SpielEintrag; anleitungZeigen: () => void; zustand: { vorschalt: boolean } }
const SCHLUESSEL = Symbol('fasan-rahmen');
export const rahmenSetzen = (z: RahmenZugang) => setContext(SCHLUESSEL, z);
export const rahmen = () => getContext<RahmenZugang | undefined>(SCHLUESSEL);

/** „Dein Stand“ für Rätsel mit Rekord (gelöst, beste Züge, beste Zeit). Fehlendes steht als „–“, damit nichts springt. */
export function rekordWerte(r: { geloest: number; besteZuege: number | null; besteZeit: number | null } | null, t: (k: 'vorschalt.geloest' | 'vorschalt.besteZuege' | 'vorschalt.besteZeit') => string,
  mitZeit = false, zeit = (ms: number) => String(ms)) {
  const w = [{ wert: String(r?.geloest ?? 0), text: t('vorschalt.geloest') }, { wert: r?.besteZuege != null ? String(r.besteZuege) : '–', text: t('vorschalt.besteZuege') }];
  if (mitZeit) w.push({ wert: r?.besteZeit != null ? zeit(r.besteZeit) : '–', text: t('vorschalt.besteZeit') });
  return w;
}
