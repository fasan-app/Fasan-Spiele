# Stand Fasan Spiele

**22.12. (0.5.37):** Konfetti aus allen Spielen entfernt (Nutzer: „billig“), Funktion gelöscht. Glücksrad ohne Jubel, wenn der Computer löst; Buzzer je gewonnener Runde `erfolg`. Bis zur Auswahl des neuen Siegmoments (A48) bleibt beim Sieg nur Fanfare, Vibration und die markierte Gewinnlinie.

**22.12. (0.5.36):** Fanfare nur noch bei Sieg oder neuem Rekord (`meldeEnde`, `neuerRekord` in `ui/rueckmeldung.ts`; die allererste Partie zählt nicht als Rekord). Sonst Schlusston `signal`: Arcade, 2048, Blöcke, Messspiele, Tauziehen gegen den Computer, Niederlage/Unentschieden in Vier, Dame, Mühle, Sperrsteine, Glücksrad wenn der Computer löst. 2048: Fanfare auch beim Erreichen von 2048 (bisher stumm). Schlange: Rekord jetzt mit Fanfare statt Fehlerton. Zufallsrad: `erfolg`. Atemübung: Schlusston mit 40 % Lautstärke. Offen: Glücksrad wirft auch Konfetti, wenn der Computer löst; Buzzer spielt die Fanfare je gewonnener Runde.

**22.12. (0.5.35):** Klangfamilie vollständig (14 von 14 per Gehör gewählt): Fanfare = Harfenlauf in den Schlussakkord, Fehler = zwei gezupfte Geigentöne abwärts; beide mit echten Instrumenten (VSCO 2 CE, CC0; `proben/klang/runde4.py`). Alte Live-Synthese samt Hall aus `ui/klang.ts` entfernt. Neue Fanfare blendet eine noch laufende aus. Hinweis: Der Fehlerton liegt tief (rund 25 % der Energie über 350 Hz), auf dem Handy auf Hörbarkeit achten. Offen: iPhone; Fanfare auch bei Spielenden ohne Sieg (A47).

**22.12. (0.5.34):** Würfel klingt jetzt nach echter Holzwürfel-Aufnahme (Wuzzy, CC0): an 9 kräftigen Kontakten geschnitten, je sichtbarem Aufschlag ein Stück samt Nachklappern, damit Bild und Ton zusammenpassen; vorher Steinklang höher gestimmt. Ratewand: heller Einzelton D6, je Buchstabe gleich hoch (vorher je Buchstabe 3–6 % höher und damit verstimmt). Sperrstein setzen: Holz statt Tafelton. Offen: Fanfare und Fehler (drei Runden berechnet abgelehnt; Runde 4 mit echten Instrumenten aus VSCO 2 CE). Lehre: Bei Instrumenten echte Aufnahmen nehmen, nicht rechnen.

**22.12. (0.5.33):** Neue Klangfamilie (Nutzer 22.12.: alle 14 alten Töne „schlecht“; „Alle Töne müssen übergeordnet eine Familie bilden“). Leitklang: Buchenholz, Leder, Marimba, Vibrafon, C-Dur. Klänge vorab berechnet (`proben/klang/synth.py`: Platten- und Stabmoden, Kontaktzeit, Nachprellen, kleiner Raum), per Gehör vom Nutzer gewählt (Rad C, sonst A), als 35 kleine Dateien in `ui/proben-klang`, am alten Hall vorbei. Eingebaut: Rad (Klack, Lauf), Stein, Schlagen, Karte, Klick, Knopf, Klapper, dran, Erfolg, Signal, Einzeltöne (Marimba). Offen, noch alter Klang: Fanfare, Ratewand-Tafel, Fehler; dazu Würfelwurf (Rezept `wuerfel` nutzt derzeit kein Spiel, der 3D-Würfel spielt je Aufschlag `holz`). Messung `proben/klangweg.py` (Chromium): Rad-Spitze höchstens 0,92 (keine Übersteuerung), Tipp bis Ton 0–1 ms, allererster Tipp rund 100–130 ms (Dekodieren). iPhone ungeprüft. Lehre: Klang nie nach Messwerten für gut erklären, der Nutzer wählt an der Hörseite.

**21.12. (0.5.32):** Protokoll kam abgeschnitten an (Nutzer 21.12.: „Protokoll von heute geschickt, wieso stand es nicht drin?“). Ursache: Kopie war älteste Zeile zuerst, 600 Zeilen über mehrere Tage, Zeiten in UTC; die Chat-App schneidet Einfügungen bei rund 20 000 Zeichen ab (beide Anhänge vom 20. und 21.12. genau 20 023 Bytes, letzte Zeile mitten im Wort). So fiel immer das Neueste weg. Ich habe den Schnitt nicht bemerkt und am 20.12. aus dem alten Teil Schlüsse gezogen. Jetzt: neueste Zeile zuerst, Ortszeit, Kopfzeile mit Version und Commit, Kopie höchstens 18 000 Zeichen (ganze Zeilen); neuer Knopf „Als Datei“ lädt das ganze Protokoll ungekürzt. Test in `tests/protokoll.test.ts`. Arbeitsregel ergänzt (CLAUDE.md): Anhänge erst auf Vollständigkeit prüfen.

**21.12. (0.5.31):** Glücksrad/Zufallsrad – falsches Feld gezählt (Nutzer 21.12.: „landete grafisch 2 mal auf Aussetzen, das andere Feld wurde gezählt“). Ursache: Das Feld kam aus dem Radwinkel unter der Achse. Bleibt das Rad an einem Grenzzapfen stehen, ist die Zunge aber zur Seite gebogen und zeigt ins Nachbarfeld; in 17 % aller Drehungen (524 von 3000) wich das gezählte vom gezeigten Feld ab. Jetzt zählt `Zunge.feld`: Liegt ein Grenzzapfen an der Zunge, entscheidet seine Seite (auch wenn die Spitze gerade auf ihm liegt), sonst die Lage der Spitze. Unabhängiger Test: 1500 Drehungen, bei jedem Stopp am Grenzzapfen muss das gezählte Feld auf der Seite der Spitze liegen.

**21.12. (0.5.30):** Glücksrad-Klang nach dem echten Vorgang (Nutzer 21.12.: „Sound immer noch schlecht“): Klack = kurzer Rauschstoß regt drei breite Eigenschwingungen von Blatt und Holzzapfen an (≈1,1/2,4/4,3 kHz, niedrige Güte), dazu Stoß in den schweren Radkörper (≈130 Hz) und leiser Nachschlag nach 7–9 ms; vorher Sinusmischung. Neu: Laufgeräusch (`radLauf`): Lagerbrummen und Luftrauschen, lauter mit der Drehzahl, leicht schwankend je Umdrehung; beim Drehen, Ziehen und in der Wiedergabe. Messung offline (Chromium): Klack-Spitze 0,7, Brummen RMS 0,058 bei 3000 °/s, 0,004 bei 300 °/s; höchstens 8 Quellen gleichzeitig. Ton-Wiederbelebung: ein frischer Kontext, der noch nie lief, wird nicht mehr nach 400 ms verworfen (konnte auf dem Handy eine Schleife ohne Ton erzeugen); verworfen wird nur ein hängender, der schon lief, nach 1 s. Firefox headless hat keinen Audioausgang (auch eine leere Seite bleibt „suspended“) → Klang nur in Chromium messbar; Gehör-Urteil fehlt.

