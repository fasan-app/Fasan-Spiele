# Fasan Spiele – Arbeitsregeln

Freie Spielesammlung der Fasan-Familie im Browser (Flutter Web, MPL-2.0). Für Freunde und Familie, ohne Werbung, Ende-zu-Ende verschlüsselt.

## Vor der Arbeit lesen

1. Grundlagen-Repo `fasan-app/Fasan`: `CLAUDE.md`, `ENTSCHEIDUNGEN.md` (Beschlüsse „Spiele“ und „Familie“), `GRUNDSAETZE.md`.
2. `STAND.md` in diesem Repo: was fertig ist, was offen ist, Messwerte.
3. Recherche-Dokumente (Claude-Docs, Links in STAND.md): Spielauswahl, Kritische Prüfung, Funktionen und Ideen 2027.

## Regeln

- **Nie in fremde Dienste schreiben (Beschluss 02.11.).** Keine Uploads, Nostr-Ereignisse, Formulare oder POST/PUT an Dritte, auch nicht zum Testen. Recherche nur lesend. Ausnahme nur nach ausdrücklicher Freigabe für genau diesen Test. Jeder Agent-Auftrag enthält diese Regel wörtlich.
- **Arbeitsumgebung:** Der Nutzer arbeitet vom Handy. Bauen, Testen (auch im Browser), Committen macht die Sitzung selbst. Flutter 3.47.7 wie in Fasan Split, Abschnitt „Arbeitsumgebung“; Node 22 für `proben/`.
- Commits als `Fasan <fasan-app@users.noreply.github.com>`.
- Nur erfundene Daten in Tests und auf Bildschirmfotos.
- Jede Änderung im Browser ansehen (Bildschirmfotos selbst prüfen). Leistung auf Android und iOS messen; ohne iPhone gilt iOS als ungeprüft (Beschluss 03.12.).
- Geteilte Stände nie überschreiben: Zugkette, Start schreibt nie vor dem Abgleich (Beschluss 03.12., Familie).
- Zufall: Krypto-Zufall aller Geräte per Commit-Reveal, Sensoren nur als Geste (Beschluss 03.12.).
- Keine GPL-Abhängigkeiten. Keine Laufzeit-Anfragen an fremde Server (`--no-web-resources-cdn`).
- Sprache: Deutsch, kurze Sätze.

## Aufbau

- `app/` – Flutter-Web-App. Bau: `flutter build web --release --wasm --no-web-resources-cdn --base-href /Fasan-Spiele/`.
- `proben/` – Phase-0-Versuche in JavaScript (Mischen, Kopplung, Passkey); `bash proben/build.sh` legt sie nach `app/web/proben/`.
