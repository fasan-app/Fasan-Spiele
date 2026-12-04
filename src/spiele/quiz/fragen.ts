// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Quiz-Fragen. Regel: Jede Frage ist belegt (Quelle mit Link oder nachvollziehbare Rechnung) und hat ein Prüfdatum.
// Nur Fakten, keine Wertungen. Die Erklärung lädt zum Weiterlesen ein, ohne zu belehren. Quellen am 04.12.2026 gelesen. MPL-2.0

export type QuizKategorie = 'mythen' | 'tiere' | 'pflanzen' | 'koerper' | 'zufall' | 'geld' | 'psychologie';
export const QUIZ_KATEGORIEN: Record<QuizKategorie, string> = {
  mythen: 'Mythen', tiere: 'Tiere', pflanzen: 'Pflanzen', koerper: 'Körper', zufall: 'Wahrscheinlichkeit', geld: 'Geld', psychologie: 'Psychologie',
};
export interface Frage {
  id: string; kategorie: QuizKategorie; frage: string; antworten: string[]; richtig: number; erklaerung: string;
  quelle: { titel: string; url?: string; rechnung?: string }; geprueft: string;
}
const WP = (t: string) => ({ titel: `Wikipedia: ${t.replace(/_/g, ' ')}`, url: `https://de.wikipedia.org/wiki/${t}` });

