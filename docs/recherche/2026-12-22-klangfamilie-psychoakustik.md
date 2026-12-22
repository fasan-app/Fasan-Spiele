# Klangfamilie: was die Forschung hergibt (22.12.2026)

Anlass: Nutzer 22.12.: „Du rätst, anstatt wirklich psychologisch fundiert recherchiert zu wissen, was du machst“. Runde 1 und 2 von Würfelwurf, Fanfare, Tafel, Fehler abgelehnt.
[B] = belegt, [A] = eigene Ableitung. Nichts davon ersetzt das Urteil an der Hörseite.

## Belege
- [B] Handlung (fallen, klappern) erkennt man am Zeitmuster, Material an der Klangverteilung; beide Merkmale wirken getrennt. Hjortkjær und McAdams 2016, JASA, https://www.mcgill.ca/mpcl/files/mpcl/hjortkjaer_2016_jasa.pdf
- [B] Fröhlich wirkt: Dur (mit Abstand am stärksten), schnell, hohe Lage, kurz angeschlagen; geprüft 1,2 bis 6 Töne/s, 46 Personen. Eerola, Friberg, Bresin 2013, https://pmc.ncbi.nlm.nih.gov/articles/PMC3726864
- [B] Einzelakkorde: konsonant wird als angenehm, dissonant als unangenehm bewertet (30 Personen). https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12605063/
- [B] Rauigkeit, Rauschen und höhere Tonlage steigern den Eindruck „Fehler“ (16 Personen, kleine Studie). http://eprints.gla.ac.uk/160589/7/160589.pdf
- [B, nur Kurzfassung gelesen] Absteigend/tief wird eher mit falsch, aufsteigend/hoch mit richtig verbunden, dort nur „möglicher Zusammenhang“. Cao u. a. 2023, https://link.springer.com/chapter/10.1007/978-3-031-44751-8_7
- [B] Abklingende (angeschlagene) Töne nerven weniger als gleichmäßig gehaltene und werden besser bemerkt. https://www.pubmed.gov/36658020/
- [B, Fanseiten] Glücksrad im Fernsehen: ein heller, hoher Einzelton je Buchstabe (dänische Fassung: hohes D). https://en.wikipedia.org/wiki/Lykkehjulet
- [B, Fachseite, keine Studie] ♭VI–♭VII–I gilt als typische Sieg-Kadenz in Spielen. https://guitarcomposerstoolbox.com/chord-progressions/mario-cadence/ – nur die Akkordfolge genutzt, eigene Melodie.

## Messung echter Holzwürfel (wurf-1, 2, 4; CC0) gegen Runde 2
| | echt | Runde 2 | Runde 3 |
|---|---|---|---|
| Energie 2–8 kHz | 40–52 % | 1 % | siehe `proben/klang/messen.py` |
| Abstände | 6–58 ms, unregelmäßig | 170 ms, gleichmäßig fallend | 6–110 ms, unregelmäßig |
| Pegel | späte Kontakte noch bis −1 dB | fällt glatt | späte Kontakte noch kräftig |

## Folgerungen [A]
- Würfel: dichte, unregelmäßige Kontakte, harte Ecken, Energie bis 8 kHz.
- Fanfare: rund 6 Töne/s, kurz angeschlagen, hohe Lage, Spannungsakkord und Auflösung (Runde 1/2: ein Akkord ohne Auflösung oder zu schnell).
- Tafel: höher (C6–D6), je Buchstabe gleiche Tonhöhe. Das Spiel erhöht derzeit je Buchstabe um 6 % (verstimmt gegen C-Dur) → beim Einbau ändern.
- Fehler: abwärts mit Reibung (Tritonus, kleine Sekunde), Grundton über 350 Hz, kurz. Terz abwärts (Runde 2) klingt wie ein Türgong.
