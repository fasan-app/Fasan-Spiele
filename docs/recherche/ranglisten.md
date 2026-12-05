# Ranglisten ohne eigenen Server (A31, Fundament)

Stand 05.12.2026. Gebaut: `src/kern/rangliste/` (Zeugnis, Wertung, Sichten, rein), `src/netz/zeugnis.ts` (Relays), Anschluss in `netz/dienst.ts`, Oberfläche `app/Rangliste.svelte`, `ui/RangBlock.svelte`, `ui/RangTabelle.svelte`, Statistik, Einstellung „Ergebnisse öffentlich teilen“. Tests: `tests/rangliste-zeugnis|wertung|sybil|netz.test.ts`, Browser: `proben/rang.py`. Nur lokale Relays getestet; echte Relays nie (Beschluss 02.11.).

## Entwurf
1. **Partie-Zeugnis (Art 7490, Umschlag 7491; 7492–7499 frei).** Nach dem Ende der geprüften Zugkette rechnet jedes Gerät denselben Inhalt aus (`{v, spiel, klasse, partie, kette, zuege, ergebnis:[{k,a,p}]}`, kanonisches JSON, ohne Uhr) und signiert ihn mit dem Konto-Schlüssel. Vollständig ist ein Zeugnis erst, wenn jeder Genannte genau diesen Inhalt signiert hat (Mehrspieler: alle). Wer etwas anderes signiert oder nichts, erzeugt kein Zeugnis. `partie` ist ein Hash (Raum-Kennung wird nicht öffentlich), `kette` der Zugketten-Hash (`Stand.kette`). `created_at` ist nur Seitenangabe; die Hälften dürfen höchstens 7 Tage auseinanderliegen.
2. **Verteilung.** Privat: je Hälfte ein NIP-44-Umschlag an jeden anderen Beteiligten, unterschrieben mit einem Einmalschlüssel (Relays sehen Empfänger und Zeit, nicht Absender, Spiel, Ergebnis). Öffentlich nur bei „Ergebnisse öffentlich teilen“ (Standard aus): die eigene Hälfte offen, Tag `t = fasan-rang/<spiel>/<klasse>`, nur Schlüssel-Pseudonym. Öffentlich vollständig wird ein Ergebnis nur, wenn alle Beteiligten teilen. Weitergabe an Freunde (`weitergeben`) ist gebaut, aber noch nicht an eine Oberfläche gebunden: sie hängt an den Freunden (7480–7489, anderer Agent).
3. **Mehrere öffentliche Relays, Ausfall, Abgleich (Vorgabe Koordination).** Senden und Lesen gehen an die Relays der Einstellungen (Standard: damus, nos.lol, primal). Fällt eines aus oder lehnt ab, springt reihum ein Relay aus der Ersatzliste (`ERSATZ_RELAYS`, Vorschlag, nie getestet) ein, bis mindestens zwei Relays angenommen oder gelesen haben. Abgleich: Fehlt einem erreichten Relay etwas, das wir kennen (eigene Umschläge, öffentliche Hälften), wird es dort nachgereicht (dieselben, schon signierten Ereignisse). Die „weltweite“ Sicht ist also: alles, was die erreichten öffentlichen Relays an öffentlichen Hälften führen. Es gibt keinen Dienst, der sie vollständig kennt.
4. **Wertung** (`rating.ts`): Glicko in Tagesperioden je (Spiel, Klasse). Start 1500, Unsicherheit RD 350, wächst ohne Spiel (+12² je Tag). Aus der Menge der Zeugnisse berechnet, Reihenfolge der Eingabe egal (Test), Ergebnis- und Eingabe-Hash zum Vergleich zweier Geräte. „frei“ nie. Mindestens 4 Züge. Ratenlimit: 3 Partien je Paar und Tag, 12 je Person und Tag; weitere Partien desselben Paares im Fenster zählen weniger. Neulinge: unter „In Einstufung“, bis 5 Partien gegen 3 verschiedene Gegner und RD ≤ 200 (Verfall: nach rund 8 Monaten ohne Spiel wieder Einstufung).
5. **Sichten** (`sicht.ts`): „Freunde“ = Wertung nur aus Partien gegen Schlüssel, denen der Betrachter nach `kern/vertrauen.ts` traut (Zeugnisse sind die Kanten, `Daten.partien`), jede Partie mit dem Vertrauen in den Gegner gewichtet; „Mein Netz“ = alles Bekannte ohne Gewicht, beschriftet als „Ergebnisse, die dein Netz sieht“; „Ich“ = Platz in „Mein Netz“. Zeigt eine Liste nur belegte Plätze; leere Zustände erklären das Prinzip.