**21.12. (0.5.29):** Sperrsteine Stufe 5 = Stratege (`stratege.ts`, Nutzer 21.12.: „Logik hinter den Entscheidungen“): Ziel ist immer der Gegner mit dem kürzesten Weg; Sperrsteine auf dessen kürzesten Weg vor seiner Spitze, abgewertet, wenn ein Gegner sie mit dem nächsten Wurf nehmen kann, nie auf den eigenen Weg; Züge nach Fortschritt, Schaden beim Ziel-Gegner (Schlagen der Spitze, genommenen Stein gegen ihn setzen) und Beweglichkeit (bester Zug je Augenzahl). Jede Entscheidung mit Grund im Protokoll (`sperrsteine/ki`). Szenario-Tests `tests/sperrstratege.test.ts`. Turniere gegen den alten Meister: 2 Spieler 50 % (300 Partien), 3 Spieler 41 % statt 33 % (240), 4 Spieler 41 % statt 25 % (200).

**21.12. (0.5.28):** Prüftor verschärft (Nutzer 21.12.: „warum erst schlecht bauen“): E2E prüft jetzt, dass der Spielrahmen nie seitlich scrollt und dass Brett-/Radspiele (`PASSEN` in e2e/bedienung.spec.ts) auf 360 × 600 ohne Scrollen passen; CLAUDE.md Prüftor Punkte 6–12. Die neue Prüfung fand sofort Fehler: Glücksrad und Zufallsrad passten auf kleinen Handys nicht → kompakte Punktestände/Status/Tastenreihen unter 640 px Höhe, Zufallsrad-Fairnesshinweis klein unter dem Ergebnis. Proben sprechen Deutsch mit `FASAN_SPRACHE=de-DE`.

**21.12. (0.5.27):** Sperrsteine: Würfel von Hand werfen (Nutzer 21.12.) – liegt in deinem Zug vor deinem Haus, gedrückt halten hebt ihn (Schatten wächst), er folgt dem Finger und kippt in Zugrichtung, loslassen wirft ihn mit Richtung und Schwung des Fingers; Bahn beginnt genau in Lage und Höhe der Hand (`wurfBahn(…, hand)`, Test), endet auf den Augen aus dem gemeinsamen Zufall. Knopf „Würfeln“ bleibt. Probe `proben/wuerfelhand.py`.

**21.12. (0.5.26):** Nutzer 21.12.: Glücksrad wieder 3 Zapfen je Feld (TV), schweres Rad: Lagerreibung geschwindigkeitsabhängig (ZAEHIGKEIT 0.5) dominiert, Zunge leicht (FEDER 1.5) – zählt nur, wenn das Rad fast am Zapfen ausläuft (Zurückrollen ~1/40); OMEGA_MIN 480. Nahsicht oben, Rad unten (Bedienung unten). Sperrsteine: Knöpfe fielen ohne Vollbild aus dem Bild (Brett-Wrapper aus 0.5.20 gab dem Brett Höhe aus der Breite) → `.brettbox` absolut; Status schmal, feste Größe (Randstärke wechselte je Spieler → Springen). Probe `proben/passt.py <spiel>` (4 Handygrößen, Firefox).

**21.12. (0.5.25):** Tastatur (Nutzer: „durchweg eine Katastrophe“): `interactive-widget=resizes-content`, Spielrahmen behält seine Höhe (`--rahmen-h`), Blätter heben sich um den verdeckten Teil (`--tastatur`, `ui/tastatur.ts`); Probe `proben/tastatur.py` (Tafel bleibt stehen, Eingabe über Tastatur) – auf dem Handy zu bestätigen. Glücksrad: Wiederholung als Zeichen-Knopf (Zeile war zu breit, Tasten abgeschnitten). Sperrsteine: Lauftempo im Spielmenü (gemächlich/mittel/flott), Würfelknopf zeigt die Augen erst, wenn der Würfel liegt, wer dran ist: Status in Spielerfarbe mit dickem Rand, dicker Brettrand; wenn du dran bist pulsiert Status, Brettrand, Würfelknopf (Leuchten) bzw. ziehbare Figuren; Schlagen: Stoß vom Angreifer weg, dann im hohen Bogen heim, Aufprall mit Ton und Vibration. Offen: stärkerer Meister (Turniere bisher ohne Gewinn gegen den alten), echterer Würfel, Effekte-Entwürfe.

**20.12. (0.5.24):** Rad: Klack nur beim echten Abschnalzen (Zapfen unter der Spitze durch, Seite gewechselt), Lautstärke nach Biegung; Anlegen nur bei schnellem Rad als leises Tick; Zurückweichen still (vorher doppelter Ton bei langsamem Drehen). Rad sprang beim Stehenbleiben einmal (letzte Stützstelle nicht bei offset 1) – behoben, Probe `proben/radstopp.py`. Seitwärts scrollen: gedrehte Scheibe machte `.rahmen` breiter → `.rahmen { overflow-x: clip }`, Scheibe rund geschnitten; Suche über alle Seiten `proben/seitwaerts.py`.

**20.12. (0.5.23):** Glücksrad/Zufallsrad (`ui/rad`): Nutzer 20.12. „Zunge größer, zum Ende hin spannender langsamer“. Ein Zapfen je Feldgrenze wie im Fernsehen (`ZAPFEN = 1`, kleine Räder ~24 Zapfen), Zunge 24 lang und dicker, biegt bis 16. Bremsen jetzt vor allem durch feste Energie je Zapfen (FEDER 40) statt gleichmäßiger Reibung (TROCKEN 6): die letzten 5 Zapfen dauern 2–4 s, Rad kann am Zapfen hängen und zurückrollen. Schwung: Physik mindestens 750 °/s (2 Umdrehungen), Wisch gilt ab 400 °/s (`GESTE_MIN`).

**20.12. (0.5.22):** Ton weg (Nutzer-Protokoll: ab 19.12. 18:11 `audio=suspended, played=0`): Firefox/Android hielt den Audio-Kontext an, `resume()` hing. Jetzt `wecken()` in `ui/rueckmeldung.ts`: läuft er 400 ms nach resume nicht, wird er verworfen und bei der nächsten Berührung neu angelegt (Protokoll `audio/neu`, `audio/verworfen`); jede Berührung weckt. Auf dem Handy zu bestätigen. Zufallsrad nach Entwurf A auf dem gemeinsamen Rad `ui/rad/` (aus Glücksrad herausgelöst: `Rad.svelte` mit `RadFeld`, `physik.ts`), Zielfeld gleichverteilt per Krypto, `zielBahn` sucht passenden Schwung (Test), kleine Räder mit mehr Zapfen je Feld (`zapfenJe`). Probe `proben/zufallsrad.py`.

