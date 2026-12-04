# Navigation, Scrollen, Ausblenden, Sprachen (04.12.2026 mittags)

Anlass: Nutzer 04.12. 13:11–13:16 (Menüleiste oben, Federwiderstand, unscharfes Ausblenden, Sprachdateien, Spieleliste zu lang,
„prüf meine Vorschläge kritisch“). Gelesen: Split `docs/REGELWERK-OBERFLAECHE.md`, `docs/PRUEFLISTE-OBERFLAECHE.md`, `docs/SPRACHEN.md`,
`docs/KONZEPT-STARTBILDSCHIRM.md`, `docs/recherche/2026-11-08-menue-navigation-studien.md`,
`fasan_ui/docs/recherche/2026-11-02-navigation-layout-glas-ton.md`. Neu gesucht (nur lesend) wie unten genannt.

## 1. Wo liegt das Hauptmenü?
- Apple HIG „Tab bars“: Tab-Leiste = Navigation zwischen obersten Bereichen, mit Wort unter dem Symbol, schwebt unten über dem Inhalt.
  Apple-Entwicklersupport (Forum 846028): auf dem iPhone ist die Tab-Leiste nie oben; oben nur auf dem iPad (iPadOS 18).
- Split-Recherche 08.11.: sichtbare Navigation schlägt versteckte (NN/g Hamburger-Studie); oben links liegt bei keiner Daumenlänge
  sicher in der natürlichen Daumenzone (Kim & Ji 2019).
- Split-Beschluss 09.11.: Kopfzeile immer gleich, links Fasan-Symbol, rechts Profil-Avatar; Einstellungen im Profil; Ziele als Reiter unten.
- **Empfehlung (Ableitung):** Handy: oben angeheftet Fasan-Symbol + „Spiele“ + Suche + Avatar; unten Reiter (Spiele, Freunde,
  Ranglisten, Profil). Ab 840 px Breite eine Leiste oben mit allen Zielen (iPad-Muster). Einstellungen im Profil und als Zahnrad oben.

## 2. Federwiderstand beim Scrollen
- Chrome-Blog „overscroll-behavior“: `contain` behält lokale Effekte (Android-Überlauf, iOS-Gummiband), `none` schaltet sie ab.
- Chromium PSA 19.12.2025: elastischer Überlauf jetzt auch für innere Scrollbereiche; Firefox und Safari hatten das schon.
- **Befund:** Wir setzten `overscroll-behavior: none` am Spielrahmen-Inhalt → Federn war aus. **Regel:** außerhalb von Spielflächen
  `contain` (Feder bleibt, kein Neuladen durch Ziehen); kein JavaScript-Nachbau (ruckelt, fühlt sich je System falsch an).

## 3. Zeigen, dass es weitergeht
- NN/g „Illusion of Completeness“ und „Scrolling and Attention“: Nutzer scrollen nur, wenn sie Grund dazu sehen; volle Trennlinien
  und große Leerflächen wirken wie ein Ende. Angeschnittener Inhalt am Rand ist das stärkste Signal.
- Leistung: `backdrop-filter: blur` über scrollendem Inhalt ist auf älteren Android-Geräten ein bekannter Ruckelgrund
  (Mozilla-Fehler 1732817, 1828248; „blur calculation is expensive“). `mask-image` mit Verlauf ist günstig.
- **Regel:** Ausblenden am Rand des Scrollbereichs mit `mask-image` (nur solange noch Inhalt folgt), letzte Zeile angeschnitten.
  Echte Unschärfe nur in der angehefteten Kopfzeile (eine Fläche je Bildschirm, Split D2), mit deckender Fläche als Rückfall
  (`@supports not`, „weniger Bewegung“, Sparmodus).

## 4. Sprachen
- Split `docs/SPRACHEN.md`: kein Text im Code; Tabellen je Sprache (Schlüssel → Text), `{0}` als Platzhalter, Mehrzahl `x.one`/`x.other`,
  Rückfall Englisch → Deutsch → Schlüssel; Test: jede Sprache hat dieselben Schlüssel und Platzhalter, nichts leer.
- Übertragung auf Fasan Spiele (TypeScript): `src/texte/de.ts`, `en.ts`, `index.ts` (`t()`, `tn()`), Test `tests/texte.test.ts`.
  Inhalte (Quizfragen, Rätsel) sind sprachgebunden und liegen je Sprache in eigenen Datendateien.

## 5. Lange Spieleliste
- Mit wachsender Zahl der Spiele wird eine Liste unübersichtlich. Übliche Muster (App Store, Spielekonsolen, Apple Arcade): Regale
  (waagerechte Reihen je Thema), „Weiterspielen“ oben, Suche. Nicht belegt, welches Muster für 30–60 Spiele schneller ist → Entwürfe zur Wahl.
