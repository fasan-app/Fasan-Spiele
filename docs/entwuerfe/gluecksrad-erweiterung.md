# Glücksrad: Erweiterung um Sonderfelder und Zusatzrunden (Vorschlag, nicht gebaut)

**Nachtrag 05.12. (Original-Abgleich):** Belege, Lücken und Änderungen stehen in `docs/recherche/gluecksrad-original.md`. Geändert: Extradreh als Jeton mit Entscheidung (Blatt „Extradreh einsetzen?“), Vokale kosten immer, Zeitsignal (Feld `zeitsignal`, Standard aus), Bonusrunde Standard und in allen Vorlagen („Fernsehen“, „Fernsehen kurz“, „Fernsehen lang“). Weiter eigene Festlegung: Feldzahl und Verteilung, Beträge, Vokalpreis 250, Rundenprämie 500, 240 s bis zum Zeitsignal. Offen für den Nutzer: eine Vorlage „Sat.1“ mit Superspiel (belegt für 1991, Jackpot bleibt erfunden)? Foto des Rads abwarten, dann Felder angleichen.

Stand 05.12. Zu A28 und A31. Die Regeln und die Computerspieler sind fertig und getestet (`src/spiele/gluecksrad/regeln.ts`, `zusatz.ts`, `ki.ts`). Die Oberfläche zeigt bei eingeschalteten Feldern nur Meldungen und die richtige Ratewand. Bedienung und Gestaltung fehlen und brauchen deine Freigabe (Regel „Gestaltung nur nach Freigabe“). Zurzeit gibt die Ansicht keinen Regelsatz weiter; die Felder sind von der Oberfläche aus nicht erreichbar.

## Was die Quellen belegen (de.wikipedia, nur lesend)

- Vokal-Feld: Vokal nennen, ohne ihn zu kaufen.
- Überraschungspreis: Sachpreis, nicht mehr zu verlieren.
- Risiko, Betrag setzen: Zweierfrage, richtig gutgeschrieben, falsch abgezogen.
- Risiko, verdecktes Feld: annehmen oder ablehnen; Verdopplung, Totalverlust oder bestimmter Geldgewinn.
- Bonusrunde: Tagessieger, Kategorie, 15 s, ERNSTL vorgegeben plus zwei Konsonanten und ein Vokal.
- Superspiel: fünf Begriffe, 90 s, je Kandidat 30 s, ERNSTL, Jackpot gleichmäßig an alle; 2002 abgeschafft.
- Turborunde (Quickie): Begriff, Buchstaben decken sich mit der Zeit auf, wer zuerst buzzert und richtig liest, gewinnt.
- Temporunde: wie Turborunde, aber ein Dreh des Moderators bestimmt, wer raten darf.

fernsehserien.de (1988 und 2016) und wunschliste.de nennen Risiko, Überraschung, Superspiel und Quickie nicht. Sie belegen nur Vokalkauf, Joker statt Extradreh und „Bonusrunde (jetzt Finale)“.

## Eigene Festlegungen (nicht aus dem Fernsehen, im Code so benannt)

- Alle Geldbeträge: Bonus 2.000, Jackpot 6.000 (geteilt), Festgewinn 1.000, Preise 400 bis 800.
- Überraschungspreis zählt als fester Betrag aufs Konto. Die Preisnamen sind erfunden. Danach dreht der Spieler weiter.
- Risiko, Frage: richtig, dreht weiter; falsch, der Nächste ist dran. Ohne Rundengeld bleibt das Feld ohne Wirkung. Fragen wiederholen sich nicht, bis alle durch sind.
- Risiko, verdeckt: „Guthaben“ heißt Rundengeld. Drei Ausgänge gleich wahrscheinlich. Ablehnen: weiterdrehen. Verdoppeln und Festgewinn: weiterdrehen. Totalverlust: wie Bankrott, der Nächste ist dran.
- Plätze auf dem Rad: Vokal Feld 21, Überraschung 14, Risiko 7 (ersetzen je einen Betrag, keine Sonderfelder daneben).
- Reihenfolge: nach dem letzten Rätsel erst Bonusrunde, dann Superspiel. Gleichstand beim Tagessieger: wer zuletzt gelöst hat, sonst der Kleinste.
- Superspiel: Spieler 0 beginnt, dann der Reihe nach. 90 s geteilt durch die Zahl der Spieler (bei drei Spielern 30 s belegt, bei zwei 45 s, bei einem 90 s eigen). Ein Begriff nach dem anderen, falsche Versuche kosten nur Zeit.
- Begriffe für Bonus und Superspiel: kurze Rätsel aus dem vorhandenen Vorrat (höchstens zwei Wörter), im Superspiel aus fünf verschiedenen Kategorien.

## Lücken und Grenzen