**19.12. (0.5.21):** Dame und Mühle: gleicher Fehler wie bei Sperrsteine behoben (Computer zog nach 450 ms, Mehrfachsprung dauerte bis 780 ms → Stein sprang); `brett/partie` wartet jetzt auf `belegtBis`. Steine werden gehoben und gesetzt statt zu gleiten (`brett/bewegung.ts herein`), geschlagene werden abgehoben, sobald der Springer über ihnen ist bzw. gelandet ist; Ton beim Aufsetzen statt beim Anheben. Probe `proben/brettlauf.py dame|muehle`. Nächster Kandidat A46: Zufallsrad (Svelte-Neuzeichnung je Bild, Kurven-Ausrollen statt Physik, Dreieck statt Zunge) – braucht Entwurf.

**19.12. (0.5.20):** Glücksrad: Zunge stößt jetzt geometrisch an die gezeichneten Zapfenkreise (Biegelinie mit Verkürzung, Zapfen kommen nur unter der angehobenen Spitze vorbei, vor/zurück spiegelgleich; Tests `kein Zapfen dringt ein`, `spiegelgleich`), Zeichnung nutzt dieselbe Geometrie (`GEO` in physik.ts). Beim eigenen Drehen voller Fokus aufs Rad (Tafel nur beim Computer sichtbar). Wiederholung der letzten Drehung wie bei Vier gewinnt (abspielen, Zapfen für Zapfen, Zeitlupe 1/8, Standbild, Video). Sperrsteine: Figuren hüpfen jedes Feld ab und werden nie mehr neu aufgebaut (Ursache des Überspringens: Computer würfelte, bevor die Figur ankam), Computer wartet bis Figur und Würfel ruhen; Würfel in 3D (`ui/Wuerfel3D.svelte`, Bahn `ui/wuerfelwurf.ts`, Ton je Aufschlag); Farben der Sperrsteine (Standard weiß) und Spielerfarben im Spielmenü. Proben: `proben/radwieder.py`, `proben/sperrbild.py`. Offen: dieselbe Qualitätsprüfung der Animationen für alle übrigen Spiele (A46).

**19.12. (0.5.19):** Glücksrad: Zunge und Zapfen physikalisch sauber (Zunge als gemeinsame Klasse `Zunge` für Bahn und Finger, Loslassen mit Ruhegeschwindigkeit, Schrittweite nie größer als der Zapfenweg, damit kein Zapfen übersprungen wird, 960 Hz), Rad überbrückt die Rechenzeit der Bahn beim Loslassen, Nahsicht mit Beschriftung des Feldes und Bewegungsunschärfe, Video der letzten Drehung wie bei Vier gewinnt (nur lokal gespeichert). Siehe docs/ANFORDERUNGEN.md A45. Auf dem Gerät prüfen: Greifgefühl (ohne echtes Handy nicht testbar).

**18.12. (0.5.18): Sicherheit Stufe 1** (A44, Spezifikation Split `docs/SICHERHEIT.md`): Konto-Ereignis versiegelt mit Schlüssel aus den Wörtern statt NIP-44 an sich selbst; altes eigenes Ereignis wird beim Abgleich ersetzt. Nächstes: Stufe 2 (MLS/Marmot mit `0x0020`) gemeinsam mit Split, Modul `fasan-sicherheit`.

**15.12. (0.5.17):** Glücksrad-Realismus nach Entwurf C gebaut (Finger-Dreh mit Schwung, dünne rote Zunge, Nahsicht, Rad im Spielfluss ohne Scrollen, ein Zapfenton, Täfelchen-Wackeln), siehe docs/ANFORDERUNGEN.md A43. Proben: `proben/radmass.py` (Höhen), `proben/radbild.py` (Fotos, Sprungwächter), `proben/radton.py` (Ton). Tonabbruch auf dem Handy weiter nicht bewiesen: bei Wiederholung Einstellungen → Protokoll → Kopieren.

## ÜBERGABE (07.12. 12:50) – zuerst lesen
- Live: 0.5.7 (4499acf), CI grün. Enthält Echtes-Spiel-Design Sperrsteine, getrennte Tonschalter, schnelle Bedien-Prüfung (A42, `npm run e2e:schnell`).
- Glücksrad-Ton: in 45 Runden keine Abnahme messbar (Chromium); Ursache vermutlich Gerät/Browser. Absicherung drin. Nutzer meldet, falls erneut.
- Buzzer: offen sind Obergrenze (Vorschlag 150 ms, weltweit 100 ms) und Signalgeber-Ausgleich (Vorschlag an). Oberfläche braucht erst einen Entwurf mit Freigabe.
- `auffaellig` → `kern/vertrauen`: NICHT anschließen ohne Entscheidung. Meldungen brauchen ein Beweis-Ereignis des Kontos, der Buzzer nutzt Raum-Schlüssel (Anonymität). Nur beweisbare Gründe (`vor-signal`, `unmoeglich`, `widerspruch`, `kein-aufdecken`) dürften Meldung werden, `statistik` und `unter-schranke` nur lokaler Hinweis.
- Nächste Punkte: Ranking über mehrere Relays mit Ausfallsicherung, Online-Glücksrad/Tauziehen, Computergegner für weitere Spiele, A35/A36.

## ÜBERGABE (07.12. 05:40) – älter

**Live:** 0.5.5 · 5627d19. **Lokal fertig, committet (674c9dc), NICHT gepusht** (Push wurde vom Berechtigungsprüfer abgelehnt, solange der Nutzer das Design nicht freigegeben hat): 0.5.6 mit Standard-Design „Echtes Spiel“ (Holzbrett, Kegel von oben, runde Sperrsteine, Patina je Teil), Ziehen von Figuren und Sperrstein (mit/ohne Bestätigung), Würfelflug mit Sprüngen, CC0-Aufnahmen (src/ui/proben-klang), getrennte Tonschalter (Alle/Klicks/Spiel/Inhalt), Ton-Härtung (28 Stimmen, Kontext wieder aufnehmen), Brettdesign-Auswahl in den Einstellungen. Geprüft: check 0 Fehler, vitest grün (Buzzer-Zeittest nur unter Last rot, allein grün), e2e 21/21.
**Fragen für morgen früh:** (1) Design „Echtes Spiel“ freigeben, damit gepusht wird? (2) Ton-Fehler Glücksrad: auf dem Handy nach 0.5.6 erneut prüfen, welches Gerät und welcher Browser? (3) Buzzer: Obergrenze und Signalgeber-Ausgleich (A29). (4) Quiz bleibt zurückgestellt. (5) 3D-Brett als weiteres Design: Aufwand hoch, ja oder später?
**Nächste Schritte nach Freigabe:** Push und Live-Prüfung, danach Online Glücksrad/Tauziehen, Buzzer-Oberfläche, Ranglisten-Relays mit Ausfallsicherung.

## ÜBERGABE (06.12. 06:45) – älter

