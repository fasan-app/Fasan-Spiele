// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Katalog: jedes Spiel meldet sich hier mit seinen Angaben an. Die Ansicht wird erst beim Öffnen geladen, damit
// der erste Start nicht alle Spiele mitschleppt. Neues Spiel = Ordner unter src/spiele/ plus ein Eintrag hier. MPL-2.0
import type { Component } from 'svelte';

export type Kategorie = 'reaktion' | 'gedaechtnis' | 'lernen' | 'ruhe' | 'raetsel' | 'arcade' | 'musik' | 'brett';
export interface SpielEintrag {
  id: string;
  name: string;
  kurz: string; // ein Satz, was man tut
  anleitung: string[]; // Bedienungsanleitung, Schritt für Schritt
  spieler: string; // Anzeige, z. B. „1“ oder „2“
  kategorie: Kategorie;
  farben: [string, string];
  form: 'kreis' | 'quadrat' | 'raute' | 'balken';
  laden: () => Promise<{ default: Component }>;
}

export const KATEGORIEN: Record<Kategorie, string> = {
  reaktion: 'Reaktion', gedaechtnis: 'Gedächtnis', lernen: 'Lernen', raetsel: 'Rätsel', arcade: 'Arcade', musik: 'Musik', brett: 'Brettspiele', ruhe: 'Durchatmen',
};