- **Zeit.** Die Regeln haben keine Uhr. Die Oberfläche misst 15 s bzw. 30 s und schickt bei Ablauf `bonusloesen` mit leerem Text oder `superzeit`. Online vertraut man dem Gerät des Spielers. Prüfbar wäre das nur mit Zeitstempeln der Zugkette. Offen.
- **Turborunde und Temporunde** sind nicht gebaut, weil die Quellen nicht genug hergeben: kein Preis, keine Zahl der Buchstaben oder Takt, keine Stelle im Ablauf. Dazu bräuchte es einen Buzzer-Wettlauf zwischen Geräten (Reihenfolge in der Zugkette, Verzögerung) und eine Zeitvorstellung für den Computer. Vorschlag: zuerst klären, wie ein Wettlauf online fair gewertet wird.
- **Kreuzworträtselrunde:** in keiner Quelle als Runde beschrieben (fernsehserien nennt nur „fünf Konsonanten und einen Vokal vorab“). Nicht gebaut.
- **Sonderpreis und Superpreis** (ab 1994 als Felder): Einzelheiten fehlen. Nicht gebaut.
- **Vorlagen nach Fernsehfassungen** (Sat.1 1994, 2002, RTLplus 2016, RTL Zwei 2023) gibt es nicht, weil die Regeln je Fassung nicht belegt sind. Jede Mischung mit einem neuen Feld ist „frei“ und wird nie gewertet.
- **Zugkette und Versionen:** Neue Zugarten (`risiko-setzen`, `antwort`, `annehmen`, `ablehnen`, `zusatzstart`, `bonuswahl`, `bonusloesen`, `superloesen`, `superzeit`) kennen ältere App-Stände nicht. Partien mit den neuen Feldern sollten `mindestApp` anheben. Standardpartien sind unverändert.

## Vorschlag für die Oberfläche (zur Freigabe)

1. **Regelsatz wählen** (Vorschaltseite, wie bei Rundenzahl und Joker): eine Zeile „Sonderfelder“ mit drei Schaltern (Vokal gratis, Überraschung, Risiko aus / Frage / verdeckt) und eine Zeile „Zusatzrunden“ mit zwei Schaltern (Bonusrunde, Superspiel). Standard überall aus. Darunter die Wertungsklasse („gewertet: klassisch“ oder „frei, nicht gewertet“). Mehrere Entwürfe zum Aussuchen.
2. **Rad:** Die drei neuen Felder brauchen eigene Farben und Zeichen (Vokal blau mit „A E I“, Überraschung violett mit Fragezeichen, Risiko dunkelrot mit Würfel), so dass sie sich von Beträgen abheben. Schrift 11 bis 12 px wie bei „Aussetzen“.
3. **Vokal gratis:** Die Vokaltasten zeigen „frei“ (wie jetzt bei „keine Konsonanten mehr“), Konsonantentasten und Drehen sind gesperrt, „Lösen“ bleibt.
4. **Risiko, Frage:** Blatt von unten (wie „Lösen“): Regler oder drei Knöpfe (¼, ½, alles) für den Betrag, dann die Frage mit zwei großen Antworttasten. Danach Meldung richtig oder falsch.
5. **Risiko, verdeckt:** Blatt mit einer verdeckten Karte und zwei Knöpfen „Annehmen“ und „Ablehnen“. Beim Annehmen dreht sich die Karte um (nur Transform).
6. **Überraschung:** Blatt mit Preisnamen und Wert, ein Knopf „Weiter“. Die Preise des Spielers stehen unter dem Konto (Zahl der Preise).
7. **Bonusrunde:** Ratewand mit ERNSTL aufgedeckt. Blatt „Wähle zwei Konsonanten und einen Vokal“ (Tastatur, Auswahl in der Tastenreihe). Dann 15-s-Zähler über der Wand (nur Compositor-Animation, kein Layout pro Takt) und Eingabefeld.
8. **Superspiel:** Ratewand mit dem aktuellen Begriff, Anzeige „1 von 5“, Zähler pro Kandidat, Knopf „Lösen“ und „Weiter“ (Zeit abgelaufen wird automatisch gemeldet). Beim Gewinn Konfetti und die Verteilung des Jackpots.
9. **Texte:** Alle Meldungen und Aufforderungen stehen schon in `de.ts` (Block nach `gr.feld.joker`). Für die Auswahl und die Bedienung kommen weitere hinzu.
10. **Proben vor dem Bauen:** `proben/sprung.py`, `proben/vsprung.py`, `proben/bilderfolge.py`, Firefox-Android, Hell/Dunkel, drei Stile, Handygröße.

## Entscheidungen, die du treffen musst

1. Sollen die Beträge (Bonus 2.000, Jackpot 6.000, Festgewinn 1.000, Preise) so bleiben oder anders sein?
2. Überraschungspreis als Betrag (jetzt) oder nur als Sammelstück ohne Punkte?
3. Falsche Risiko-Antwort: der Nächste ist dran (jetzt) oder weiterdrehen?
4. Reihenfolge der Zusatzrunden (erst Bonus, dann Super) und ob beide zusammen sinnvoll sind (das Superspiel gab es 2002 nicht mehr).
5. Turborunde und Temporunde: erst nach einem Entwurf für den Online-Wettlauf angehen?
6. Soll die Zeitprüfung online über Zeitstempel der Zugkette erfolgen?
