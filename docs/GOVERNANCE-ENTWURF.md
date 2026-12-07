# Governance – Entwurf 2 (07.12. 22:50), noch nicht beschlossen

Leitbild (Nutzer 07.12.): wie Bitcoin. Niemand hat Macht über alle. Es gibt keine Maintainer-Rolle, keine bindende Abstimmung, keinen Host, an den Autorität gebunden ist. Jeder Nutzer entscheidet selbst, welche Version er laufen lässt.

## Grundsätze
1. **Protokoll statt Projekt.** Ereignis-Arten, `Regeln<S,Z>`-Vertrag, Raum- und Einladungsversionen sind offen beschrieben (`docs/protokoll/`, noch zu schreiben). Jeder darf einen kompatiblen Client bauen. Relays sind austauschbar.
2. **Jeder darf Releases signieren.** Ein Release ist ein signiertes Ereignis (Version, Prüfsumme, Fundstellen). Es gibt keine Stelle, die Signierer zulässt oder sperrt.
3. **Nutzer wählen, wem sie trauen.** Das Gerät installiert nie von selbst. Es zeigt, wer signiert hat und wie viele aus dem eigenen Vertrauensnetz (`kern/vertrauen`) auch signiert haben. Aktualisiert wird erst auf Antippen. Eine Vorschlagsliste ist änderbar.
4. **Vorschläge statt Abstimmungen.** Änderungen am Protokoll sind offene Texte (wie BIPs). Zustimmung zeigt sich an der Nutzung (welche Version läuft), nie an Stimmen. Stimmen sind kostenlos zu fälschen und dürfen darum nichts verbindlich entscheiden.
5. **Kompatibel abspalten.** Jede Abspaltung bleibt im Netz, solange sie die Versionsfelder beachtet. Alte Versionen lesen weiter, was sie verstehen; was sie nicht verstehen, lehnen sie ab (wie `Einladung v2`).
6. **Lizenz:** MPL-2.0.

## Ehrliche Grenzen
- **Keine Kosten pro Stimme:** darum keine bindenden Abstimmungen (Punkt 4).
- **Ladequelle:** Eine Web-App kann ihren Host nicht prüfen. Ziel: installierte, angepinnte App mit Signaturprüfung. Die erste Installation bleibt unsicher.
- **Pflege:** Ohne Chef und Geld muss sich jemand finden. Nichts garantiert das.
- **Aufspaltung:** Zu viele inkompatible Abspaltungen zerlegen das Netz. Gegenmittel sind Versionsfelder und kleine, stabile Protokolle.

## Reihenfolge (nur Vorschlag)
1. Protokoll aufschreiben und einfrieren (Ereignisse, Versionen, Prüfregeln).
2. Signierte Releases, Prüfsumme nachrechenbar (reproduzierbarer Bau).
3. App prüft Update gegen eigene Vertrauensliste, aktualisiert nur auf Antippen.
4. Quelltext an mehreren Orten, GitHub nur einer davon.
5. Spielpaket-Format mit Sandbox für fremde Ansichten.

## Offene Fragen
- Wie werden Signierer sichtbar, ohne eine Stelle, die sie zulässt?
- Wie klein muss das Protokoll sein, damit Abspaltungen kompatibel bleiben?
- Wie wird die Pflege getragen (Spenden ohne Einzelperson)?