**Live:** 0.5.3 · 5c54555 (CI grün, e2e 21/21). Seit 00:15 erledigt: CI-Rot behoben (Test Glücksrad online bediente die Extradreh-Phase nicht), Glücksrad Vokal 300 / keine Rundenprämie / Vorlage Sat.1 1991 mit Superspiel, Buzzer-Netzmodul `src/netz/buzzer.ts` (ohne Oberfläche), Quiz Thema Zufall 156 Fragen.
1. **Online Vier und Sperrsteine: erledigt (0.5.4 live).** Frühere Meldung „Brett online leer“ war ein Fehler der Probe (leerer Textabgriff, keine deutsche Sprache), nicht der App. Offen: Glücksrad (Rätsel nicht lesbar), Quiz, Tauziehen online; iPhone ungeprüft.
2. **Quiz (`agent-quiz` ist in main):** nur Zufall hat ≥150. Die anderen 12 Themen haben 8–48 Fragen (A22, Test `OFFEN`). Sehr tokenintensiv; Pakete je Thema, einzeln pushen.
3. **Buzzer:** Oberfläche und Anschluss von `auffaellig` an `kern/vertrauen` offen (A29); Nutzerentscheidungen: Obergrenze, Signalgeber-Ausgleich.
4. **Offen (unverändert):** Reaktion/Vertrauen an die Oberfläche; Meldung → Vertrauen; Zeugnis an Freunde weitergeben; Online-Glücksrad in `spiele/rangklassen.ts`; Foto des TV-Glücksrads vom Nutzer; echte Android/iOS-Messung; sprung/vsprung/bilderfolge für neue Seiten; Silbentrennung.
5. **Lehren:** Nie vier Agenten gleichzeitig (Limit, 2 Kerne): alle vier brachen am 5-h-Limit ab. Der volle `npm test` ist einmal rot gewesen (Buzzer-Runde, Sperrsteine) und danach 9× grün: vermutlich Zeitlimit unter Last, beobachten. e2e braucht ~17,5 min: nur im Vordergrund mit langem Zeitlimit oder per `&` und Warteschleife. Vor `git push` immer `git status` auf ungestagte/uncommittete Änderungen prüfen (Version war einmal nicht im Commit).
6. **Nutzerregeln:** unverändert (siehe unten und CLAUDE.md). Wochenlimit zu 70 % verbraucht (Stand 06.12. 04:39), Reset Freitag Abend: sparsam, eine Aufgabe nach der anderen.


## Fundament (seit 03.12., ohne Flutter)

- TypeScript 5.9, Svelte 5.60, Vite 8, Vitest 5; Abhängigkeiten fest. Laufzeit-Pakete: 22 MIT, 2 Apache-2.0, keine GPL.
  Start-Bundle ≈ 30 KB gzip (Flutter-Probe: 2,3 MB). Erstes Bild im Cloud-Chrome nach 0,13–0,18 s.
- `kern`: Zufall (Commit-Reveal, Strom, Chi-Quadrat-Tests), Zugkette (veraltet/Gabel/Lücke/fremd/nicht am Zug/regelwidrig; Tests für
  Gerät offline, Handy+PC gleichzeitig, Reihenfolge egal), Speicher (IndexedDB, Rückfall Arbeitsspeicher, dauerhaft erbeten),
  Messung (Bilanz nur je Gerät, Median).
- `konto`: NIP-06 wie Split, Testvektor aus nips/06.md grün.
- Gestaltung: Ruhe, Spieltisch (dunkel/Filz), Bauhaus; Hell/Dunkel/System; Akzent; weniger Bewegung; Ton (Web Audio, ambient) und
  Vibration (Chromium; iPhone-Umweg über Schalter-Element, ungeprüft ohne iPhone).
- Spiele (26, Welle 1 vollständig): Morsen (3 Stufen), Timing, Ziele antippen, Zahlentafel, Ton-Folge, Zwei zurück (2-Back), Einkaufsliste, Einmaleins, Kopfrechnen, Uhr lesen,
  Farben fluten, Farbblöcke, Schlange, Wort raten (Ballon statt Galgen, eigene Wortliste, Wort für andere), Reaktionszeit, Nur bei Grün, Wahlreaktion, Farbwort-Test, Zahlen merken, Leuchtfelder (alle mit Vortest/Training/
  Nachtest/Bilanz), Atem-Kreis, Lichter aus, 2048 (Stand über Neuladen), Minensuche (3 Größen, Fahne per langem Drücken/Rechtsklick/
  Schalter, Akkord), Schiebepuzzle (Zeit, Rekorde), **Vier in einer Reihe** (Computer Stufe 1–5 im Worker, Stufe 5 ≤ ~1 s je
  Zug; zu zweit an einem Gerät; Partie über Neuladen erhalten).
- Gefunden und behoben im Browser-Test: Svelte-Zustandsobjekte ließen sich nicht in IndexedDB speichern (Test `speicher.test.ts`).
- Startseite: Weiterspielen (Vier, 2048), Statistik (Training mit Bilanz, Rätsel-Rekorde, Vier je Stufe, Atem-Minuten).
- Offline: eigenes Dienst-Skript, legt alle Dateien der Version ab; neue Version wartet, „Jetzt neu laden“ nur auf der Startseite.
- Schriften Inter (Spieltisch) und IBM Plex Sans (Bauhaus) mitgeliefert (OFL, @fontsource), nichts von fremden Servern.
- CI: Typprüfung, 32 Unit-Tests, Bau, Bedien-Prüfung im Browser (jeder Bildschirm × 3 Stile × hell/dunkel × Handy/Desktop: keine Fehler,
  nichts ragt heraus, Ziele ≥ 40 px, jeder Knopf benannt), Offline-Prüfung aller Spiele.
- 03.12. abends: Drei Stunden lang ging nichts live, weil die neue Browser-Prüfung in der CI scheiterte (Vorschau-Server hörte im
  Runner auf IPv6-localhost, Test wartete auf 127.0.0.1). Behoben mit `--host 127.0.0.1`; seit 0e2ee2e wieder live. Lehre: nach
  jedem Push prüfen, ob die Seite den neuen Stand zeigt (Vergleich `assets/index-*.js` mit `dist/`), weil diese Sitzung die
  Actions von fasan-app/Fasan-Spiele nicht lesen kann.
- 04.12. (Rückmeldung Nutzer): Ton-Folge (Töne vorgemacht stumm, weil Ton erst nach Geste erlaubt – jetzt beim Start geweckt, gleiche
  Hüllkurve), Minensuche (Android löst beim langen Drücken zusätzlich contextmenu aus → Fahne schaltete zurück; jetzt zählt contextmenu nur
  für Maus), Vier (Fallen mit Schwerkraft und gedämpftem Rückprall, Ton beim Aufprall; Computer wartet bis der Stein liegt, überlegt
  menschlich 0,35–1,6 s, Stein gleitet über die Spalte; wer beginnt wählbar), Schlange neu (gleitet zwischen Takten, Wischen wirkt
  sofort, Tempo/Rand/Größe), Anleitung „So geht's“ für alle 26 Spiele (beim ersten Öffnen von selbst), Farbblöcke nach Art von Swell
  Foop (6×5/15×10/20×15, 3–5 Farben, Formen, Blöcke fallen sichtbar), Stufen/Größen für Lichter aus, Schiebepuzzle, Farben fluten,
  Zahlentafel, Zwei zurück (1–3).
