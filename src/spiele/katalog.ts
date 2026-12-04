// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Katalog: jedes Spiel meldet sich hier mit seinen Angaben an. Die Ansicht wird erst beim Öffnen geladen, damit
// der erste Start nicht alle Spiele mitschleppt. Neues Spiel = Ordner unter src/spiele/ plus ein Eintrag hier. MPL-2.0
import type { Component } from 'svelte';

import { t, type Schluessel } from '../texte';

export type Kategorie = 'reaktion' | 'gedaechtnis' | 'lernen' | 'ruhe' | 'raetsel' | 'arcade' | 'musik' | 'brett';
export interface SpielEintrag {
  id: string;
  /** Name, Kurzbeschreibung und Anleitung kommen aus den Sprachdateien (spiel.<id>.name/.kurz/.anleitung). */
  readonly name: string;
  readonly kurz: string; // ein Satz, was man tut
  readonly anleitung: string[]; // Bedienungsanleitung, Schritt für Schritt
  spieler: string; // Anzeige, z. B. „1“ oder „2“
  kategorie: Kategorie;
  farben: [string, string];
  form: 'kreis' | 'quadrat' | 'raute' | 'balken';
  laden: () => Promise<{ default: Component }>;
}
type Daten = Omit<SpielEintrag, 'name' | 'kurz' | 'anleitung'>;
/** Eintrag mit Texten aus der aktuellen Sprache (Getter: ändert sich die Sprache, ändern sich die Texte). */
function spiel(d: Daten): SpielEintrag {
  const k = (teil: string) => `spiel.${d.id}.${teil}` as Schluessel;
  return { ...d, get name() { return t(k('name')); }, get kurz() { return t(k('kurz')); }, get anleitung() { return t(k('anleitung')).split('\n'); } };
}
const KAT: Kategorie[] = ['reaktion', 'gedaechtnis', 'lernen', 'raetsel', 'arcade', 'musik', 'brett', 'ruhe'];
export const KATEGORIEN = Object.fromEntries(KAT.map((k) => [k, ''])) as Record<Kategorie, string>;
for (const k of KAT) Object.defineProperty(KATEGORIEN, k, { get: () => t(`kategorie.${k}` as Schluessel), enumerable: true });

