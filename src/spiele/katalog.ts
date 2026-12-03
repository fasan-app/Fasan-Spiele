// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Katalog: jedes Spiel meldet sich hier mit seinen Angaben an. Die Ansicht wird erst beim Öffnen geladen, damit
// der erste Start nicht alle Spiele mitschleppt. Neues Spiel = Ordner unter src/spiele/ plus ein Eintrag hier. MPL-2.0
import type { Component } from 'svelte';

export type Kategorie = 'reaktion' | 'gedaechtnis' | 'lernen' | 'ruhe' | 'raetsel' | 'brett';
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
  reaktion: 'Reaktion', gedaechtnis: 'Gedächtnis', lernen: 'Lernen', raetsel: 'Rätsel', brett: 'Brettspiele', ruhe: 'Durchatmen',
};

export const SPIELE: SpielEintrag[] = [
  { id: 'reaktion', name: 'Reaktionszeit', kurz: 'Tippen, sobald die Fläche umschlägt.', spieler: '1', kategorie: 'reaktion',
    farben: ['#C2410C', '#E9B23C'], form: 'kreis', laden: () => import('./reaktion/Ansicht.svelte') },
  { id: 'gruen', name: 'Nur bei Grün', kurz: 'Bei Grün tippen, bei Rot nicht.', spieler: '1', kategorie: 'reaktion',
    farben: ['#009E73', '#D55E00'], form: 'kreis', laden: () => import('./gruen/Ansicht.svelte') },
  { id: 'wahl', name: 'Wahlreaktion', kurz: 'Links oder rechts – so schnell wie möglich.', spieler: '1', kategorie: 'reaktion',
    farben: ['#0072B2', '#E9B23C'], form: 'balken', laden: () => import('./wahl/Ansicht.svelte') },
  { id: 'farbwort', name: 'Farbwort-Test', kurz: 'Die Schriftfarbe tippen, nicht das Wort.', spieler: '1', kategorie: 'reaktion',
    farben: ['#D55E00', '#0072B2'], form: 'quadrat', laden: () => import('./farbwort/Ansicht.svelte') },
  { id: 'timing', name: 'Timing', kurz: 'Genau zwei Sekunden abpassen.', spieler: '1', kategorie: 'reaktion',
    farben: ['#56B4E9', '#C2410C'], form: 'balken', laden: () => import('./timing/Ansicht.svelte') },
  { id: 'ziele', name: 'Ziele antippen', kurz: 'Kreise so schnell wie möglich treffen.', spieler: '1', kategorie: 'reaktion',
    farben: ['#C2410C', '#56B4E9'], form: 'kreis', laden: () => import('./ziele/Ansicht.svelte') },
  { id: 'zahlentafel', name: 'Zahlentafel', kurz: 'Zahlen 1 bis 25 der Reihe nach finden.', spieler: '1', kategorie: 'reaktion',
    farben: ['#1D4E89', '#E9B23C'], form: 'quadrat', laden: () => import('./zahlentafel/Ansicht.svelte') },
  { id: 'zahlen', name: 'Zahlen merken', kurz: 'Ziffernfolgen behalten, die immer länger werden.', spieler: '1', kategorie: 'gedaechtnis',
    farben: ['#8E44AD', '#E9B23C'], form: 'quadrat', laden: () => import('./zahlen/Ansicht.svelte') },
  { id: 'leuchtfelder', name: 'Leuchtfelder', kurz: 'Aufleuchtende Felder in der richtigen Reihenfolge antippen.', spieler: '1', kategorie: 'gedaechtnis',
    farben: ['#E9B23C', '#0072B2'], form: 'quadrat', laden: () => import('./leuchtfelder/Ansicht.svelte') },
  { id: 'tonfolge', name: 'Ton-Folge', kurz: 'Eine wachsende Folge aus Licht und Ton nachspielen.', spieler: '1', kategorie: 'gedaechtnis',
    farben: ['#009E73', '#D55E00'], form: 'kreis', laden: () => import('./tonfolge/Ansicht.svelte') },
  { id: 'nback', name: 'Zwei zurück', kurz: 'Erkennen, ob ein Buchstabe wie zwei davor ist.', spieler: '1', kategorie: 'gedaechtnis',
    farben: ['#8E44AD', '#56B4E9'], form: 'quadrat', laden: () => import('./nback/Ansicht.svelte') },
  { id: 'einkauf', name: 'Einkaufsliste', kurz: 'Eine Liste merken und wiederfinden.', spieler: '1', kategorie: 'gedaechtnis',
    farben: ['#009E73', '#E9B23C'], form: 'balken', laden: () => import('./einkauf/Ansicht.svelte') },
  { id: 'einmaleins', name: 'Einmaleins', kurz: 'Kleines Einmaleins auf Zeit.', spieler: '1', kategorie: 'lernen',
    farben: ['#0072B2', '#E9B23C'], form: 'quadrat', laden: () => import('./rechnen/Einmaleins.svelte') },
  { id: 'kopfrechnen', name: 'Kopfrechnen', kurz: 'Gemischte Aufgaben im Kopf lösen.', spieler: '1', kategorie: 'lernen',
    farben: ['#D55E00', '#0072B2'], form: 'quadrat', laden: () => import('./rechnen/Kopfrechnen.svelte') },
  { id: 'uhr', name: 'Uhr lesen', kurz: 'Die Zeigeruhr lesen und die Zeit wählen.', spieler: '1', kategorie: 'lernen',
    farben: ['#1B1B1A', '#C2410C'], form: 'kreis', laden: () => import('./uhr/Ansicht.svelte') },
  { id: 'morse', name: 'Morsen', kurz: 'Morsezeichen sehen, hören und erkennen.', spieler: '1', kategorie: 'lernen',
    farben: ['#1B1B1A', '#E9B23C'], form: 'balken', laden: () => import('./morse/Ansicht.svelte') },
  { id: 'lichter', name: 'Lichter aus', kurz: 'Alle Lampen ausschalten – jede schaltet ihre Nachbarn mit.', spieler: '1', kategorie: 'raetsel',
    farben: ['#E9B23C', '#1B1B1A'], form: 'quadrat', laden: () => import('./lichter/Ansicht.svelte') },
  { id: 'z2048', name: '2048', kurz: 'Gleiche Zahlen zusammenschieben.', spieler: '1', kategorie: 'raetsel',
    farben: ['#E9B23C', '#C2410C'], form: 'quadrat', laden: () => import('./z2048/Ansicht.svelte') },
  { id: 'minen', name: 'Minensuche', kurz: 'Alle Felder ohne Mine aufdecken.', spieler: '1', kategorie: 'raetsel',
    farben: ['#5C5A56', '#B3261E'], form: 'quadrat', laden: () => import('./minen/Ansicht.svelte') },
  { id: 'schiebe', name: 'Schiebepuzzle', kurz: 'Zahlen 1 bis 15 der Reihe nach schieben.', spieler: '1', kategorie: 'raetsel',
    farben: ['#0072B2', '#009E73'], form: 'quadrat', laden: () => import('./schiebe/Ansicht.svelte') },
  { id: 'fluten', name: 'Farben fluten', kurz: 'Das ganze Brett mit wenigen Zügen in eine Farbe tauchen.', spieler: '1', kategorie: 'raetsel',
    farben: ['#009E73', '#CC79A7'], form: 'quadrat', laden: () => import('./fluten/Ansicht.svelte') },
  { id: 'bloecke', name: 'Farbblöcke', kurz: 'Gleichfarbige Gruppen abräumen, der Rest fällt nach.', spieler: '1', kategorie: 'raetsel',
    farben: ['#0072B2', '#E9B23C'], form: 'quadrat', laden: () => import('./bloecke/Ansicht.svelte') },
  { id: 'schlange', name: 'Schlange', kurz: 'Äpfel fressen, wachsen, nicht anstoßen.', spieler: '1', kategorie: 'raetsel',
    farben: ['#009E73', '#D55E00'], form: 'balken', laden: () => import('./schlange/Ansicht.svelte') },
  { id: 'wortraten', name: 'Wort raten', kurz: 'Buchstaben raten, bevor der Ballon leer ist.', spieler: '1–2', kategorie: 'raetsel',
    farben: ['#C2410C', '#56B4E9'], form: 'kreis', laden: () => import('./wortraten/Ansicht.svelte') },
  { id: 'atem', name: 'Atem-Kreis', kurz: 'Langsam atmen mit einem Kreis.', spieler: '1', kategorie: 'ruhe',
    farben: ['#009E73', '#56B4E9'], form: 'kreis', laden: () => import('./atem/Ansicht.svelte') },
  { id: 'vier', name: 'Vier in einer Reihe', kurz: 'Vier eigene Steine in eine Linie bringen.', spieler: '2', kategorie: 'brett',
    farben: ['#C2410C', '#1D4E89'], form: 'kreis', laden: () => import('./vier/Ansicht.svelte') },
];

export const finde = (id: string): SpielEintrag | undefined => SPIELE.find((s) => s.id === id);
