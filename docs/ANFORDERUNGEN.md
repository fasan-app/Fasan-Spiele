# Anforderungen – Fasan Spiele (Register)

Jede Anweisung des Nutzers sinngemäß, mit Datum und Stand. Stand: `neu` (nicht angefasst), `teilweise: …`, `erledigt <Commit>, Beleg: …`, `offen`.
Ältere Wünsche (vor 04.12. mittags) stehen in `STAND.md` und den Claude-Docs (Links dort) und werden hier nach und nach nachgetragen.

## 04.12. mittags
- A1 Quizfragen dürfen nicht wie Folgefragen klingen; jede Frage allein verständlich. Stand: erledigt 5614319, Beleg: Test „allein verständlich“.
- A2 Immer 4 Antworten, alle glaubwürdig, Wissen nötig. Stand: erledigt 5614319, Beleg: Tests „4 Antworten“, „keine dünne Antwort“, „Länge verrät nichts“.
- A3 Themenwahl intuitiv, nichts springt (auch „Alle“ nicht). Stand: erledigt 5614319, Beleg: quizlauf.py misst 0 verschobene Elemente.
- A4 Nie springt irgendwo etwas, in keinem Spiel, keinem Menü. Stand: teilweise: Quiz und Glücksrad gemessen; übrige Spiele offen.
- A5 Quiz nach dem Vorbild Quizduell. Stand: erledigt 5614319 (6 Runden × 3 Fragen, Themenwahl je Runde, Rundenbrett).
- A6 Glücksrad wie das TV-Format. Stand: erledigt 5614319 (Ratewand, Rad, Konsonanten, Vokale 250, Bankrott, Aussetzen, Joker, Computer 5 Stufen). Altes Rad heißt jetzt Zufallsrad.
- A7 Weitere Verbesserungen selbst kritisch recherchieren. Stand: laufend.
- A8 Modularer Aufbau wie Split; andere Sprachen ohne Codeänderung. Stand: neu → in Arbeit (Sprachdateien).
- A9 Design separat festgelegt, strikt nach den Split-Entscheidungen; Bildschirm effizient nutzen. Stand: neu.
- A10 Startseite: klare, angeheftete Menüleiste (Fasan-Symbol, „Spiele“, Freunde, Profil, Einstellungen). Stand: Gegenvorschlag 04.12. (Reiter unten auf dem Handy, siehe docs/recherche/2026-12-04-…); Entwürfe zur Wahl.
- A11 Vorschaltseite für alle Spiele homogen; Beschreibung nur beim ersten Öffnen groß, sonst auf der Vorschaltseite. Stand: neu.
- A12 Anleitungs-Animation hochwertig, Text-Hervorhebung ruhig statt hektisch. Stand: neu.
- A13 Alle Texte in Sprachdateien. Stand: neu.
- A14 Scrollbarkeit sichtbar (Ausblenden am Rand). Stand: neu (Maske statt Unschärfe, Begründung in der Recherche).
- A15 Scrollen mit hochwertigem Federwiderstand. Stand: neu (nativ zulassen statt nachbauen).
- A16 Hochwertige Animation beim Warten auf Eingabe. Stand: neu (Regel A2 aus Split: kein Dauerpulsieren, ein Impuls, dann stehendes Zeichen).
- A17 Platzhalter für Chat, Einladungen usw. Stand: neu („Kommt später“, deaktiviert mit Grund).
- A18 Design darf in keiner Sprache zerfallen. Stand: neu (Test mit langer Pseudosprache).
- A19 Spieleliste ist zu lang; bessere Lösung. Stand: neu → Entwürfe.
- A20 Vorschläge des Nutzers kritisch prüfen, Gegenvorschläge mit Recherche. Stand: Regel, gilt dauerhaft (CLAUDE.md).
