// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Quiz: Typen und Bauhilfen für die Fragen (eigene Datei, damit daten/ und fragen.ts sich nicht gegenseitig laden).
// Regeln für jede Frage:
//  1. Belegt: Quelle mit Link oder nachvollziehbare Rechnung, dazu ein Prüfdatum. Nur Fakten, keine Wertungen.
//  2. Allein verständlich: Die Fragen werden gemischt, darum nie „Und …?“, „Die nächste Frage“ oder Bezug auf andere Fragen.
//  3. Genau vier Antworten, alle glaubwürdig und ähnlich lang. Wer nichts weiß, soll nicht ausschließen können.
//  4. Politik: gleicher Maßstab für alle Parteien (Gericht, Rechnungshof, Bundestag, belegte Presse), nicht gleiche Anzahl.
//     Die Gegenposition steht immer dabei. Die Erklärung lädt zum Weiterlesen ein, ohne zu belehren. MPL-2.0
import { t, type Schluessel } from '../../texte';

export type QuizKategorie = 'mythen' | 'tiere' | 'pflanzen' | 'koerper' | 'zufall' | 'geld' | 'psychologie' | 'ernaehrung' | 'politik' | 'medien' | 'gesundheit' | 'gesellschaft' | 'umwelt';
const KAT_LISTE: QuizKategorie[] = ['mythen', 'tiere', 'pflanzen', 'koerper', 'zufall', 'geld', 'psychologie', 'ernaehrung', 'politik', 'medien', 'gesundheit', 'gesellschaft', 'umwelt'];
/** Namen der Themen aus den Sprachdateien (quiz.kat.<thema>) */
export const QUIZ_KATEGORIEN = {} as Record<QuizKategorie, string>;
for (const k of KAT_LISTE) Object.defineProperty(QUIZ_KATEGORIEN, k, { get: () => t(`quiz.kat.${k}` as Schluessel), enumerable: true });
/** Farbton je Thema (Kopf der Frage, Themenwahl). Nur zur Orientierung, nie als einziges Merkmal. */
export const QUIZ_FARBEN: Record<QuizKategorie, string> = {
  mythen: '#8E44AD', tiere: '#D97706', pflanzen: '#16A34A', koerper: '#DC2626', zufall: '#0EA5E9', geld: '#CA8A04', psychologie: '#DB2777', ernaehrung: '#EA580C', politik: '#1D4ED8', medien: '#0F766E', gesundheit: '#E11D48', gesellschaft: '#7C3AED', umwelt: '#15803D',
};
/** Art der Quelle, von stark nach schwach. Ziel: Studie (begutachtet), Gericht oder Amt. „lexikon“ wird nach und nach ersetzt. */
export type QuellenArt = 'studie' | 'forschung' | 'transparenz' | 'gericht' | 'amtlich' | 'faktencheck' | 'presse' | 'lexikon' | 'rechnung';
export const QUELLEN_ART = {} as Record<QuellenArt, string>;
for (const k of ['studie', 'forschung', 'transparenz', 'gericht', 'amtlich', 'faktencheck', 'presse', 'lexikon', 'rechnung'] as QuellenArt[]) Object.defineProperty(QUELLEN_ART, k, { get: () => t(`quiz.quelle.${k}` as Schluessel), enumerable: true });
export interface Frage {
  id: string; kategorie: QuizKategorie; frage: string; antworten: string[]; richtig: number; erklaerung: string;
  quelle: { titel: string; url?: string; rechnung?: string; art?: QuellenArt }; geprueft: string;
  /** Antworten behalten ihre Reihenfolge (Zahlen aufsteigend, Stufen von klein nach groß). Sonst werden sie je Runde gemischt. */
  fest?: boolean;
  /** noch nicht im Spiel (z. B. Quelle noch nicht vollständig geprüft) */
  entwurf?: boolean;
}

// Kurzschreibweisen für die Datendateien
export const GEPRUEFT = '2026-12-04';
export const S = (titel: string, art: QuellenArt, url?: string) => ({ titel, art, url });
export const R = (rechnung: string, titel = 'Eigene Rechnung') => ({ titel, art: 'rechnung' as const, rechnung });
export const WP = (t: string) => ({ titel: `Wikipedia: ${t.replace(/_/g, ' ')}`, url: `https://de.wikipedia.org/wiki/${t}`, art: 'lexikon' as const });
/** Frage bauen. „fest“: Antworten in der angegebenen Reihenfolge lassen. */
export function Q(id: string, kategorie: QuizKategorie, frage: string, antworten: [string, string, string, string], richtig: 0 | 1 | 2 | 3, erklaerung: string, quelle: Frage['quelle'], fest = false, geprueft = GEPRUEFT): Frage {
  return { id, kategorie, frage, antworten, richtig, erklaerung, quelle, geprueft, ...(fest ? { fest: true } : {}) };
}