- Entwürfe nötig (Gestaltung, erst nach Freigabe bauen): Startseite (Favoriten, eigene Reihenfolge, zuletzt gespielt, Apple-artig
  ruhig) und Einstellungsmenü nach dem Vorbild von Split.
- Offen (nächste Schritte): Konto-Oberfläche (12 Wörter, Übernahme aus Split per QR, Passkey optional), Raum/Einladung über Nostr mit
  Zugkette (Vier in einer Reihe als erstes Mehrspieler-Spiel), Profile, Sicherungsdatei Export/Import, Welle 2.

- 05.12. Netz-Grundlage ohne Oberfläche (Zweig nacht/netz, docs/NETZ.md): Nostr-Client (NIP-01, mehrere Relays, Wiederverbinden),
  NIP-44 v2 (offizielle Testvektoren grün), Raum-Format wie Split, Konto (12 Wörter, Name, Farbe, verschlüsselte Ablage,
  Konto-Ereignis je Gerät), Einladungslink, Online-Partie für jedes Spiel (Zugkette, Gabeln deterministisch, Commit-Reveal,
  Neuladen, Nachreichen). Getestet nur gegen lokales Relay. Raumereignisse als kind 4078 (nicht 78: NIP-78 legt Relays nahe, 78/30078 nur dem Verfasser
  auszuliefern; Split mit 30078 ist davon ebenso betroffen), Anwesenheit 20078; Verhalten echter Relays ungeprüft. Glücksrad online
  mit gemeinsamem Zufall fürs Rad (Rätsel für Mitspieler noch lesbar). Raumliste im Tresor, Dienst für die Oberfläche (netz/dienst.ts).

## Phase 0: Machbarkeit (begonnen 03.12.)