export const SPIELE: SpielEintrag[] = [
  spiel({ id: 'reaktion', spieler: '1', kategorie: 'reaktion', farben: ['#C2410C', '#E9B23C'], form: 'kreis', laden: () => import('./reaktion/Ansicht.svelte') }),
  spiel({ id: 'gruen', spieler: '1', kategorie: 'reaktion', farben: ['#009E73', '#D55E00'], form: 'kreis', laden: () => import('./gruen/Ansicht.svelte') }),
  spiel({ id: 'wahl', spieler: '1', kategorie: 'reaktion', farben: ['#0072B2', '#E9B23C'], form: 'balken', laden: () => import('./wahl/Ansicht.svelte') }),
  spiel({ id: 'farbwort', spieler: '1', kategorie: 'reaktion', farben: ['#D55E00', '#0072B2'], form: 'quadrat', laden: () => import('./farbwort/Ansicht.svelte') }),
  spiel({ id: 'timing', spieler: '1', kategorie: 'reaktion', farben: ['#56B4E9', '#C2410C'], form: 'balken', laden: () => import('./timing/Ansicht.svelte') }),
  spiel({ id: 'ziele', spieler: '1', kategorie: 'reaktion', farben: ['#C2410C', '#56B4E9'], form: 'kreis', laden: () => import('./ziele/Ansicht.svelte') }),
  spiel({ id: 'zahlentafel', spieler: '1', kategorie: 'reaktion', farben: ['#1D4E89', '#E9B23C'], form: 'quadrat', laden: () => import('./zahlentafel/Ansicht.svelte') }),
  spiel({ id: 'zahlen', spieler: '1', kategorie: 'gedaechtnis', farben: ['#8E44AD', '#E9B23C'], form: 'quadrat', laden: () => import('./zahlen/Ansicht.svelte') }),
  spiel({ id: 'leuchtfelder', spieler: '1', kategorie: 'gedaechtnis', farben: ['#E9B23C', '#0072B2'], form: 'quadrat', laden: () => import('./leuchtfelder/Ansicht.svelte') }),
  spiel({ id: 'tonfolge', spieler: '1', kategorie: 'gedaechtnis', farben: ['#009E73', '#D55E00'], form: 'kreis', laden: () => import('./tonfolge/Ansicht.svelte') }),
  spiel({ id: 'nback', spieler: '1', kategorie: 'gedaechtnis', farben: ['#8E44AD', '#56B4E9'], form: 'quadrat', laden: () => import('./nback/Ansicht.svelte') }),
  spiel({ id: 'einkauf', spieler: '1', kategorie: 'gedaechtnis', farben: ['#009E73', '#E9B23C'], form: 'balken', laden: () => import('./einkauf/Ansicht.svelte') }),
  spiel({ id: 'einmaleins', spieler: '1', kategorie: 'lernen', farben: ['#0072B2', '#E9B23C'], form: 'quadrat', laden: () => import('./rechnen/Einmaleins.svelte') }),
  spiel({ id: 'kopfrechnen', spieler: '1', kategorie: 'lernen', farben: ['#D55E00', '#0072B2'], form: 'quadrat', laden: () => import('./rechnen/Kopfrechnen.svelte') }),
  spiel({ id: 'uhr', spieler: '1', kategorie: 'lernen', farben: ['#1B1B1A', '#C2410C'], form: 'kreis', laden: () => import('./uhr/Ansicht.svelte') }),
  spiel({ id: 'morse', spieler: '1', kategorie: 'lernen', farben: ['#1B1B1A', '#E9B23C'], form: 'balken', laden: () => import('./morse/Ansicht.svelte') }),
  spiel({ id: 'quiz', spieler: '1', kategorie: 'lernen', farben: ['#6366F1', '#E9B23C'], form: 'quadrat', laden: () => import('./quiz/Ansicht.svelte') }),
  spiel({ id: 'raumblick', spieler: '1', kategorie: 'lernen', farben: ['#E9B23C', '#3B82F6'], form: 'quadrat', laden: () => import('./raumblick/Ansicht.svelte') }),
  spiel({ id: 'lichter', spieler: '1', kategorie: 'raetsel', farben: ['#E9B23C', '#1B1B1A'], form: 'quadrat', laden: () => import('./lichter/Ansicht.svelte') }),
  spiel({ id: 'z2048', spieler: '1', kategorie: 'raetsel', farben: ['#E9B23C', '#C2410C'], form: 'quadrat', laden: () => import('./z2048/Ansicht.svelte') }),
  spiel({ id: 'minen', spieler: '1', kategorie: 'raetsel', farben: ['#5C5A56', '#B3261E'], form: 'quadrat', laden: () => import('./minen/Ansicht.svelte') }),
  spiel({ id: 'schiebe', spieler: '1', kategorie: 'raetsel', farben: ['#0072B2', '#009E73'], form: 'quadrat', laden: () => import('./schiebe/Ansicht.svelte') }),
  spiel({ id: 'fluten', spieler: '1', kategorie: 'raetsel', farben: ['#009E73', '#CC79A7'], form: 'quadrat', laden: () => import('./fluten/Ansicht.svelte') }),
  spiel({ id: 'bloecke', spieler: '1', kategorie: 'raetsel', farben: ['#0072B2', '#E9B23C'], form: 'quadrat', laden: () => import('./bloecke/Ansicht.svelte') }),
  spiel({ id: 'schlange', spieler: '1', kategorie: 'raetsel', farben: ['#009E73', '#D55E00'], form: 'balken', laden: () => import('./schlange/Ansicht.svelte') }),
  spiel({ id: 'wortraten', spieler: '1–2', kategorie: 'raetsel', farben: ['#C2410C', '#56B4E9'], form: 'kreis', laden: () => import('./wortraten/Ansicht.svelte') }),
  spiel({ id: 'atem', spieler: '1', kategorie: 'ruhe', farben: ['#009E73', '#56B4E9'], form: 'kreis', laden: () => import('./atem/Ansicht.svelte') }),
  spiel({ id: 'mauerbrecher', spieler: '1', kategorie: 'arcade', farben: ['#3B82F6', '#E5484D'], form: 'balken', laden: () => import('./arcade/Mauerbrecher.svelte') }),
  spiel({ id: 'paddel', spieler: '1', kategorie: 'arcade', farben: ['#0B3B2E', '#FFE066'], form: 'balken', laden: () => import('./arcade/Paddel.svelte') }),
  spiel({ id: 'weltraum', spieler: '1', kategorie: 'arcade', farben: ['#03040A', '#A855F7'], form: 'raute', laden: () => import('./arcade/Weltraum.svelte') }),
  spiel({ id: 'stadtschutz', spieler: '1', kategorie: 'arcade', farben: ['#2A1B3D', '#FF8A4C'], form: 'kreis', laden: () => import('./arcade/Stadtschutz.svelte') }),
  spiel({ id: 'flattern', spieler: '1', kategorie: 'arcade', farben: ['#7CC6F2', '#E9B23C'], form: 'kreis', laden: () => import('./arcade/Flattern.svelte') }),
  spiel({ id: 'wuestenlauf', spieler: '1', kategorie: 'arcade', farben: ['#F6C98E', '#C2410C'], form: 'balken', laden: () => import('./arcade/Wuestenlauf.svelte') }),
  spiel({ id: 'tauziehen', spieler: '1–2', kategorie: 'arcade', farben: ['#C2410C', '#1D4E89'], form: 'balken', laden: () => import('./tauziehen/Ansicht.svelte') }),
  spiel({ id: 'kartoffel', spieler: '2–8', kategorie: 'arcade', farben: ['#E9B23C', '#E5484D'], form: 'kreis', laden: () => import('./kartoffel/Ansicht.svelte') }),
  spiel({ id: 'gluecksrad', spieler: '1–3', kategorie: 'raetsel', farben: ['#0F766E', '#E9B23C'], form: 'kreis', laden: () => import('./gluecksrad/Ansicht.svelte') }),
  spiel({ id: 'zufallsrad', spieler: '1–8', kategorie: 'ruhe', farben: ['#E5484D', '#3B82F6'], form: 'kreis', laden: () => import('./zufallsrad/Ansicht.svelte') }),
  spiel({ id: 'buehne', spieler: '1', kategorie: 'musik', farben: ['#3B82F6', '#E9B23C'], form: 'balken', laden: () => import('./buehne/Ansicht.svelte') }),
  spiel({ id: 'vier', spieler: '2', kategorie: 'brett', farben: ['#C2410C', '#1D4E89'], form: 'kreis', laden: () => import('./vier/Ansicht.svelte') }),
];


export const finde = (id: string): SpielEintrag | undefined => SPIELE.find((s) => s.id === id);
