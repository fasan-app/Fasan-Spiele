# Fasan Spiele – Arbeitsregeln

Freie Spielesammlung der Fasan-Familie im Browser (TypeScript, Svelte 5, Vite; MPL-2.0). Ohne Flutter (Beschluss 03.12., Messung in STAND.md). Für Freunde und Familie, ohne Werbung, Ende-zu-Ende verschlüsselt.

## Vor der Arbeit lesen

1. Grundlagen-Repo `fasan-app/Fasan`: `CLAUDE.md`, `ENTSCHEIDUNGEN.md` (Beschlüsse „Spiele“ und „Familie“), `GRUNDSAETZE.md`.
2. `STAND.md` in diesem Repo: was fertig ist, was offen ist, Messwerte.
3. Recherche-Dokumente (Claude-Docs, Links in STAND.md): Spielauswahl, Kritische Prüfung, Funktionen und Ideen 2027.

## Regeln

- **Vorschläge des Nutzers kritisch prüfen (Nutzer 04.12. 13:16).** Erst recherchieren, dann widersprechen, wenn es Besseres gibt: „Ich rate ab, weil …, stattdessen …, Risiko deines Wegs …“. Nie stumpf übernehmen.
- **Vor jeder Gestaltungsarbeit** Split `docs/REGELWERK-OBERFLAECHE.md` und `docs/PRUEFLISTE-OBERFLAECHE.md` ganz lesen (`/home/claude/fasan-app/fasan-split`), dazu `docs/recherche/` hier. Gestaltung nur nach Freigabe eines Entwurfs (wie Split).
- **Kein Text im Code (Nutzer 04.12.).** Alle Oberflächentexte in `src/texte/<sprache>.ts`, Zugriff über `t('schluessel')`; `tests/texte.test.ts` prüft gleiche Schlüssel und Platzhalter in jeder Sprache. Register der Wünsche: `docs/ANFORDERUNGEN.md` (jeder Wunsch sofort, mit Stand).

- **Nie in fremde Dienste schreiben (Beschluss 02.11.).** Keine Uploads, Nostr-Ereignisse, Formulare oder POST/PUT an Dritte, auch nicht zum Testen. Recherche nur lesend. Ausnahme nur nach ausdrücklicher Freigabe für genau diesen Test. Jeder Agent-Auftrag enthält diese Regel wörtlich.
- **Arbeitsumgebung:** Der Nutzer arbeitet vom Handy. Bauen, Testen (auch im Browser), Committen macht die Sitzung selbst. Node 22: `npm ci`, `npm run check`, `npm test`, `npm run build`. Browser-Prüfung mit Playwright (Python) gegen `dist/` unter `/Fasan-Spiele/`; Bildschirmfotos selbst ansehen.
- **Prüftor vor jedem Push (Lehre 05.12., Nutzer: „warum muss ich dir das immer noch sagen“).** Diese Punkte aus Split gelten hier ohne Erinnerung und werden selbst geprüft, nicht nur gelesen:
  1. **Firefox auf Android ist der Browser des Nutzers.** Jede Änderung auch in Firefox (Playwright `firefox`, Projekt `firefox-handy`) ansehen. Keine `position: fixed; bottom: 0`-Leisten (Firefox lässt sie mit der Adressleiste springen): `sticky` im Fluss.
  2. **Nichts springt, nichts flackert, keine falschen Zwischenbilder:** `proben/sprung.py`, `proben/vsprung.py` (Vorschaltseiten), `proben/bilderfolge.py <weg> <selektor>` (Video, Einzelbilder ansehen) für jede geänderte Navigation. Kein Überblenden, bei dem alte und neue Seite übereinander liegen; keine eigene Einblendung zusätzlich zum Seitenwechsel.
  3. **Flüssiges Scrollen:** keine Scroll-Listener mit Layout-Lesen, keine `mask-image`/`backdrop-filter` auf Scrollbereichen; Effekte am Scrollstand nur per `animation-timeline: scroll()` (Compositor).
  4. **Dichte und Spaltmaße:** 8 px innen, 16 px zwischen Gruppen, Texte 14–17 px, Bilder so klein wie lesbar; Bildschirm effizient nutzen. Vorher/Nachher-Foto auf Handygröße selbst ansehen.
  5. **Vollbild:** Knopf auf jeder Seite (`ui/VollbildKnopf.svelte`).
  6. **Passt auf jedes Handy, ohne Vollbild (Lehre 21.12.):** `proben/passt.py <spiel>` (4 Größen, Firefox); Bedienleiste sichtbar unten, kein Scrollen. Kein Element bekommt seine Höhe aus der Breite, wenn es in einer Flex-Spalte sitzt (Brett absolut in die Fläche).
  7. **Nichts ändert seine Größe je Zustand (Lehre 21.12.):** Ränder, Polster, Schrift bleiben gleich, ob du dran bist oder nicht; Hervorhebung nur über Farbe/Leuchten. Pulsieren nie über `scale` an Knöpfen.
  8. **Seitlich scrollt nie etwas, auch nicht der Spielrahmen (Lehre 20.12.):** `proben/seitwaerts.py`; drehende Teile rund schneiden.
  9. **Tastatur verschiebt nichts (Lehre 21.12.):** `proben/tastatur.py`; Blätter heben sich über die Tastatur (`ui/tastatur.ts`).
  10. **Bedienung unten, Spielgegenstände direkt greifbar (Nutzer 21.12.):** Was der Daumen bedient, liegt unten (Rad unter der Nahsicht). Würfel, Rad, Steine werden mit dem Finger angefasst, Knöpfe sind nur Ersatz.
  11. **Realismus vor dem Bauen (Nutzer 21.12.: „nicht 0815“):** Für alles, was sich bewegt oder klingt, zuerst aufschreiben, was der echte Gegenstand tut (Kräfte, Massen, wann welches Geräusch), dann bauen und mit Bildfolge/Messung belegen.
  12. **Eine Baustelle bis zum Ende,** dann die nächste. Nie zwei Test-/Vorschau-Läufe gleichzeitig (sie beenden sich gegenseitig den Server).
