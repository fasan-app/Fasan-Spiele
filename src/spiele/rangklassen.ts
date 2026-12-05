// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – welche Spiele online gewertet werden und welche Klassen (Regelsätze) sie haben (A31). Neues Spiel mit Online-Wertung:
// hier eintragen (Klassen = Vorlagen aus `VARIANTEN`, sonst nur „standard“). Wird nur von der Ranglisten-Oberfläche geladen. MPL-2.0
import { VARIANTEN as DAME } from './dame/regeln';
import { KLASSE_STANDARD } from '../kern/rangliste/zeugnis';

export interface RangSpiel { id: string; klassen: string[]; /** Vorsatz der Regeltexte, leer = keine */ vors: string }
export const RANG_SPIELE: RangSpiel[] = [
  { id: 'muehle', klassen: [KLASSE_STANDARD], vors: '' },
  { id: 'dame', klassen: Object.keys(DAME.vorlagen), vors: 'dame.regel' },
];