## Zahlen aus der Simulation (erfundene Daten, `tests/rangliste-sybil.test.ts`)
24 Ehrliche, Betrachter mit zwei echten Nachbarn; Angreifer mit 3 echten Siegen gegen Partner des Betrachters plus n Scheinkonten, die er alle besiegt und die untereinander spielen:

| n | Angreifer „Freunde“ | Angreifer „Mein Netz“ | Vertrauen der Scheinkonten (Summe) |
| --- | --- | --- | --- |
| 10 | 1793 | 2020 | 0 |
| 100 | 1793 | 2362 | 0 |
| 400 | 1793 | 2563 | 0 |

„Freunde“ wächst nicht mit der Kontenzahl (die Scheinkonten liegen unter der Neuschwelle des Vertrauens und zählen null). „Mein Netz“ wächst, der Angreifer steht dort oben: bekannte, benannte Grenze. Die 1793 in „Freunde“ stammen von den drei echten Siegen; auch ein echter Gegner kann also, wie überall, Siege „kaufen“, nur gegen echte Partner.

## Grenzen (ehrlich)
- **Kein vollständiger Betrugsschutz ohne vertrauenswürdigen Server.** Das Zeugnis beweist, dass alle Genannten ein Ergebnis signiert haben, nicht, dass eine echte Partie stattfand. Zwei Konten einer Person können Phantomzeugnisse mit erfundener Kette unterschreiben; Mindestzüge und Ratenlimit machen es nur langsamer. Beweisen ließe sich ein Zeugnis nur durch Vorzeigen der Zugkette (Raumschlüssel nötig); das ist nicht gebaut.
- **Sybil nur begrenzt.** Gegen Massenkonten hilft allein das Vertrauensgewicht („Freunde“). Wer ehrliche Menschen gewinnt, ist Teil des Netzes (Grenze aller sozialen Sybil-Verfahren, siehe `vertrauen.md`). „Mein Netz“ ist ungeschützt.
- **Verweigern.** Wer verliert und nicht unterschreibt, entgeht der Niederlage. Das Gerät unterschreibt selbst und automatisch; nur ein veränderter Client verweigert. Offen: Ersatzzeugnis aus einer von den anderen vorgezeigten Zugkette.
- **Rückdatieren.** Die Zeit ist `created_at`. `zeugnisse()` nutzt bewusst nicht die Eingangszeit des Geräts: Ein neues Gerät, das alte Ergebnisse nachlädt, würde sonst alles auf „heute“ setzen und Tagesgrenzen und Reihenfolge zerstören (im Browser-Test sichtbar geworden). Folge: Wer rückdatiert, umgeht Tageslimits. Offen: Mittelweg (Eingangszeit nur für jüngste Zeugnisse).
- **Metadaten.** Relays sehen bei Umschlägen Empfänger und Zeit, bei öffentlichen Hälften Schlüssel, Spiel, Klasse. Wer öffentlich teilt, macht sein Ergebnis dauerhaft sichtbar (nicht rücknehmbar, Nostr kennt kein verlässliches Löschen).
- **Mehrere Geräte.** Jede Rangliste kann sich zwischen Geräten leicht unterscheiden, bis alle Hälften da sind (eventual consistency). Der Ergebnis-Hash ist auf gleichen Zeugnissen gleich, auf Gleitkomma-Unterschieden der Browser nur gerundet verglichen.
- **Rechenzeit.** Wertung und Vertrauen laufen im Hauptfaden beim Öffnen; bei Tausenden Zeugnissen wäre ein Worker nötig (nicht gemessen, kein Android/iOS-Lauf).
- Stellschrauben (`RATING`, `STANDARD` des Vertrauens) sind geratene Anfangswerte.

## Offene Entscheidungen
1. Mittelweg bei der Eingangszeit (siehe Rückdatieren)?
2. Soll es ein Ersatzzeugnis aus vorgezeigter Zugkette geben (Verweigerer)?
3. Ersatz-Relays: welche Liste, ab wie vielen Relays „weltweit“ genannt werden darf (derzeit nur „Mein Netz“)?
4. Wann und an wen `weitergeben` automatisch sendet (Freunde-Modul).
5. Gewertete Spiele ohne Regelsatz heißen Klasse „standard“; Glücksrad online fehlt in `spiele/rangklassen.ts`, bis es eine Online-Oberfläche hat.
6. Quellen zur Wertung: Glickman, „The Glicko system“ (1999), aus dem Gedächtnis umgesetzt, nicht neu gelesen; die Gewichte (Bruchteile einer Partie) sind eine eigene, nicht belegte Erweiterung.
