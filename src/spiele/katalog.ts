// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Katalog: jedes Spiel meldet sich hier mit seinen Angaben an. Die Ansicht wird erst beim Öffnen geladen, damit
// der erste Start nicht alle Spiele mitschleppt. Neues Spiel = Ordner unter src/spiele/ plus ein Eintrag hier. MPL-2.0
import type { Component } from 'svelte';

export type Kategorie = 'reaktion' | 'gedaechtnis' | 'ruhe' | 'raetsel' | 'brett';
export interface SpielEintrag {
  id: string;
  name: string;
  kurz: string; // ein Satz, was man tut
  spieler: string; // Anzeige, z. B. „1“ oder „2“
  kategorie: Kategorie;
  farben: [string, string];
  form: 'kreis' | 'quadrat' | 'raute' | 'balken';
  laden: () => Promise<{ default: Component }>;
}

export const KATEGORIEN: Record<Kategorie, string> = {
  reaktion: 'Reaktion', gedaechtnis: 'Gedächtnis', raetsel: 'Rätsel', brett: 'Brettspiele', ruhe: 'Durchatmen',
};

export const SPIELE: SpielEintrag[] = [
  { id: 'reaktion', name: 'Reaktionszeit', kurz: 'Tippen, sobald die Fläche umschlägt.', spieler: '1', kategorie: 'reaktion',
    farben: ['#C2410C', '#E9B23C'], form: 'kreis', laden: () => import('./reaktion/Ansicht.svelte') },
  { id: 'vier', name: 'Vier in einer Reihe', kurz: 'Vier eigene Steine in eine Linie bringen.', spieler: '2', kategorie: 'brett',
    farben: ['#C2410C', '#1D4E89'], form: 'kreis', laden: () => import('./vier/Ansicht.svelte') },
];

export const finde = (id: string): SpielEintrag | undefined => SPIELE.find((s) => s.id === id);
