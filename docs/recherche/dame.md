# Dame: Regelbelege (05.12.2026, nur lesend)

Quellen:
- de.wikipedia.org/wiki/Dame_(Spiel): 8×8 in Deutschland, Österreich, Schweiz; 12 Steine; Weiß beginnt; Männer ziehen ein Feld diagonal vorwärts; Schlagzwang; geschlagene Steine werden erst nach dem Zug entfernt; die Umwandlung beendet den Zug; Ziel: dem Gegner alle Zugmöglichkeiten nehmen. Zum 8×8-Spiel offen: Rückwärtsschlag der Männer, Pflicht zur Mehrheit, Remisregeln.
- brettspielnetz.de/spielregeln/dame.php: Männer ziehen und schlagen nur vorwärts; Schlagzwang, bei mehreren Möglichkeiten freie Wahl (weder Mehrfachschlag noch Damenschlag hat Vorrang); Remis bei 25 Vollzügen ohne Schlag und Umwandlung oder dreimaliger Stellungswiederholung; verloren hat, wer keinen Stein hat oder nicht ziehen kann. Dort zieht die Dame nur ein Feld (keine Flugdame).
- checkers.fandom.com/wiki/Deutsches_Damespiel: Männer vorwärts ziehen und schlagen; Flugdame, Landefeld hinter dem Schlag frei wählbar; Schlagzwang, Folge frei wählbar, aber alle möglichen Schläge der Kette sind auszuführen; geschlagene Steine bleiben bis Zugende liegen; keine 180°-Wende.

## Entscheidungen
Standard = deutsche Regel (Aufgabe): Flugdame, Männer nur vorwärts (ziehen und schlagen), Schlagzwang mit freier Wahl der Kette, Kette muss zu Ende gesprungen werden, Umwandlung beendet den Zug, Pattsituation = Verlust.

Die Quellen widersprechen sich bei der Dame (Flug oder ein Feld). Darum Felder im Regelsatz (`src/spiele/dame/regeln.ts`, `VARIANTEN`):
- `dame`: `flug` (Standard) oder `einfach` (brettspielnetz).
- `rueckwaerts`: `aus` (Standard) oder `an` (Männer schlagen auch rückwärts, wie international/russisch).
- `mehrheit`: `frei` (Standard) oder `pflicht` (nur die längste Kette).
Vorlagen: `deutsch`, `einfach`, `international` (flug, an, pflicht; nur die Felder, ohne 10×10). Alles andere ist „frei“ und wird nicht gewertet. Auswahl in der Oberfläche fehlt noch (nur Standard).

## Abweichung
Remis nach Zügen: brettspielnetz nennt 25 Vollzüge ohne Schlag und ohne Umwandlung. Hier zählen auch Männerzüge als Fortschritt (sie sind nicht umkehrbar), sonst wäre die Eröffnung schon nach 25 Zügen je Seite remis. Es bleiben 25 Züge je Seite (50 Halbzüge) nur mit Damenzügen ohne Schlag und Umwandlung. Wiederholung: dreimal dieselbe Stellung mit demselben Spieler am Zug.
Remis durch Einigung gibt es nicht (Aufgeben ja).
