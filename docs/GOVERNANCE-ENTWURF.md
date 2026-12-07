# Governance – Entwurf (07.12.), noch nicht beschlossen

Ziel: Niemand allein hat Macht über Fasan Spiele. Die Gemeinschaft entscheidet über das Was, wenige Schlüssel setzen es um, jeder darf abspalten.

## Grundsätze
1. **Lizenz:** MPL-2.0 bleibt. Änderungen an unseren Dateien bleiben offen.
2. **Fork-Recht:** Jeder darf jederzeit abspalten. Das ist die letzte Instanz.
3. **Keine einzelne Person und keine einzelne Plattform** darf Code, Releases oder Spendengelder allein kontrollieren.

## Rollen
- **Gemeinschaft:** stimmt beratend über Roadmap und neue Spiele ab (Nostr-Umfrage NIP-88, Stimmen gewichtet über das Vertrauensnetz aus `kern/vertrauen`, nicht nach Konto-Anzahl).
- **Maintainer (mind. 3):** prüfen Code und geben frei. Änderung an Regeln, Netz, Krypto oder Konto: Freigabe von 2 Maintainern.
- **Release-Schlüssel:** Ein Release gilt nur mit Signaturen von 2 von 3 Maintainer-Schlüsseln. Die Prüfsumme steht als signiertes Nostr-Ereignis.

## Technik (Reihenfolge)
1. GitHub-Organisation statt persönlichem Konto, geschützter Hauptzweig, 2 Prüfer.
2. Zweite Heimat: Mirror auf Codeberg, danach NIP-34 (ngit) über Nostr.
3. Reproduzierbarer Bau, damit jeder die Prüfsumme nachrechnen kann.
4. Spielpaket-Format: reine Regeln (`Regeln<S,Z>`) + Beschreibung + Ansicht. Fremde Ansichten nur in einer Sandbox.
5. WASM-4-Importweg für kleine Retro-Spiele prüfen.

## Geld
Spenden über einen Fiskalträger (z. B. Open Source Europe), nie an eine Einzelperson. Offene Bücher. Projekt nicht an einen Träger binden.

## Offene Fragen
- Wer sind die ersten drei Maintainer und wie kommen Schlüssel dazu und weg?
- Wie wird eine Abstimmung gegen Fake-Konten geschützt, bevor sie bindend wird?
- Was passiert, wenn ein Maintainer ausfällt oder Schlüssel verliert?