- **Vor jedem Push `npm run e2e` (Lehre 04.12.):** Die CI veröffentlicht nur bei grüner Bedien-Prüfung. Drei Pushes am 04.12. liefen nicht live (Sprachzustand als Svelte-Rune brach den Import in Playwright; Knöpfe unter 40 px). Danach Live-Stand prüfen: `curl -s https://fasan-app.github.io/Fasan-Spiele/ | grep -o 'index-[^.]*\.js'`, im Skript steht `<Version> · <commit> (Version steht in package.json, bei jedem Push hochzählen)`.
- **Angehängte Protokolle zuerst auf Vollständigkeit prüfen (Lehre 21.12.):** Größe, Zeitraum, letzte Zeile vollständig? Fehlt der Zeitraum, den der Nutzer meint, das sofort sagen, nicht aus Altem schließen.
- Commits als `Fasan <fasan-app@users.noreply.github.com>`.
- Nur erfundene Daten in Tests und auf Bildschirmfotos.
- Jede Änderung im Browser ansehen (Bildschirmfotos selbst prüfen). Leistung auf Android und iOS messen; ohne iPhone gilt iOS als ungeprüft (Beschluss 03.12.).
- Geteilte Stände nie überschreiben: Zugkette, Start schreibt nie vor dem Abgleich (Beschluss 03.12., Familie).
- Zufall: Krypto-Zufall aller Geräte per Commit-Reveal, Sensoren nur als Geste (Beschluss 03.12.).
- Keine GPL-Abhängigkeiten, Versionen fest (`-E`). Keine Laufzeit-Anfragen an fremde Server, keine Webfonts von außen.
- Konto verträglich mit Split: NIP-06-Testvektor muss in beiden Repos grün sein.
- Sprache: Deutsch, kurze Sätze.

## Aufbau

- `src/kern/` – ohne Oberfläche, voll getestet: `zufall` (Commit-Reveal, Strom ohne Schieflage), `zugkette` (nie überschreiben),
  `regeln` (Vertrag jedes Spiels), `speicher` (IndexedDB), `messung` (Vortest/Training/Nachtest/Bilanz), `hash`.
- `src/konto/` – Schlüssel aus 12 Wörtern wie Split.
- `src/ui/` – Gestaltung (`stil.css`: Ruhe, Spieltisch, Bauhaus, Hell/Dunkel, Akzent), Kachel, Messspiel, Rückmeldung (Ton, Vibration).
- `src/app/` – Rahmen, Wege (`#/`, `#/spiel/<id>`, `#/einstellungen`), Einstellungen.
- `src/spiele/<id>/` – je Spiel `regeln.ts` (rein), `Ansicht.svelte`, ggf. `ki.ts` + Worker. Anmelden in `src/spiele/katalog.ts`.
- `tests/` – Vitest. `proben/` – Phase-0-Versuche (Prüfseite unter `/proben/`).

**Neues Spiel:** Ordner anlegen, Regeln als reine Funktionen nach `Regeln<S,Z>`, Tests (1000 Zufallspartien ohne Fehler, Laden =
Nachrechnen), Ansicht, Eintrag im Katalog, Browser-Prüfung mit Bildschirmfotos in Hell/Dunkel und drei Stilen, Handy und Desktop.