Ziel: fünf Versuche, die die Architektur kippen könnten, bevor das Fundament gebaut wird. Dokumente: Spielauswahl, Kritische Prüfung
(https://claude.ai/artifact/81wqHWYVVCQgZ7phwxQ8Z9), Funktionen und Ideen 2027 (https://claude.ai/artifact/NZwFoYELqtzMAb1Gkn52W8).

### Ergebnisse in der Cloud (03.12., Linux, Chrome 158 headless, ohne Grafikkarte)

1. **Ladezeit Flutter Web** (leere Probe-App mit Material, gzip wie GitHub Pages):
   - Wasm-Weg (Chromium): 2,3 MB übertragen. Erstes Bild 0,3 s ungebremst; **3,0 s** bei 10 Mbit/s, 100 ms Latenz, 4-fach gebremster CPU.
   - JavaScript-Weg (CanvasKit, wie Safari): 2,8 MB in Chrome (Chromium-CanvasKit), **3,7 s** gebremst. Safari lädt das volle CanvasKit
     (2,8 MB gz statt 2,0 MB), also mehr [Guessing: ~4 s+ beim ersten Besuch auf dem iPhone, ungemessen].
   - Folge: 3-s-Ziel beim allerersten Start nur auf Chromium knapp; HTML-Startbild vor Flutter nötig, Wiederkehr aus dem Cache.
2. **Probe-Brett** (Vier in einer Reihe, fallende Steine, `?auto=1` startet den Test): 60 Bilder/s ohne Ausreißer in Ruhe, einzeln und dicht.
   Nur Software-Zeichnen in der Cloud – **aussagelos für Handys**. Messung auf dem Samsung steht aus.
3. **Karten mischen** (`proben/mischen.js`, ElGamal auf ristretto255 mit @noble/curves 2.4.0, MIT): je Spieler mischen und neu
   maskieren 52 Karten 21–58 ms; 5 Karten je Spieler austeilen mit geprüften Anteilen aller: 4 Spieler 178–435 ms, 6 Spieler 416–947 ms
   (die Probe rechnet alle Spieler auf einem Gerät; echt teilt sich die Arbeit). **Fehlt:** Beweis für korrektes Mischen (Bayer-Groth).
   Dessen Kosten sind nicht gemessen [Guessing: ein Mehrfaches des Mischens].
4. **Tisch ohne Internet** (`proben/kopplung.js`): Zwei getrennte Chrome-Instanzen verbinden sich per WebRTC ohne jeden Server,
   Code 125 Zeichen (passt in einen kleinen QR-Code), Antwortzeit 0,2 ms lokal. Kandidaten sind `.local`-Namen (mDNS). **Offen:** ob
   mDNS im Handy-Hotspot auflöst; dafür die Prüfseite auf zwei Handys.
5. **Passkey mit PRF** (`proben/passkey.js`): Mit virtuellem Authenticator in Chrome klappt Anlegen, PRF, Ver- und Entschlüsseln des
   Kontoschlüssels (Hülle 84 Zeichen). **Offen:** echte Geräte (Samsung mit Google-Passwortmanager, Firefox ab 149, iPhone ab iOS 18.4).

### Firefox 155 und WebKit (Playwright, Linux, ohne Grafikkarte)

- Probe-Brett läuft in beiden ohne Seitenfehler über den JavaScript-Weg (kein Wasm): erstes Bild Firefox 1,0 s, WebKit 0,7 s
  (ungebremst, lokal); 60 Bilder/s ohne Ausreißer – wieder nur Software-Zeichnen.
- Mischen: Firefox 59–69 ms je Spieler, austeilen 4 Spieler 494 ms; WebKit 25–42 ms, austeilen 181 ms. Firefox ist bei Kurvenrechnung
  rund 2–3-mal langsamer als Chrome und WebKit.

### Samsung, Firefox 160 Android (Nutzer, 03.12. 20:54)

- **Start 9,1 s** bis zum ersten Bild (JavaScript-Weg, vermutlich erster Besuch mit Download; warmer Start noch zu messen).
- Bilder: Ruhe 103/s (Bildschirm 120 Hz), unter Animation fest **60/s**, p95 16,7 ms, keine Ausreißer. Wie in Split: Firefox fällt
  bei Last von 120 auf 60 Hz. Flüssig, aber nicht 120.
- Mischen: 79–86 ms je Spieler; austeilen 5 Karten, alle Anteile auf einem Gerät gerechnet: 2 Spieler 153 ms, 4 Spieler 647 ms,
  6 Spieler 1426 ms. Multiplikation 0,44 ms. Machbar; austeilen muss auf die Geräte verteilt und vorab gerechnet werden.
- **Passkey: kein PRF.** WebAuthn ja, Firefox meldet PRF-Fähigkeit, aber der angelegte Passkey liefert kein PRF. Offen, ob es am
  Browser oder am Passwortmanager liegt (Gegenprobe in Chrome auf demselben Handy).
- Bug behoben: `dartStartMs` wurde erst beim Bericht gelesen (Dart-Top-Level ist faul), jetzt in `main`.
- Neu: `?wasm=1` erlaubt den Wasm-Weg in Firefox und Safari (Flutter 3.47 hat ihn dort aus). Im Cloud-Firefox ohne WebGL bleibt
  es beim JavaScript-Weg; auf echten Geräten zu prüfen.

### Samsung, Firefox 160, Gegenproben (Nutzer 21:07–21:09)

- Zweiter Start, JavaScript-Weg: **5,8 s** bis zum ersten Bild, Dart startet erst bei 5,7 s. Fast alles ist Laden und Übersetzen
  von CanvasKit und main.dart.js auf dem Gerät, nicht das Netz [Likely].
- `?wasm=1` (Wasm-Weg in Firefox): Start 4,2 s, aber nur **30–36 Bilder/s**, p95 bis 50 ms. In Firefox unbrauchbar.
- Passkey wieder in Firefox: kein PRF. Passwortmanager ist **Bitwarden (selbst gehostet)**. Vermutung: Bitwarden liefert kein PRF
  [Likely]. Folge: Passkey nur als Bequemlichkeit, nie als einziger Weg; 12 Wörter und QR-Übernahme bleiben Pflicht.
- Neu: `proben/brett.html` = dasselbe Brett ohne Flutter (Canvas 2D). Cloud: erstes Bild Chromium 0,08 s, Firefox 0,25 s,
  WebKit 0,57 s, 60 Bilder/s. Auf dem Samsung zu messen, als Entscheidungsgrundlage Flutter oder nicht.

### Entscheidungsmessung Flutter oder nicht (Nutzer 21:17–21:18, Samsung)

| Brett | Browser | Erstes Bild | Bilder/s unter Animation |
| --- | --- | --- | --- |
| Flutter, JS-Weg | Firefox 160 | 9,1 s erster Besuch, 5,8 s zweiter | 60 |
| Flutter, Wasm erzwungen | Firefox 160 | 4,2 s | 30–36 |
| Flutter, Wasm (Standard) | Chrome 158 | 3,2 s erster Besuch | 60 |
| **Ohne Flutter (Canvas 2D)** | Firefox 160 | **0,7 s erster Besuch** | 60 |

Bildrate unter Last ist in beiden Browsern bei 60 gedeckelt, mit und ohne Flutter (Browser, nicht App). Der Unterschied liegt
fast nur im Start: ohne Flutter 8- bis 13-mal schneller in Firefox. Entscheidung beim Nutzer (Abkehr von „Flutter wie Split“).

### Für echte Geräte

- Probe-Brett: `https://<pages>/Fasan-Spiele/` → „Leistungstest starten“ → „Bericht kopieren“.
- Prüfseite: `https://<pages>/Fasan-Spiele/proben/` → Mischen, Tisch ohne Internet (zwei Geräte), Passkey → „Bericht kopieren“.

### Offen

- Repo ist nach `fasan-app/Fasan-Spiele` umgezogen (03.12.). Diese Sitzung hatte es noch unter CUK999 angehängt; neue Sitzungen hängen `fasan-app/Fasan-Spiele` an.
- GitHub Pages einschalten (Quelle „GitHub Actions“), falls die Sitzung es nicht kann.
- Firefox und WebKit lokal (Playwright-Browser) für Zeichen- und Ladetests.
- Bayer-Groth-Mischbeweis messen oder Alternative wählen.

## 04.12. früh, Quiz-Ausbau
- 72 Fragen (vorher 42), neues Thema „Umwelt und Klima“. Neu: ältere Skandale mit Folgen (Flick, Kohl-Spenden, Guttenberg, Wulff-Freispruch), Wort gehalten? (Bertelsmann-Bilanzen GroKo/Ampel, Mehrwertsteuer 2007, Atom-Kehrtwende 2010/11, Grüne und Kosovo 1999), Gegenfinanzierung (ZEW 2025), Parteistrafen seit 2017, Gericht verneint Vorwurf (Gröner/CDU).
- Antworten werden je Runde gemischt. Test: richtige Antwort höchstens 1,3-mal so lang wie die längste falsche (vorher verriet in 55 von 72 Fragen die Länge die Lösung).
- Themenwahl: erster Tipp wählt nur dieses Thema, „Alle wählen“ setzt zurück.
- Politik-Test lässt jetzt auch Forschungsinstitute und Studien als Beleg zu.
- Offen: Koalitionstracker-Quelle durch FragDenStaat-Original ersetzen; Linke-Fall mit Primärquelle; Zahlenantworten aufsteigend statt gemischt anzeigen; Spieltitel auf dem Handy abgeschnitten („Wis…“).

## 04.12. nachts (Version 0.4.0)

- Startseite nach V3 (freigegeben, ohne Suche): Favoriten, eigene Reihenfolge (Ziehen oder Pfeile), zuletzt gespielt, Filter, Miniaturen je Spiel.
- Version und „Auf Updates prüfen“ unten auf der Startseite. Version = package.json + Commit.
- Browserleiste: Im Spiel scrollt die Seite nie (fester Rahmen, overscroll-behavior none, touch-action none auf Spielflächen). Vollbild-Knopf auf Android, PC, iPad (MDN: iPhone kann kein Vollbild); iPhone-Tipp „Zum Home-Bildschirm“. Auf echtem iPhone ungeprüft.
- Neu: Bühne (Musik, 4 Instrumente, 8 gemeinfreie Lieder), 6 Arcade-Spiele, Tauziehen, Heiße Kartoffel. Timing mit 5 Zielzeiten.
- Animierte Anleitung: Finger auf der Miniatur macht die Bedienung vor. Noch keine echten Spielszenen.
- Offen, wartet auf Freigabe: Entwürfe Freunde/Chat/Herausforderung/Wettbewerb (Leinwand, Reihe „Neu 04.12. · Freunde …“), Einstellungen E1/E2.
- Nächste Spiele laut Spielauswahl-Doc: Blitzrunde, Froschweg, Felsbrocken, Kegeln, Scherenschnitt.

## 04.12. früh

- Vier: Stufe wählen, dann „Partie starten“. Stein halten, schweben (Spalte leuchtet), loslassen = fallen. Computerstein erscheint über deiner Spalte, wandert beim Überlegen. Trainer mit Hinweisen je Lage. Wiederholung Zug für Zug, Standbild, Video.
- Arcade: Wiederholung aus gespeicherten Eingaben (letzte 5 Partien je Spiel), Standbild (PNG/Teilen-Menü), Video (MP4 oder WebM per MediaRecorder, ohne Ton).
- Effekte: Konfetti, Rütteln, Treffer-Stopp, View Transitions, Knöpfe mit Tiefe; alles aus bei „weniger Bewegung“.
- Neu: Glücksrad (Krypto-Zufall), Raumblick (Figuren drehen, Ansichten erkennen; angelehnt an TMS-Aufgaben), Wissensquiz (12 belegte Fragen, Sicherheit + Kalibrierung).
- Offen: Wiederholung für die übrigen Spiele (DOM-Spiele brauchen je eine Aufzeichnung), Trainer für weitere Spiele, Quiz-Inhalte ausbauen (jede Frage mit gelesener Quelle), Optik der älteren Spiele.

## 04.12. abends (Vorschaltseite V1/V2)

- Nutzer gibt 18:49 V1 und V2 frei. Gebaut: Spielrahmen mit „‹ Spiele“ (Wort statt nur Symbol), Anleitung ganzseitig (V1, „Verstanden, los geht’s“),
  Vorschaltseite für alle 39 Spiele. Messspiele (16) über ui/Messspiel, Arcade (6) über ArcadeRahmen, 16 Spiele einzeln umgebaut, Zufallsrad nutzt die
  Vorschaltseite des Rahmens. Einstellungen, die im Spiel oben standen (Lichter, Fluten, Schiebe, Minen, Blöcke), stehen jetzt dort; im Spiel „Einstellungen“.
- Dabei gefunden und behoben: Texte mit Werten ohne Platzhalter (Atem-Takt, Blöcke-Farben, Zahlen-Ziffern zeigten nur „Takt“/„Farben“), feste
  Attribut-Texte („Feld 3“, „Zeichen 2“, „erwartet“, „3 Leben“). Zwei neue Tests verhindern beide Fehlerklassen.
- Offen: Vorführungen (Animation) überarbeiten (A12); Chat-Platz; Einstellungen je Spiel merken, wo noch nicht (Raumblick, Messspiele).

## 04.12. nachmittags (Startseite S1)

- Nutzer wählt 16:39 Entwurf S1 „Regale“. Gebaut: `Hauptrahmen` (Kopf angeheftet, deckend; Reiter unten, ab 840 px oben; Ausblenden unten),
  `Regal` (waagerecht, Maske am Rand), `Sammlung` (#/sammlung/<name>, Liste mit Stern), `Suche` (#/suche), `Bald` (Freunde, Ranglisten).
  Daten der Startseite werden vor dem ersten Zeichnen geladen (nichts rutscht nach). Eigene Reihenfolge per Ziehen entfällt.
- Geprüft: Bildschirmfotos 390 px in Ruhe/Spieltisch/Bauhaus, hell/dunkel, Menü, Sammlung, Suche, Freunde, Desktop 1280, Pseudosprache 320 px
  (kein Überlauf); e2e mit den neuen Wegen. Nicht geprüft: echtes iPhone, Leistung auf altem Android.
- Offen: Vorschaltseite V1/V2 wartet auf Freigabe; danach „‹ Spiele“ mit Wort im Spielrahmen zurück.

## 04.12. mittags (Fundament)
- Quiz nach Quizduell (6 × 3, Themen mit Häkchen, Blatt mit Erklärung, Zeitdruck und Sicherheit wählbar), alle 72 Fragen allein verständlich mit 4 glaubwürdigen Antworten (Tests). Fragen nach Thema in `src/spiele/quiz/daten/`.
- Glücksrad wie im Fernsehen (Regeln rein und getestet, 1000 Partien Computer gegen Computer, 160 Rätsel). Altes Rad: „Zufallsrad“.
- Sprachdateien wie Split: `src/texte/` (de Leitsprache, en Gerüst, Pseudosprache), 751 Schlüssel, kein Text mehr im Code (Test). Sprache folgt Gerät oder Einstellung (nur fertige Sprachen).
- Recherche `docs/recherche/2026-12-04-navigation-scrollen-sprachen.md`, Register `docs/ANFORDERUNGEN.md`.
- **Wartet auf Freigabe:** Entwürfe Startseite S1/S2/S3 und Vorschaltseite V1/V2 (https://claude.ai/artifact/PGPkqDHyCPg8T1fzeLZvj2); ältere Entwürfe Freunde/Einstellungen.
- **Offen (Reihenfolge):** 1. Freigegebene Entwürfe bauen (Kopfleiste, Reiter unten, Vorschaltseite, ruhige Anleitung, Ausblend-Maske). 2. Sprungprüfung für alle Spiele (A4). 3. Mehr Quizfragen mit gelesenen Quellen, Lexikon-Quellen ersetzen, Koalitionstracker-Original. 4. Englisch übersetzen; Inhalte je Sprache. 5. Schriften latin-ext. 6. Rest aus den Abschnitten oben.
- Fehler von mir: Spielrahmen-Knöpfe zu reinen Symbolen gemacht (verstößt gegen Split 1.6); wird mit der Vorschaltseite zurückgenommen.

## 05.12. Regelwahl (Zweig agent-regelwahl)

- `ui/Regelwahl.svelte` + `ui/regelwahl.ts` + `ui/RegelAnzeige.svelte`: generisch über `Varianten` (A31). Neues Spiel: `VARIANTEN` angeben, Texte `<id>.regel.vorlage|feld|wert.*` in `de.ts` (Test `tests/regelwahl.test.ts` meldet fehlende), in der Vorschaltseite `<Regelwahl>` einbauen, nach Partieende `buchen()`.
- Glücksrad: alle Phasen bedienbar (Blatt `.zb`), Wertung, Stand je Klasse. Dame: Regelwahl über den Brett-Rahmen, Wertung.
- Beitritt: `RegelAnzeige` ist vorbereitet, aber es gibt noch keinen Beitrittsweg in der Oberfläche; einbauen, sobald Einladungen/Räume sichtbar sind.
- Nicht geprüft: echtes Android/iOS, Leistung; `.zb` nutzt wie die bestehenden Blätter `position: fixed` (Seite scrollt im Spiel nie, Firefox-Adressleiste springt deshalb nicht; auf echtem Firefox-Android ungesehen).

## 05.12. Netz-Oberfläche (Branch agent-netzui, nicht gepusht)

- Neu: `src/app/netz/` (Profil, ProfilForm, Woerter, Lobby, Verbindung, OnlineWahl, Beitreten, OnlineSeite, netz.svelte.ts), `netz/sicht.ts` (Raum-Sicht ohne Svelte), `netz/relays.ts`, Online-Zweig in `spiele/brett/partie.svelte.ts` und `Rahmen.svelte` (Mühle und Dame teilen ihn). Wege `#/profil`, `#/raum/<Code>`, `#/online/<Raum>`; Profil im Kontomenü. Code der Online-Wege lädt erst bei Gebrauch (Start-Bundle kleiner, nicht größer).
- Kleine Kernänderungen: Relay meldet Zustandswechsel, Partie meldet Verbindung und `letzterZug`, Dienst: `basis`, `imHintergrund`, `relaysSetzen`; Anwesenheit: neue Person bekommt einen Gruß zurück (vorher „nicht da“ bis 15 s).
- Geprüft: `npm run check` 0 Fehler, alle Vitest-Tests, Browser (`proben/netz.py`) in Chromium und Firefox hell/dunkel: Profil, 12 Wörter, Einladung, Lobby, 6 Züge abwechselnd, Relay stoppen (Status, Zugsperre) und wieder starten, Neuladen mitten in der Partie. Verbindungen nur zu 127.0.0.1 (im Skript geprüft).
- Nicht geprüft: `npm run e2e` (laut Auftrag nicht ausgeführt), echte Handys, iOS, echte Relays, Sprung- und Scrollproben (`sprung.py`, `vsprung.py`) für die neuen Seiten, Pseudosprache für die neuen Texte, Leistung.

## 05.12. Freundesystem (Branch agent-freunde, nicht gepusht)

- Kern `src/freunde/`: Umschlag 7480 (Wegwerf-Absender, p-Tag, Zeit bis 2 h gestreut) → Siegel 7481 (vom Absender signiert, NIP-44) → Rumpf (anfrage, annahme, zurueck, ende, nachricht, reaktion, einladung, gesehen). `stand.ts` Zustandsautomat (Zustimmung beider, still verwerfen, Rate-Limits), `dienst.ts` (Relays aus `netz/relays.ts`, Warteschlange ohne Verbindung, Tresor `freunde`), `meldung.ts` (lokales Meldeobjekt, Beweis = Siegel + Paarschlüssel; passt zu `kern/vertrauen/ereignisse.ts meldung()`, nicht angeschlossen), `code.ts` (Freundeslink `#/freund/<Code>`), `text.ts` (Säubern, Trojan Source).
- Oberfläche `src/app/freunde/`: `#/freunde` (Einladungen, Anfragen, Liste, Hinzufügen, Warten, Blockliste), `#/freunde/chat/<Schlüssel>`, `#/freunde/spielen/<Schlüssel>`, `#/freunde/block`, `#/freund/<Code>`. Plakette am Reiter, Eintrag im Kontomenü und auf der Startseite, „Als Freund anfragen“ in der Lobby (Konto aus der bestätigten Raum-Begrüßung, `Teilnehmer.konto`). Texte `freunde.*` am Ende von `de.ts`.
- Geprüft: `tests/freunde.test.ts` (28 Tests, lokales Relay), `npm run check` 0 Fehler, Browser `proben/freunde.py` Chromium hell und Firefox dunkel (393×851, zwei Kontexte, lokales Relay 7788).
- Nicht geprüft: Sprung-/Scrollproben, Pseudosprache, `npm run e2e`, echte Geräte, echte Relays, mehrere Geräte desselben Kontos (Freundesliste liegt nur lokal).

## 05.12. Stabilität (Branch agent-stabil, nicht gepusht)

- Prüftor-Lauf über ALLE Wege in Chromium und Firefox (hell/dunkel, 393×851): `proben/wege.py` (Seitenfehler, Nachrutschen je Bild, Überlauf, `fixed` unten, Maske/Unschärfe, Vollbild-Knopf, Ziele < 40, Schrift < 14, Abstände), `proben/sprung.py`, `proben/vsprung.py`, `proben/bilderfolge.py` (alle mit `FASAN_BROWSER`, gemeinsame Hilfen `proben/lib.py`, Server `proben/gzserve.py`), `proben/dame-kontrast.py`, `proben/neuladen.py`.
- Blätter: `ui/Blatt.svelte` (Quiz, Glücksrad ×3) ohne `fixed`: zieht in `.blattplatz` des Spielrahmens um (sticky, Höhe 0). Geschlossen nur `visibility`/`opacity` (kein `transform`-Wegschieben: das machte den Rahmen scrollbar).
- Entfernt: `backdrop-filter` (Arcade-Steuerung). Keine `mask-image`, keine Scroll-Listener.
- Schrift unter 14 px angehoben (Reiter, Quiz, Glücksrad, Bühne, Statistik, Vorführung, Wörter). Abstände: Regal 8 px, Profil, Bühne, Vier. Bühne-Regler ≥ 40 px.
- Dame dunkel: bespielte Felder jetzt dunkler als leere (`light-dark`), in allen Stilen geprüft.
- Vollbild-Knopf auch auf „Raum nicht gefunden“. Anleitung beim ersten Öffnen ohne zweite Einblendung. Online-Ansicht der Vorschaltseite vorab gelesen (kein zweifacher Sprung von „Dein Stand“).
- IndexedDB: Zugriffe während des Verlassens der Seite enden still (Firefox „Navigated away from page“); in Playwright nicht reproduzierbar, Absicherung nach Gecko-Verhalten.
- Offen: „Online“ in Mühle/Dame blendet Stärke/Wer beginnt aus und verschiebt „Dein Stand“ einmal (Entwurfsfrage); Vorschaltseiten Dame/Glücksrad/Sperrsteine/Vier länger als der Bildschirm (Spielen bleibt sticky); Firefox-Video zeigt Leerbilder (Aufnahme, nicht belegt als Fehler); echtes Firefox-Android, iOS, `npm run e2e` nicht geprüft; iPhone-Sicherheitsabstand unten beim Blatt ungeprüft.

## 05.12. Ranglisten-Fundament (Branch agent-rangliste, nicht gepusht)

- Neu: `kern/rangliste/` (zeugnis, rating, sicht), `netz/zeugnis.ts` (Umschläge, öffentlich nur mit Einwilligung, Ersatz-Relays, Abgleich), `Stand.kette` (Zugketten-Hash), `Daten.partien` im Vertrauensmodul (Zeugnisse als Kanten), `NetzDienst.partie(tag, regeln, varianten)` signiert am Partieende selbst, `spiele/rangklassen.ts` (welche Spiele und Klassen), Oberfläche `app/Rangliste.svelte` (Reiter Ranglisten und `#/ranglisten/<spiel>/<klasse>`), `ui/RangBlock.svelte` (Vorschaltseite Mühle/Dame), Statistik „Online-Wertung“, Einstellung „Ergebnisse öffentlich teilen“. Texte `rang.*` am Ende von `de.ts`.
- Geprüft: `npm run check` 0 Fehler, Vitest (Zeugnis, Wertung, Massenkonten, Netz mit lokalen Relays inkl. ganzer Mühle-Partie), Browser `proben/rang.py` (Chromium und Firefox, 393×851, hell/dunkel, nur 127.0.0.1) mit Bildschirmfotos. Nicht geprüft: `npm run e2e`, Sprung- und Scrollproben, echte Relays, echte Geräte, Leistung.
- Beim Prüfen gefunden und behoben: Eingangszeit machte beim Nachladen alles zu „heute“; Nullzugriff (TDZ) in `leseRunde`; Start-Bundle zog über Statistik den Netzcode mit (jetzt dynamisch geladen).
- Offen: siehe `docs/recherche/ranglisten.md` (Eingangszeit, Ersatzzeugnis, Relay-Liste, Weitergabe an Freunde, Glücksrad online, Sprung-/Scrollproben).

## Übergabe 07.12. 19:50 (0.5.13)
- Buzzer spielbar (online, 2–8): Fläche nach Entwurf A (`ui/BuzzerFlaeche.svelte`), Rahmen-Regeln `spiele/buzzer/regeln.ts` (eine Partie = eine Runde, jeder darf „fertig“ senden (`Regeln.jederDarf`, gestaffelt nach Platz)), `BuzzerRaum` über denselben Relay-Pool wie die Partie (`PartieGriff.buzzer`). Probe: `proben/buzzer.py <chromium|firefox> <hell|dunkel>` (zwei Browser, lokales Relay): beide Browser zeigen dieselbe Rangfolge.
- 0.5.14: Fällt Platz 0 aus, beendet der nächste Platz die Runde. Offen: Widerspruch-Meldung noch nicht in der Oberfläche. Tests mit Drücken unter ~100 ms zählen nicht (Mensch unmöglich): Proben warten deshalb 260 ms.
