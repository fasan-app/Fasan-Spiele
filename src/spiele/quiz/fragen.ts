// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Quiz-Fragen. Regel: Jede Frage ist belegt (Quelle mit Link oder nachvollziehbare Rechnung) und hat ein Prüfdatum.
// Nur Fakten, keine Wertungen. Die Erklärung lädt zum Weiterlesen ein, ohne zu belehren. Quellen am 04.12.2026 gelesen. MPL-2.0

export type QuizKategorie = 'mythen' | 'tiere' | 'pflanzen' | 'koerper' | 'zufall' | 'geld' | 'psychologie' | 'ernaehrung' | 'politik';
export const QUIZ_KATEGORIEN: Record<QuizKategorie, string> = {
  mythen: 'Mythen', tiere: 'Tiere', pflanzen: 'Pflanzen', koerper: 'Körper', zufall: 'Wahrscheinlichkeit', geld: 'Geld', psychologie: 'Psychologie', ernaehrung: 'Ernährung', politik: 'Politik und Geld',
};
export interface Frage {
  id: string; kategorie: QuizKategorie; frage: string; antworten: string[]; richtig: number; erklaerung: string;
  quelle: { titel: string; url?: string; rechnung?: string }; geprueft: string;
  /** noch nicht im Spiel: Politik erscheint erst, wenn alle Parteien mit gleichem Maßstab vertreten sind */
  entwurf?: boolean;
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
  { id: 'huhn-logik', kategorie: 'tiere', frage: 'Welche Fähigkeit konnten Forschende bei Haushühnern nachweisen?', antworten: ['Keine, Hühner handeln nur nach Instinkt', 'Logisches Schließen, das Kinder erst mit etwa sieben Jahren meistern', 'Lesen einfacher Wörter', 'Sich im Spiegel erkennen wie Menschenaffen'], richtig: 1,
    erklaerung: 'Eine Übersichtsarbeit fasst zusammen: Hühner zählen, täuschen Artgenossen, haben eigene Persönlichkeiten und ziehen einfache logische Schlüsse. Rund 20 Milliarden leben gleichzeitig auf der Welt.', quelle: { titel: 'Marino (2017): Thinking chickens, Animal Cognition', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5306232' }, geprueft: '2026-12-04' },
  { id: 'abfall-menge', kategorie: 'ernaehrung', frage: 'Wie viele Tonnen Lebensmittel wurden 2023 in Deutschland weggeworfen?', antworten: ['Rund 1 Million', 'Rund 5 Millionen', 'Rund 11 Millionen', 'Rund 50 Millionen'], richtig: 2,
    erklaerung: '10,9 Millionen Tonnen entlang der ganzen Kette, etwa 129 kg pro Kopf und Jahr. Jedes weggeworfene Lebensmittel hat vorher Fläche, Wasser und Energie gebraucht – bei tierischen Lebensmitteln auch ein Tierleben.', quelle: { titel: 'Umweltbundesamt: Lebensmittelabfälle', url: 'https://www.umweltbundesamt.de/themen/abfall-ressourcen/abfallwirtschaft/abfallvermeidung/lebensmittelabfaelle' }, geprueft: '2026-12-04' },
  { id: 'abfall-wo', kategorie: 'ernaehrung', frage: 'Wo entsteht in Deutschland der größte Teil der Lebensmittelabfälle?', antworten: ['In der Landwirtschaft', 'Im Supermarkt', 'In Restaurants', 'In privaten Haushalten'], richtig: 3,
    erklaerung: 'Etwa 58 % fallen in Haushalten an, der Handel kommt auf rund 6 %. Der größte Hebel liegt also bei uns selbst – im Einkauf und im Kühlschrank.', quelle: { titel: 'Umweltbundesamt: Lebensmittelabfälle 2023', url: 'https://www.umweltbundesamt.de/en/node/97121' }, geprueft: '2026-12-04' },
  { id: 'fleisch-kg', kategorie: 'ernaehrung', frage: 'Wie hat sich der Fleischverzehr pro Kopf in Deutschland von 2018 bis 2023 entwickelt?', antworten: ['Gestiegen um rund 10 %', 'Gleich geblieben', 'Gesunken um rund 14 %', 'Halbiert'], richtig: 2,
    erklaerung: 'Von etwa 60 kg auf 51,6 kg pro Person und Jahr. Viele Menschen essen bewusst weniger Fleisch – eine Entwicklung, die Einzelne gemeinsam auslösen.', quelle: { titel: 'Umweltbundesamt: Marktdaten Ernährung', url: 'https://www.umweltbundesamt.de/daten/private-haushalte-konsum/konsum-produkte/gruene-produkte-marktzahlen/marktdaten-bereich-ernaehrung' }, geprueft: '2026-12-04' },
  { id: 'cumex-bgh', kategorie: 'politik', frage: 'Was entschied der Bundesgerichtshof im Juli 2021 zu Cum-Ex-Aktiengeschäften?', antworten: ['Eine legale Steuerlücke', 'Strafbare Steuerhinterziehung', 'Nur eine Ordnungswidrigkeit', 'Noch gar nichts'], richtig: 1,
    erklaerung: 'Urteil vom 28.07.2021 (1 StR 519/20). Fachleute schätzen den Schaden für den deutschen Staat auf mindestens 10 Milliarden Euro; zurückgeholt waren Jahre später rund 1,8 Milliarden.', quelle: { titel: 'Legal Tribune Online: BGH-Urteil zu Cum-Ex', url: 'https://www.lto.de/recht/kanzleien-unternehmen/k/aufarbeitung-cum-ex-skandal-nach-bgh-urteil-zivilrechtliche-regress-ansprueche-anleger-steuerhinterziehung' }, geprueft: '2026-12-04', entwurf: true },
  { id: 'maut', kategorie: 'politik', frage: 'Wie viel Schadenersatz zahlte der Bund wegen der gescheiterten Pkw-Maut an die vorgesehenen Betreiber?', antworten: ['Nichts', '24 Millionen Euro', '243 Millionen Euro', '2,4 Milliarden Euro'], richtig: 2,
    erklaerung: 'Nachdem der Europäische Gerichtshof die Maut 2019 gekippt hatte, forderten die Betreiber 560 Millionen; per Schiedsverfahren wurden es 243 Millionen Euro (2023).', quelle: { titel: 'beck-aktuell, 06.07.2023', url: 'https://www.beck-aktuell.de/heute-im-recht/rechtsgeschehen/betreiber-bund-zahlt-243-millionen-fuer-geplatzte-pkw-maut-2023-07-06' }, geprueft: '2026-12-04', entwurf: true },
  { id: 'masken', kategorie: 'politik', frage: 'Wie viele der 2020 vom Bund beschafften rund 5,7 Milliarden Schutzmasken wurden in Deutschland verteilt?', antworten: ['Fast alle', 'Etwa drei Viertel', 'Etwa die Hälfte', 'Etwa 1,7 Milliarden'], richtig: 3,
    erklaerung: 'Der Bundesrechnungshof spricht von „massiver Überbeschaffung“. Viele Masken wurden vernichtet; die Folgekosten der Verwaltung lagen bis Ende 2024 bei 517 Millionen Euro.', quelle: { titel: 'ZDFheute: Bundesrechnungshof zu den Maskenkäufen', url: 'https://www.zdfheute.de/politik/deutschland/corona-masken-bericht-bundesrechnungshof-spahn-100.html' }, geprueft: '2026-12-04', entwurf: true },
];

/** Sicherheit 50–100 %: richtig gibt mehr, je sicherer; falsch kostet mehr, je sicherer (fördert ehrliches Einschätzen). */
export function punkte(richtig: boolean, sicher: number): number {
  const s = Math.max(0.5, Math.min(1, sicher));
  return Math.round(100 * (richtig ? s : -(s - 0.5) * 2)) || 0;
}