export const FRAGEN: Frage[] = [
  { id: 'gehirn10', kategorie: 'mythen', frage: 'Wie viel seines Gehirns nutzt ein gesunder Mensch im Lauf eines Tages?', antworten: ['Etwa 10 %', 'Etwa 30 %', 'Praktisch alles', 'Etwa die Hälfte'], richtig: 2,
    erklaerung: 'Die „10 %“ sind ein hartnäckiger Mythos. Bildgebung zeigt: Über den Tag sind praktisch alle Bereiche aktiv, nur nicht alle gleichzeitig.', quelle: WP('Zehn-Prozent-Mythos'), geprueft: '2026-12-04' },
  { id: 'krake-herzen', kategorie: 'tiere', frage: 'Wie viele Herzen hat ein Krake?', antworten: ['Eins', 'Zwei', 'Drei', 'Acht'], richtig: 2,
    erklaerung: 'Ein Hauptherz versorgt den Körper, zwei Kiemenherzen pumpen das Blut durch die Kiemen.', quelle: WP('Kraken'), geprueft: '2026-12-04' },
  { id: 'kolibri', kategorie: 'tiere', frage: 'Was können Kolibris als einzige Vögel richtig gut?', antworten: ['Rückwärts fliegen', 'Unter Wasser jagen', 'Im Flug schlafen', 'Ultraschall hören'], richtig: 0,
    erklaerung: 'Kolibris stehen in der Luft und fliegen auch seitwärts und rückwärts – dank sehr beweglicher Schultergelenke.', quelle: WP('Kolibris'), geprueft: '2026-12-04' },
  { id: 'banane', kategorie: 'pflanzen', frage: 'Was ist eine Banane botanisch?', antworten: ['Eine Beere', 'Eine Nuss', 'Ein Kürbis', 'Eine Steinfrucht'], richtig: 0,
    erklaerung: 'Botanisch zählen die einzelnen Bananenfrüchte zu den Beeren. Im Alltag nennen wir ganz andere Früchte „Beeren“.', quelle: WP('Bananen'), geprueft: '2026-12-04' },
  { id: 'erdbeere', kategorie: 'pflanzen', frage: 'Und die Erdbeere – welche ist richtig?', antworten: ['Eine echte Beere', 'Eine Sammelfrucht; die Früchte sind die kleinen Nüsschen außen', 'Eine Steinfrucht', 'Eine Kapsel'], richtig: 1,
    erklaerung: 'Das rote Fruchtfleisch ist eine Scheinfrucht. Die eigentlichen Früchte sind die kleinen Nüsschen auf der Oberfläche.', quelle: WP('Erdbeeren'), geprueft: '2026-12-04' },
  { id: 'knochen', kategorie: 'koerper', frage: 'Wie viele Knochen hat ein erwachsener Mensch ungefähr?', antworten: ['Rund 100', 'Rund 200', 'Rund 300', 'Rund 400'], richtig: 1,
    erklaerung: 'Je nach Zählweise 206 bis 212. Babys haben mehr Knochenteile; viele wachsen später zusammen.', quelle: WP('Skelett_des_Menschen'), geprueft: '2026-12-04' },
  { id: 'geburtstag', kategorie: 'zufall', frage: 'Ab wie vielen Menschen in einem Raum teilen sich wahrscheinlich (über 50 %) zwei denselben Geburtstag?', antworten: ['23', '57', '183', '366'], richtig: 0,
    erklaerung: 'Schon 23 reichen. Es zählt jedes Paar – und bei 23 Menschen gibt es 253 Paare.', quelle: WP('Geburtstagsparadoxon'), geprueft: '2026-12-04' },
  { id: 'ziegen', kategorie: 'zufall', frage: 'Drei Türen, hinter einer ein Auto. Du wählst eine, der Moderator öffnet eine andere mit einer Ziege. Was ist klug?', antworten: ['Bleiben', 'Wechseln', 'Egal, beides 50 %'], richtig: 1,
    erklaerung: 'Wechseln gewinnt in 2 von 3 Fällen. Die erste Wahl war nur zu 1/3 richtig – daran ändert das Öffnen nichts.', quelle: WP('Ziegenproblem'), geprueft: '2026-12-04' },
  { id: 'muenze', kategorie: 'zufall', frage: 'Eine faire Münze zeigt fünfmal hintereinander Kopf. Wie wahrscheinlich ist beim sechsten Wurf Zahl?', antworten: ['Über 50 %', 'Genau 50 %', 'Unter 50 %'], richtig: 1,
    erklaerung: 'Der Zufall hat kein Gedächtnis. Das Gefühl, jetzt „müsse“ Zahl kommen, heißt Spielerfehlschluss.', quelle: WP('Spielerfehlschluss'), geprueft: '2026-12-04' },
  { id: 'lotto', kategorie: 'zufall', frage: 'Wie groß ist die Chance auf 6 Richtige mit Superzahl im Lotto 6 aus 49?', antworten: ['1 zu 14 Tausend', '1 zu 1,4 Millionen', '1 zu 14 Millionen', '1 zu 140 Millionen'], richtig: 3,
    erklaerung: 'Genau 1 zu 139.838.160. Würdest du jede Woche spielen, bräuchtest du im Schnitt rund 2,7 Millionen Jahre.', quelle: WP('Lotto_6_aus_49'), geprueft: '2026-12-04' },
  { id: 'inflation2', kategorie: 'geld', frage: 'Die Preise steigen jedes Jahr um 2 %. Nach wie vielen Jahren kostet alles etwa doppelt so viel?', antworten: ['Nach 10 Jahren', 'Nach rund 35 Jahren', 'Nach 50 Jahren', 'Nach 100 Jahren'], richtig: 1,
    erklaerung: 'Der Zinseszins wirkt auch bei Preisen: 1,02 hoch 35 ist etwa 2. Geld, das nur liegt, kann dann noch halb so viel kaufen.', quelle: { titel: 'Eigene Rechnung', rechnung: '1,02^35 ≈ 2,000 (Faustregel: 70 ÷ 2 = 35 Jahre)' }, geprueft: '2026-12-04' },
  { id: 'dunning', kategorie: 'psychologie', frage: 'Wer überschätzt laut der bekannten Studie von Dunning und Kruger das eigene Können am stärksten?', antworten: ['Die Besten', 'Die Schwächsten', 'Die Mittleren', 'Alle gleich'], richtig: 1,
    erklaerung: 'Wem Wissen fehlt, dem fehlt oft auch das Werkzeug, die Lücke zu erkennen. Darum fragt dieses Quiz bei jeder Antwort, wie sicher du bist.', quelle: WP('Dunning-Kruger-Effekt'), geprueft: '2026-12-04' },
];

/** Sicherheit 50–100 %: richtig gibt mehr, je sicherer; falsch kostet mehr, je sicherer (fördert ehrliches Einschätzen). */
export function punkte(richtig: boolean, sicher: number): number {
  const s = Math.max(0.5, Math.min(1, sicher));
  return Math.round(100 * (richtig ? s : -(s - 0.5) * 2)) || 0;
}