export const SPIELE: SpielEintrag[] = [
  { id: 'reaktion', name: 'Reaktionszeit', kurz: 'Tippen, sobald die Fläche umschlägt.', anleitung: ['Tippe auf „Vortest starten“.', 'Die Fläche ist grau. Warte, bis sie die Farbe wechselt.', 'Tippe dann so schnell du kannst. Tippst du vorher, zählt der Versuch als daneben.', 'Fünf Versuche ergeben einen Wert (der mittlere, damit ein Ausrutscher nicht zählt).', 'Danach trainieren und mit dem Nachtest vergleichen. Taste: Leertaste.'],
    spieler: '1', kategorie: 'reaktion',
    farben: ['#C2410C', '#E9B23C'], form: 'kreis', laden: () => import('./reaktion/Ansicht.svelte') },
  { id: 'gruen', name: 'Nur bei Grün', kurz: 'Bei Grün tippen, bei Rot nicht.', anleitung: ['Nach kurzer Wartezeit erscheint ein Zeichen.', 'Grüner Kreis: so schnell wie möglich tippen.', 'Rotes Quadrat: nicht tippen, eine Sekunde abwarten.', 'Gemessen wird die Zeit bei Grün; Tippen bei Rot zählt als daneben.'],
    spieler: '1', kategorie: 'reaktion',
    farben: ['#009E73', '#D55E00'], form: 'kreis', laden: () => import('./gruen/Ansicht.svelte') },
  { id: 'wahl', name: 'Wahlreaktion', kurz: 'Links oder rechts – so schnell wie möglich.', anleitung: ['Ein Pfeil zeigt nach links oder rechts.', 'Tippe so schnell wie möglich auf die Hälfte des Bildschirms, in die er zeigt.', 'Am PC gehen auch die Pfeiltasten.', 'Falsche Seite oder zu früh zählt als daneben.'],
    spieler: '1', kategorie: 'reaktion',
    farben: ['#0072B2', '#E9B23C'], form: 'balken', laden: () => import('./wahl/Ansicht.svelte') },
  { id: 'farbwort', name: 'Farbwort-Test', kurz: 'Die Schriftfarbe tippen, nicht das Wort.', anleitung: ['Ein Farbwort steht in einer anderen Farbe da, zum Beispiel „ROT“ in Blau.', 'Tippe die Farbe der Schrift, nicht das Wort.', 'Tasten 1–4 gehen auch.', 'Das Spiel braucht Farbsehen.'],
    spieler: '1', kategorie: 'reaktion',
    farben: ['#D55E00', '#0072B2'], form: 'quadrat', laden: () => import('./farbwort/Ansicht.svelte') },
  { id: 'timing', name: 'Timing', kurz: 'Eine Zeit genau abpassen, ohne Uhr.', anleitung: ['Wähle oben die Zielzeit: 0,5 bis 10 Sekunden.', 'Tippe einmal: eine unsichtbare Uhr läuft.', 'Zähle innerlich und tippe wieder, wenn die Zeit um ist.', 'Gemessen wird, wie weit du daneben liegst. Jede Zielzeit hat ihre eigene Bilanz.'],
    spieler: '1', kategorie: 'reaktion',
    farben: ['#56B4E9', '#C2410C'], form: 'balken', laden: () => import('./timing/Ansicht.svelte') },
  { id: 'ziele', name: 'Ziele antippen', kurz: 'Kreise so schnell wie möglich treffen.', anleitung: ['Kreise erscheinen nacheinander an wechselnden Stellen.', 'Tippe jeden so schnell wie möglich an.', 'Gemessen wird die mittlere Zeit je Treffer.'],
    spieler: '1', kategorie: 'reaktion',
    farben: ['#C2410C', '#56B4E9'], form: 'kreis', laden: () => import('./ziele/Ansicht.svelte') },
  { id: 'zahlentafel', name: 'Zahlentafel', kurz: 'Zahlen 1 bis 25 der Reihe nach finden.', anleitung: ['Die Zahlen 1 bis 25 liegen gemischt auf der Tafel.', 'Tippe sie so schnell wie möglich der Reihe nach an.', 'Die Uhr startet mit der 1, falsche Tipps kosten nur Zeit.'],
    spieler: '1', kategorie: 'reaktion',
    farben: ['#1D4E89', '#E9B23C'], form: 'quadrat', laden: () => import('./zahlentafel/Ansicht.svelte') },
  { id: 'zahlen', name: 'Zahlen merken', kurz: 'Ziffernfolgen behalten, die immer länger werden.', anleitung: ['Ziffern erscheinen nacheinander, eine pro Sekunde.', 'Gib sie danach in derselben Reihenfolge ein.', 'Jede richtige Runde wird um eine Ziffer länger. Zweimal falsch bei gleicher Länge beendet die Messung.'],
    spieler: '1', kategorie: 'gedaechtnis',
    farben: ['#8E44AD', '#E9B23C'], form: 'quadrat', laden: () => import('./zahlen/Ansicht.svelte') },
  { id: 'leuchtfelder', name: 'Leuchtfelder', kurz: 'Aufleuchtende Felder in der richtigen Reihenfolge antippen.', anleitung: ['Felder leuchten nacheinander auf.', 'Tippe sie danach in derselben Reihenfolge an.', 'Jede richtige Runde wird um ein Feld länger.'],
    spieler: '1', kategorie: 'gedaechtnis',
    farben: ['#E9B23C', '#0072B2'], form: 'quadrat', laden: () => import('./leuchtfelder/Ansicht.svelte') },
  { id: 'tonfolge', name: 'Ton-Folge', kurz: 'Eine wachsende Folge aus Licht und Ton nachspielen.', anleitung: ['Vier Felder spielen eine Folge aus Licht und Ton vor.', 'Spiel sie in derselben Reihenfolge nach.', 'Jede Runde kommt ein Ton dazu. Ein Fehler beendet die Messung.', 'Geht auch ohne Ton: Lage und Licht reichen.'],
    spieler: '1', kategorie: 'gedaechtnis',
    farben: ['#009E73', '#D55E00'], form: 'kreis', laden: () => import('./tonfolge/Ansicht.svelte') },
  { id: 'nback', name: 'Zwei zurück', kurz: 'Erkennen, ob ein Buchstabe wie zwei davor ist.', anleitung: ['Buchstaben erscheinen nacheinander.', 'Tippe „Gleich wie vor 2“, wenn der Buchstabe derselbe ist wie zwei Buchstaben vorher.', 'Sonst nichts tun. Gemessen wird der Anteil richtiger Entscheidungen.'],
    spieler: '1', kategorie: 'gedaechtnis',
    farben: ['#8E44AD', '#56B4E9'], form: 'quadrat', laden: () => import('./nback/Ansicht.svelte') },
  { id: 'einkauf', name: 'Einkaufsliste', kurz: 'Eine Liste merken und wiederfinden.', anleitung: ['Du siehst 20 Sekunden lang eine Einkaufsliste mit 8 Dingen.', 'Danach wählst du sie aus 16 Dingen heraus.', 'Jeder Treffer zählt einen Punkt, jede falsche Wahl zieht einen ab.'],
    spieler: '1', kategorie: 'gedaechtnis',
    farben: ['#009E73', '#E9B23C'], form: 'balken', laden: () => import('./einkauf/Ansicht.svelte') },
  { id: 'einmaleins', name: 'Einmaleins', kurz: 'Kleines Einmaleins auf Zeit.', anleitung: ['Zehn Aufgaben aus dem kleinen Einmaleins.', 'Antwort mit dem Ziffernblock oder der Tastatur eingeben, dann OK.', 'Gemessen wird die Zeit bis zur richtigen Antwort. Falsch zeigt die Lösung.'],
    spieler: '1', kategorie: 'lernen',
    farben: ['#0072B2', '#E9B23C'], form: 'quadrat', laden: () => import('./rechnen/Einmaleins.svelte') },
  { id: 'kopfrechnen', name: 'Kopfrechnen', kurz: 'Gemischte Aufgaben im Kopf lösen.', anleitung: ['Zehn gemischte Aufgaben: Plus, Minus, Mal, Geteilt.', 'Ergebnisse sind immer ganze Zahlen ab 0.', 'Antwort eingeben, OK. Gemessen wird die Zeit.'],
    spieler: '1', kategorie: 'lernen',
    farben: ['#D55E00', '#0072B2'], form: 'quadrat', laden: () => import('./rechnen/Kopfrechnen.svelte') },
  { id: 'uhr', name: 'Uhr lesen', kurz: 'Die Zeigeruhr lesen und die Zeit wählen.', anleitung: ['Lies die Zeigeruhr: kurzer Zeiger Stunden, langer farbiger Zeiger Minuten.', 'Tippe die passende Uhrzeit unter vier Antworten.'],
    spieler: '1', kategorie: 'lernen',
    farben: ['#1B1B1A', '#C2410C'], form: 'kreis', laden: () => import('./uhr/Ansicht.svelte') },
  { id: 'morse', name: 'Morsen', kurz: 'Morsezeichen sehen, hören und erkennen.', anleitung: ['Ein Morsezeichen erscheint als Punkte und Striche und klingt als Ton.', 'Tippe den passenden Buchstaben.', 'Wähle oben, wie viele Buchstaben vorkommen.'],
    spieler: '1', kategorie: 'lernen',
    farben: ['#1B1B1A', '#E9B23C'], form: 'balken', laden: () => import('./morse/Ansicht.svelte') },
  { id: 'quiz', name: 'Wissensquiz', kurz: 'Belegte Fakten raten – und lernen, wie sicher man wirklich ist.', anleitung: ['Wähle Themen und starte eine Runde mit bis zu zehn Fragen.', 'Sag vor der Antwort, wie sicher du bist: Geraten, Eher sicher, Sicher oder Absolut.', 'Richtig und sicher bringt viel. Falsch und sicher kostet Punkte. Geraten kostet nie.', 'Nach jeder Antwort gibt es eine kurze Erklärung mit Quelle.', 'Am Ende siehst du, ob deine Sicherheit zu deiner Trefferquote passte.'],
    spieler: '1', kategorie: 'lernen', farben: ['#6366F1', '#E9B23C'], form: 'quadrat', laden: () => import('./quiz/Ansicht.svelte') },
  { id: 'raumblick', name: 'Raumblick', kurz: 'Würfelfiguren im Kopf drehen und von allen Seiten sehen.', anleitung: ['Wähle die Art: „Figuren drehen“ oder „Ansichten erkennen“, dazu Leicht oder Schwer.', 'Drehen: Tippe die Figur, die dieselbe ist wie oben, nur anders gedreht. Spiegelbilder zählen als falsch.', 'Ansichten: Tippe den Umriss, den man von der genannten Seite sieht. „Vorn“ ist die Seite links unten, „rechts“ die rechts unten.', 'Gemessen wird die Zeit je richtiger Aufgabe; falsche Antworten zählen als daneben.', 'Angelehnt an Aufgaben aus Tests für räumliches Vorstellen, etwa im Eignungstest fürs Medizinstudium.'],
    spieler: '1', kategorie: 'lernen', farben: ['#E9B23C', '#3B82F6'], form: 'quadrat', laden: () => import('./raumblick/Ansicht.svelte') },
  { id: 'lichter', name: 'Lichter aus', kurz: 'Alle Lampen ausschalten – jede schaltet ihre Nachbarn mit.', anleitung: ['Tippe eine Lampe: Sie und ihre vier Nachbarn schalten um.', 'Ziel: alle Lampen aus.', 'Jedes Rätsel ist lösbar. Weniger Züge sind besser.'],
    spieler: '1', kategorie: 'raetsel',
    farben: ['#E9B23C', '#1B1B1A'], form: 'quadrat', laden: () => import('./lichter/Ansicht.svelte') },
  { id: 'z2048', name: '2048', kurz: 'Gleiche Zahlen zusammenschieben.', anleitung: ['Wische oder nutze die Pfeiltasten: alle Steine rutschen in diese Richtung.', 'Zwei gleiche Zahlen verschmelzen zu ihrer Summe.', 'Nach jedem Zug erscheint ein neuer Stein. Ziel: 2048. Das Spiel endet, wenn nichts mehr geht.'],
    spieler: '1', kategorie: 'raetsel',
    farben: ['#E9B23C', '#C2410C'], form: 'quadrat', laden: () => import('./z2048/Ansicht.svelte') },
  { id: 'minen', name: 'Minensuche', kurz: 'Alle Felder ohne Mine aufdecken.', anleitung: ['Tippe ein Feld, um es aufzudecken. Der erste Tipp ist immer sicher.', 'Eine Zahl sagt, wie viele Minen in den acht Nachbarfeldern liegen.', 'Fahne setzen: lange drücken, Rechtsklick oder den Schalter „Markieren“.', 'Tippe auf eine Zahl mit passenden Fahnen: die übrigen Nachbarn öffnen sich.', 'Ziel: alle Felder ohne Mine aufdecken.'],
    spieler: '1', kategorie: 'raetsel',
    farben: ['#5C5A56', '#B3261E'], form: 'quadrat', laden: () => import('./minen/Ansicht.svelte') },
  { id: 'schiebe', name: 'Schiebepuzzle', kurz: 'Zahlen 1 bis 15 der Reihe nach schieben.', anleitung: ['Tippe einen Stein in Reihe oder Spalte der Lücke: er rutscht hinein (auch mehrere auf einmal).', 'Ziel: 1 bis 15 der Reihe nach, Lücke unten rechts.', 'Pfeiltasten schieben einen Stein in die Lücke.'],
    spieler: '1', kategorie: 'raetsel',
    farben: ['#0072B2', '#009E73'], form: 'quadrat', laden: () => import('./schiebe/Ansicht.svelte') },
  { id: 'fluten', name: 'Farben fluten', kurz: 'Das ganze Brett mit wenigen Zügen in eine Farbe tauchen.', anleitung: ['Wähle unten eine Farbe: Die Fläche oben links nimmt sie an und schluckt angrenzende Felder dieser Farbe.', 'Ziel: das ganze Brett in einer Farbe, bevor die Züge ausgehen.', 'Du kannst auch direkt ein Feld der gewünschten Farbe antippen. Tasten 1–6.'],
    spieler: '1', kategorie: 'raetsel',
    farben: ['#009E73', '#CC79A7'], form: 'quadrat', laden: () => import('./fluten/Ansicht.svelte') },
  { id: 'bloecke', name: 'Farbblöcke', kurz: 'Gleichfarbige Gruppen abräumen, der Rest fällt nach.', anleitung: ['Tippe eine Gruppe aus mindestens zwei gleichen, zusammenhängenden Blöcken: sie verschwindet.', 'Darüber liegende Blöcke fallen nach, leere Spalten rücken nach links.', 'Große Gruppen bringen viel mehr Punkte: (Anzahl − 2)². Ein leeres Brett gibt 1000 Punkte extra.'],
    spieler: '1', kategorie: 'raetsel',
    farben: ['#0072B2', '#E9B23C'], form: 'quadrat', laden: () => import('./bloecke/Ansicht.svelte') },
  { id: 'schlange', name: 'Schlange', kurz: 'Äpfel fressen, wachsen, nicht anstoßen.', anleitung: ['Steuere die Schlange mit Wischen, Pfeiltasten oder dem Steuerkreuz.', 'Jeder Apfel macht sie länger und etwas schneller.', 'Wand oder eigener Körper beendet das Spiel (bei „Offener Rand“ geht es am Rand weiter).', 'Leertaste pausiert.'],
    spieler: '1', kategorie: 'raetsel',
    farben: ['#009E73', '#D55E00'], form: 'balken', laden: () => import('./schlange/Ansicht.svelte') },
  { id: 'wortraten', name: 'Wort raten', kurz: 'Buchstaben raten, bevor der Ballon leer ist.', anleitung: ['Rate das Wort Buchstabe für Buchstabe.', 'Jeder falsche Buchstabe lässt Luft aus dem Ballon. Acht Fehlversuche sind frei.', 'Mit „Wort für andere“ denkt sich jemand ein Wort aus, die anderen raten.'],
    spieler: '1–2', kategorie: 'raetsel',
    farben: ['#C2410C', '#56B4E9'], form: 'kreis', laden: () => import('./wortraten/Ansicht.svelte') },
  { id: 'atem', name: 'Atem-Kreis', kurz: 'Langsam atmen mit einem Kreis.', anleitung: ['Wähle Takt und Dauer.', 'Atme ein, während der Kreis wächst, und aus, während er kleiner wird.', 'Es gibt keine Wertung. Gezählt werden nur deine Minuten.'],
    spieler: '1', kategorie: 'ruhe',
    farben: ['#009E73', '#56B4E9'], form: 'kreis', laden: () => import('./atem/Ansicht.svelte') },
  { id: 'mauerbrecher', name: 'Mauerbrecher', kurz: 'Mit dem Ball eine Mauer aus Steinen abräumen.', anleitung: ['Bewege den Schläger unten mit dem Finger, der Maus oder den Pfeiltasten.', 'Tippen (oder Leertaste) schießt den Ball ab.', 'Wo der Ball den Schläger trifft, bestimmt die Richtung: Mitte steil, Rand flach.', 'Weiße Ränder brauchen zwei Treffer. Steine mit Punkt lassen Kapseln fallen: breiter Schläger, drei Bälle oder langsamer Ball.', 'Alle Steine weg: nächste Stufe.'],
    spieler: '1', kategorie: 'arcade', farben: ['#3B82F6', '#E5484D'], form: 'balken', laden: () => import('./arcade/Mauerbrecher.svelte') },
  { id: 'paddel', name: 'Paddel', kurz: 'Tischtennis gegen den Computer.', anleitung: ['Dein Schläger ist unten und folgt dem Finger (oder den Pfeiltasten).', 'Triff den Ball zurück. Trifft er den Rand des Schlägers, fliegt er schräger.', 'Der Ball wird mit jedem Treffer etwas schneller.', 'Wer zuerst 7 Punkte hat, gewinnt. Der Computer reagiert wie ein Mensch, mal zu spät, mal ungenau.'],
    spieler: '1', kategorie: 'arcade', farben: ['#0B3B2E', '#FFE066'], form: 'balken', laden: () => import('./arcade/Paddel.svelte') },
  { id: 'weltraum', name: 'Weltraum-Abwehr', kurz: 'Einen Schwarm abwehren, bevor er landet.', anleitung: ['Bewege dein Schiff mit dem Finger, der Maus oder den Pfeiltasten.', 'Gedrückt halten (oder Leertaste) schießt.', 'Die grünen Schilde fangen Schüsse ab, nutzen sich aber ab.', 'Je weniger Gegner übrig sind, desto schneller werden sie. Erreichen sie den Boden, ist das Spiel vorbei.'],
    spieler: '1', kategorie: 'arcade', farben: ['#03040A', '#A855F7'], form: 'raute', laden: () => import('./arcade/Weltraum.svelte') },
  { id: 'stadtschutz', name: 'Stadtschutz', kurz: 'Sechs Städte vor fallenden Geschossen schützen.', anleitung: ['Geschosse fallen auf deine Städte.', 'Tippe dorthin, wo eine Abwehrwolke entstehen soll. Deine Rakete fliegt hin und explodiert.', 'Alles, was in die Wolke fliegt, wird zerstört. Tippe also etwas voraus.', 'Munition ist begrenzt. Übrige Munition und Städte geben am Ende jeder Welle Punkte.'],
    spieler: '1', kategorie: 'arcade', farben: ['#2A1B3D', '#FF8A4C'], form: 'kreis', laden: () => import('./arcade/Stadtschutz.svelte') },
  { id: 'flattern', name: 'Flattern', kurz: 'Mit Tippen durch enge Lücken fliegen.', anleitung: ['Jedes Tippen gibt dem Vogel Auftrieb, sonst sinkt er.', 'Fliege durch die Lücken zwischen den Säulen.', 'Jede Lücke zählt einen Punkt. Mit der Zeit wird es schneller.'],
    spieler: '1', kategorie: 'arcade', farben: ['#7CC6F2', '#E9B23C'], form: 'kreis', laden: () => import('./arcade/Flattern.svelte') },
  { id: 'wuestenlauf', name: 'Wüstenlauf', kurz: 'Über Kakteen springen, unter Vögeln ducken.', anleitung: ['Der Fuchs läuft von selbst.', 'Tippen springt, länger halten springt höher. Am PC: Leertaste oder Pfeil hoch.', 'Pfeil runter duckt (für Vögel).', 'Das Tempo steigt mit der Strecke. Querformat passt am besten.'],
    spieler: '1', kategorie: 'arcade', farben: ['#F6C98E', '#C2410C'], form: 'balken', laden: () => import('./arcade/Wuestenlauf.svelte') },
  { id: 'tauziehen', name: 'Tauziehen', kurz: 'Schneller tippen als der andere.', anleitung: ['Wähle: gegen den Computer oder zu zweit an einem Handy.', 'Nach dem Countdown tippst du so schnell du kannst auf deine Hälfte.', 'Jeder Tipp zieht das Seil ein Stück zu dir. Wer es ganz zu sich zieht, gewinnt.', 'Mehrere Finger zählen einzeln.'],
    spieler: '1–2', kategorie: 'arcade', farben: ['#C2410C', '#1D4E89'], form: 'balken', laden: () => import('./tauziehen/Ansicht.svelte') },
  { id: 'kartoffel', name: 'Heiße Kartoffel', kurz: 'Das Handy weitergeben, bevor es platzt.', anleitung: ['Stellt Mitspieler und Namen ein, setzt euch im Kreis.', 'Wer das Handy hält, tippt das gezeigte Zeichen und reicht es weiter.', 'Die Zündschnur ist verdeckt und jede Runde anders lang. Das Ticken wird schneller.', 'Wer das Handy beim Platzen hält, bekommt einen Minuspunkt.'],
    spieler: '2–8', kategorie: 'arcade', farben: ['#E9B23C', '#E5484D'], form: 'kreis', laden: () => import('./kartoffel/Ansicht.svelte') },
  { id: 'gluecksrad', name: 'Glücksrad', kurz: 'Ein faires Rad mit eigenen Feldern drehen.', anleitung: ['Wisch kräftig über das Rad oder tippe auf „Drehen“.', 'Unter „Felder ändern“ trägst du 2 bis 12 eigene Felder ein oder nimmst eine Vorlage.', 'Jedes Feld hat dieselbe Chance. Das Ergebnis kommt aus dem Zufallsgenerator des Geräts, dein Schwung ändert nur die Drehung.'],
    spieler: '1–8', kategorie: 'ruhe', farben: ['#E5484D', '#3B82F6'], form: 'kreis', laden: () => import('./gluecksrad/Ansicht.svelte') },
  { id: 'buehne', name: 'Bühne', kurz: 'Lieder auf Gitarre, Schlagzeug, Klavier oder Geige spielen.', anleitung: ['Wähle Instrument, Lied, Stufe und Tempo.', 'Die Noten kommen auf dich zu. Tippe die Bahn, wenn eine Note den Kreis unten erreicht. Am PC: Tasten A S D F G.', 'Lange Noten (mit Schweif) gedrückt halten, bis der Schweif endet. Die Geige hält am meisten.', 'Treffer spielen den richtigen Ton. Je genauer, desto mehr Punkte; eine Serie erhöht den Faktor bis 4×.', 'Ton zu spät, etwa mit Bluetooth? Unter „Verzögerung ausgleichen“ einstellen.'],
    spieler: '1', kategorie: 'musik',
    farben: ['#3B82F6', '#E9B23C'], form: 'balken', laden: () => import('./buehne/Ansicht.svelte') },
  { id: 'vier', name: 'Vier in einer Reihe', kurz: 'Vier eigene Steine in eine Linie bringen.', anleitung: ['Zwei Spieler werfen abwechselnd Steine in eine der sieben Spalten; sie fallen nach unten.', 'Wer zuerst vier eigene Steine waagerecht, senkrecht oder schräg in eine Linie bringt, gewinnt.', 'Spalte antippen, am PC auch Pfeiltasten und Eingabe oder Tasten 1–7.', 'Gegen den Computer: Stufe 1 bis 5. Er sieht nur das Brett und spielt ohne versteckte Vorteile.'],
    spieler: '2', kategorie: 'brett',
    farben: ['#C2410C', '#1D4E89'], form: 'kreis', laden: () => import('./vier/Ansicht.svelte') },
];

export const finde = (id: string): SpielEintrag | undefined => SPIELE.find((s) => s.id === id);
