// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Glücksrad: Rätsel. Nur Gemeingut: Sprichwörter, Redewendungen, Orte, Alltagsdinge, Essen, Natur, Berufe und
// Personen der Geschichte. Keine Marken, keine Titel geschützter Werke. ß erscheint wie in Großschrift üblich als SS. Wörter höchstens 14 Zeichen
// lang, damit jede Zeile der Tafel passt (Test prüft das). MPL-2.0

export interface Raetsel { kategorie: string; text: string }

const K = (kategorie: string, ...texte: string[]): Raetsel[] => texte.map((text) => ({ kategorie, text }));

export const RAETSEL: Raetsel[] = [
  ...K('Sprichwort',
    'Übung macht den Meister', 'Wer rastet, der rostet', 'Aller Anfang ist schwer', 'Eile mit Weile', 'Ohne Fleiß kein Preis',
    'Der Apfel fällt nicht weit vom Stamm', 'Lügen haben kurze Beine', 'Not macht erfinderisch', 'Einmal ist keinmal',
    'Gut Ding will Weile haben', 'Ende gut, alles gut', 'Probieren geht über Studieren', 'Viele Köche verderben den Brei',
    'Jeder ist seines Glückes Schmied', 'Reden ist Silber, Schweigen ist Gold', 'Aus den Augen, aus dem Sinn', 'Kleinvieh macht auch Mist',
    'Die Ausnahme bestätigt die Regel', 'Frisch gewagt ist halb gewonnen', 'Der Klügere gibt nach', 'Besser spät als nie',
    'Gelegenheit macht Diebe', 'Keine Rose ohne Dornen', 'Neue Besen kehren gut', 'Wo gehobelt wird, fallen Späne',
    'Auf Regen folgt Sonnenschein', 'Ein Unglück kommt selten allein', 'Gleich und Gleich gesellt sich gern',
    'Der frühe Vogel fängt den Wurm', 'Wer A sagt, muss auch B sagen', 'Steter Tropfen höhlt den Stein', 'Morgenstund hat Gold im Mund',
    'Hunde, die bellen, beißen nicht', 'Wer zuletzt lacht, lacht am besten', 'Man lernt nie aus', 'In der Kürze liegt die Würze',
    'Rom wurde nicht an einem Tag erbaut', 'Wer nicht wagt, der nicht gewinnt', 'Doppelt hält besser', 'Viel Lärm um nichts'),
  ...K('Redewendung',
    'Das ist nicht mein Bier', 'Auf dem Holzweg sein', 'Den Nagel auf den Kopf treffen', 'Tomaten auf den Augen haben',
    'Jemandem die Daumen drücken', 'Die Katze aus dem Sack lassen', 'Das Eis brechen', 'Hals über Kopf', 'Nur Bahnhof verstehen',
    'Schwein gehabt', 'Unter vier Augen', 'Alles in Butter', 'Die Nase voll haben', 'Wie die Faust aufs Auge', 'Auf großem Fuß leben',
    'Jemandem einen Bären aufbinden', 'Das fünfte Rad am Wagen', 'Ein Auge zudrücken', 'Mit der Tür ins Haus fallen',
    'Etwas auf die lange Bank schieben', 'Den Faden verlieren', 'Um den heißen Brei reden', 'Dicke Luft', 'Ins Fettnäpfchen treten',
    'Zwei Fliegen mit einer Klappe', 'Den Wald vor lauter Bäumen nicht sehen', 'Auf Wolke sieben schweben', 'Kopf und Kragen riskieren',
    'Aus der Haut fahren', 'Den Teufel an die Wand malen', 'Eine Extrawurst bekommen', 'Ins Blaue fahren', 'Tacheles reden',
    'Etwas aus dem Ärmel schütteln', 'Den Ball flach halten'),
  ...K('Ort',
    'Brandenburger Tor', 'Bodensee', 'Schwarzwald', 'Zugspitze', 'Rheinfall bei Schaffhausen', 'Nordsee und Ostsee', 'Kölner Dom',
    'Schloss Neuschwanstein', 'Großglockner', 'Wattenmeer', 'Lüneburger Heide', 'Sächsische Schweiz', 'Insel Rügen', 'Berliner Fernsehturm',
    'Hamburger Hafen', 'Münchner Marienplatz', 'Loreley am Rhein', 'Spreewald', 'Harz und Brocken', 'Dresdner Frauenkirche',
    'Kreidefelsen auf Rügen', 'Wiener Prater', 'Matterhorn', 'Akropolis in Athen', 'Eiffelturm in Paris'),
  ...K('Sache',
    'Kaffeemaschine', 'Regenschirm', 'Taschenlampe', 'Gummistiefel', 'Fahrradklingel', 'Elektrische Zahnbürste', 'Staubsauger',
    'Wasserkocher', 'Schneebesen', 'Nähmaschine', 'Lesebrille', 'Blumenvase', 'Kühlschrank', 'Wecker mit Schlummertaste', 'Bürostuhl',
    'Wäscheklammer', 'Sparschäler', 'Schaukelstuhl', 'Papierflieger', 'Gartenschlauch', 'Leuchtturm', 'Briefmarke', 'Sanduhr',
    'Kompass und Landkarte'),
  ...K('Essen und Trinken',
    'Kartoffelsalat mit Würstchen', 'Apfelstrudel', 'Bratkartoffeln', 'Schwarzwälder Kirschtorte', 'Spaghetti mit Tomatensoße',
    'Linsensuppe', 'Käsespätzle', 'Rote Grütze', 'Pfannkuchen mit Apfelmus', 'Zwiebelkuchen', 'Frische Brötchen', 'Heiße Schokolade',
    'Kräutertee', 'Erdbeeren mit Sahne', 'Pflaumenkuchen', 'Gemüseeintopf', 'Grüne Soße', 'Brezel mit Butter', 'Milchreis mit Zimt'),
  ...K('Tier und Natur',
    'Roter Fuchs', 'Weißstorch', 'Blauwal', 'Eichhörnchen', 'Seepferdchen', 'Gänseblümchen', 'Sonnenblume', 'Vierblättriges Kleeblatt',
    'Rotkehlchen', 'Honigbiene', 'Polarlicht', 'Regenbogen', 'Vollmond', 'Igel im Laub', 'Sternschnuppe', 'Löwenzahn', 'Buntspecht',
    'Laubfrosch', 'Siebenschläfer', 'Wanderfalke'),
  ...K('Beruf',
    'Bäckerin', 'Tierarzt', 'Lokführerin', 'Feuerwehrmann', 'Dachdecker', 'Kinderärztin', 'Briefträger', 'Elektrikerin', 'Gärtner',
    'Busfahrerin', 'Hebamme', 'Glasbläserin', 'Bibliothekarin', 'Tischler'),
  ...K('Person',
    'Albert Einstein', 'Marie Curie', 'Johann Sebastian Bach', 'Ludwig van Beethoven', 'Johann Wolfgang von Goethe', 'Clara Schumann',
    'Leonardo da Vinci', 'Alexander von Humboldt', 'Hildegard von Bingen', 'Nikolaus Kopernikus', 'Johannes Gutenberg',
    'Friedrich Schiller', 'Käthe Kollwitz', 'Bertha Benz', 'Ada Lovelace', 'Wolfgang Amadeus Mozart', 'Galileo Galilei', 'Charles Darwin'),
];
