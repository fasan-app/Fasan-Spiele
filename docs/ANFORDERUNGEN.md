# Anforderungen – Fasan Spiele (Register)

Jede Anweisung des Nutzers sinngemäß, mit Datum und Stand. Stand: `neu` (nicht angefasst), `teilweise: …`, `erledigt <Commit>, Beleg: …`, `offen`.
Ältere Wünsche (vor 04.12. mittags) stehen in `STAND.md` und den Claude-Docs (Links dort) und werden hier nach und nach nachgetragen.

## 04.12. mittags
- A1 Quizfragen dürfen nicht wie Folgefragen klingen; jede Frage allein verständlich. Stand: erledigt 5614319, Beleg: Test „allein verständlich“.
- A2 Immer 4 Antworten, alle glaubwürdig, Wissen nötig. Stand: erledigt 5614319, Beleg: Tests „4 Antworten“, „keine dünne Antwort“, „Länge verrät nichts“.
- A3 Themenwahl intuitiv, nichts springt (auch „Alle“ nicht). Stand: erledigt 5614319, Beleg: quizlauf.py misst 0 verschobene Elemente.
- A4 Nie springt irgendwo etwas, in keinem Spiel, keinem Menü. Stand: alle Spiele mit `proben/sprung.py` gemessen (je 4 Tipps, 390 px); Raumblick, Tauziehen, Zufallsrad behoben (04.12.). Offen: Menüs nach dem neuen Rahmen-Entwurf, Spielverläufe tiefer als 4 Tipps.
- A5 Quiz nach dem Vorbild Quizduell. Stand: erledigt 5614319 (6 Runden × 3 Fragen, Themenwahl je Runde, Rundenbrett).
- A6 Glücksrad wie das TV-Format. Stand: erledigt 5614319 (Ratewand, Rad, Konsonanten, Vokale 250, Bankrott, Aussetzen, Joker, Computer 5 Stufen). Altes Rad heißt jetzt Zufallsrad.
- A7 Weitere Verbesserungen selbst kritisch recherchieren. Stand: laufend.
- A8 Modularer Aufbau wie Split; andere Sprachen ohne Codeänderung. Stand: teilweise: Texte erledigt 78ee2b6 (751 Schlüssel, Test texte.test.ts); Inhalte (Quizfragen, Rätsel, Glücksrad-Alphabet) sind noch deutsch und brauchen je Sprache eigene Datendateien.
- A9 Design separat festgelegt, strikt nach den Split-Entscheidungen; Bildschirm effizient nutzen. Stand: neu.
- A10 Startseite: klare, angeheftete Menüleiste (Fasan-Symbol, „Spiele“, Freunde, Profil, Einstellungen). Stand: erledigt 04.12. nach Entwurf S1 (Nutzer 16:39): oben angeheftet Fasan-Zeichen, Titel, Suche, Avatar (Profil kommt später, Statistik, Einstellungen); unten Spiele/Freunde/Ranglisten, ab 840 px oben. Beleg: proben/start.py, e2e.
- A11 Vorschaltseite für alle Spiele homogen; Beschreibung nur beim ersten Öffnen groß, sonst auf der Vorschaltseite. Stand: erledigt 04.12. nach V1/V2 (Nutzer 18:49): erstes Öffnen ganzseitige Anleitung mit Vorführung (V1), danach für alle 39 Spiele dieselbe Vorschaltseite (ui/Vorschalt.svelte, ui/Wahl.svelte, ui/Werte.svelte): ein Satz, „So geht’s ›“, Einstellungen, Dein Stand, Einladen „Kommt später“, „Spielen“ fest unten. Laufende Partien (Vier, 2048) gehen direkt weiter. Beleg: e2e tippt in jedem Spiel „Spielen“ und prüft auch das Spiel; Fotos proben/vorschalt.py.
- A12 Anleitungs-Animation hochwertig, Text-Hervorhebung ruhig statt hektisch. Stand: teilweise: V1 hebt den Schritt im Takt der Vorführung mit weicher Überblendung hervor (Nummer und Textfarbe, kein Hin- und Herspringen); die Vorführungen selbst noch nicht überarbeitet.
- A13 Alle Texte in Sprachdateien. Stand: erledigt 78ee2b6, Beleg: tests/texte.test.ts (kein Text in .svelte), proben/restsprache.py (Pseudosprache: kein unübersetzter Text auf allen 42 Bildschirmen). Englisch: Gerüst, 750 Texte offen.
- A14 Scrollbarkeit sichtbar (Ausblenden am Rand). Stand: teilweise: Startseite (unterer Rand) und Regale (rechter Rand) blenden per Maske aus; Spielseiten offen.
- A15 Scrollen mit hochwertigem Federwiderstand. Stand: geprüft: Federn ist im Spielrahmen (overscroll contain) und auf der Startseite bereits nativ an; nur Spielflächen sperren es bewusst. Kein Nachbau.
- A16 Hochwertige Animation beim Warten auf Eingabe. Stand: neu (Regel A2 aus Split: kein Dauerpulsieren, ein Impuls, dann stehendes Zeichen).
- A17 Platzhalter für Chat, Einladungen usw. Stand: teilweise: Freunde, Ranglisten, Profil; auf jeder Vorschaltseite „Online · Kommt später“ und bei Spielen für mehrere „Freunde einladen · Kommt später“. Chat-Platz im Spiel offen.
- A18 Design darf in keiner Sprache zerfallen. Stand: teilweise: Pseudosprache (+40 %) ohne waagerechten Überlauf auf Start, Quiz, Glücksrad und allen Startbildschirmen der Spiele; Umbruchregeln global. Offen: Schriften nur „latin“ (für Polnisch, Türkisch u. a. fehlt latin-ext), Prüfung tiefer Spielzustände.
- A19 Spieleliste ist zu lang; bessere Lösung. Stand: erledigt 04.12. mit S1 „Regale“: Weiterspielen, Favoriten, Zuletzt, Gemeinsam, Kurz, je Kategorie; „Alle ›“ als Liste; Suche. Eigene Reihenfolge (Ziehen) entfällt dadurch.
- A21 Profil nicht doppelt (Avatar oben genügt), unten nur Spiele, Freunde, Ranglisten (Nutzer 13:21). Stand: erledigt 04.12. (nur Avatar oben).
- A20 Vorschläge des Nutzers kritisch prüfen, Gegenvorschläge mit Recherche. Stand: Regel, gilt dauerhaft (CLAUDE.md).
- A22 Viel mehr Quizfragen mit gelesenen Quellen, gleicher Maßstab für alle Parteien (Nutzer 03./04.12.). Stand 04.12.: 92 Fragen, jedes Thema ≥ 5; keine Lexikonquelle mehr; Koalitionstracker aus dem FragDenStaat-Original (271 Vorhaben; Anteile nach Statista, das Original zeigt keine Summen). Offen: Linke-Fall aus Primärquelle (Bundestagsdrucksache zu Sanktionen nach Parteiengesetz), weitere Fragen je Thema bis ≥ 8.
- A23 Gleichmäßige, nicht zu große Spaltmaße; Bildschirm effizient nutzen, Icons und Texte nicht zu groß (Nutzer 05.12., „schon tausendmal bei Split gesagt“). Stand: Startseite erledigt 05.12. nach Freigabe des Entwurfs (8 innen, 16 zwischen Gruppen, Bilder 76 px, etwa 3,5 statt 2 Regale je Bildschirm). Offen: Vorschaltseiten und Listen auf dieselbe Dichte prüfen.
- A24 Nie flackern, keine falschen Zwischenbilder, nie springen; Scrollen flüssig (Nutzer 05.12.). Stand: Lupe/Reiter ohne Übergang, zu Spielen nacheinander aus- und einblenden, Prüfung per Videoaufnahme (proben/flackern.py, proben/bilderfolge.py); Ruckeln: Masken und Scroll-Skripte entfernt. Offen: Messung auf echtem Android und iOS.
