# Netz: Konto, Raum, Online-Partie

Stand 05.12. Grundlage ohne Oberfläche. Code in `src/netz/` und `src/konto/konto.ts`, Tests in `tests/netz-*.test.ts` und
`tests/konto.test.ts`. Alle Tests laufen nur gegen ein lokales Relay auf 127.0.0.1 (`tests/hilfen/relay.ts`). Ein Schutz in
`tests/hilfen/nur-lokal.ts` lässt jeden Test sofort scheitern, der eine andere Adresse erreichen will (Beschluss 02.11.).

Quellen, vor jeder Entscheidung gelesen: NIP-01, NIP-06, NIP-19, NIP-44, NIP-59, NIP-78 (github.com/nostr-protocol/nips, Stand
05.12.), dazu Split `app/lib/collab/` (crypto, keys, nostr, group, pairing, service_account, service_friends).

## Bausteine

| Datei | Aufgabe |
|---|---|
| `netz/nostr.ts` | NIP-01: Ereignis bauen, signieren (BIP-340), prüfen; Filter; WebSocket je Relay mit REQ/EVENT/CLOSE, Antworten EVENT/OK/EOSE/CLOSED/NOTICE; Wiederverbinden mit Pause 1 s → 30 s (verdoppelt, 25 % Streuung), Abos werden neu gesendet, Senden wartet in einer Schlange; Pool über mehrere Relays. Standard-Relays wie Split: damus, nos.lol, primal. |
| `netz/verschluesselung.ts` | NIP-44 v2 (offizielle Testvektoren grün) und Raum-Format ChaCha20-Poly1305 wie Split `aeadSeal` (RFC-8439-Vektor grün). |
| `netz/raum.ts` | Raumschlüssel, Einladungslink, Raum-Schlüsselpaar je Konto, Bindung, Wurfbeitrag. |
| `netz/kette.ts` | Konfliktlösung der Zugkette (rein, 1000 Zufallsläufe). |
| `netz/partie.ts` | Online-Partie für jedes Spiel nach `Regeln<S,Z>`. Ansicht ruft nur `zug(z)`, beobachtet `beobachten(f)`. |
| `netz/texte.ts` | Codes → Texte über `t()` (`netz.*` in `texte/de.ts`). |
| `netz/dienst.ts` | Schnittstelle für die Oberfläche (siehe unten). |
| `konto/konto.ts` | Konto anlegen/wiederherstellen (12 Wörter, NIP-06), Name, Farbe, verschlüsselte Ablage, Konto-Ereignis je Gerät. |
| `konto/raeume.ts` | Raumliste: Spiel, Kennung, Schlüssel, Relays, Optionen, Mitspieler-Namen, letzter Stand; verschlüsselt im Tresor. |

Neue Abhängigkeiten, fest: `@noble/ciphers 2.4.0` (MIT, ChaCha20, Poly1305). Nur für Tests: `ws 8.23.1`, `@types/ws` (MIT).

## Konto

- 12 Wörter → Schlüssel nach NIP-06, wie Split. Testvektor aus `nips/06.md` grün. Wörter dürfen mit Nummern, Kommas, Zeilen
  eingefügt werden (wie Split `normalizeWords`).
- Name (höchstens 40 Zeichen) und Farbe (0–5, Okabe-Ito aus `spiele/farben.ts`).
- **Kein kind-0-Profil.** Split hat keines; Name und Farbe reisen nur verschlüsselt: im Raum (Begrüßung) und im Konto-Ereignis.
- **Ablage im Gerät:** `IdbTresor`, AES-GCM mit nicht exportierbarem `CryptoKey` in IndexedDB. Schützt gegen das Lesen
  gespeicherter Dateien (Sicherungen, kopierter Profilordner). Schützt **nicht** gegen Schadcode im selben Browserprofil oder in
  der Seite: der darf den Schlüssel benutzen. Stärker wäre ein Passkey mit PRF; der klappte auf Firefox Android nicht (STAND).
- **Konto-Ereignis** (für Anmeldung auf weiteren Geräten): kind 30078, `d` = `fasan-spiele:konto:v1:<Gerät>`, `t` =
  `fasan-spiele:konto`, Inhalt NIP-44 an sich selbst (wie Split `fs:account:v1`). Abweichung von Split mit Grund: **je Gerät ein
  eigenes `d`**. Ein gemeinsames ersetzbares Ereignis ließe ein Gerät mit altem Stand das neuere überschreiben (Split 08.11.,
  Beschluss 03.12.). Gelesen wird die Vereinigung; verlassene Räume stehen als „entfernt“ drin; Name/Farbe vom höchsten Zähler,
  nie nach Uhr. Eigenes Präfix, damit Splits `fs:account:v1` (gleicher Schlüssel, gleiche Art) nie überschrieben wird.
  `created_at` zählt je Gerät mindestens um 1 weiter, sonst verliert das Relay eine zweite Änderung in derselben Sekunde.

## Raum und Einladung

- Raum = 32 Zufallsbytes K. Link: `https://fasan-app.github.io/Fasan-Spiele/#/raum/<Code>`. K steht nur nach „#“ und geht an
  keinen Server. Code wie Split Invite v2: Version, Merker, K, Spiel, Relays nur wenn nicht Standard, 3 Bytes Prüfsumme gegen
  gekürzte Links. Rund 60 Zeichen. Gründe beim Lesen: `leer`, `abgeschnitten`, `ungueltig`.
- Abgeleitet (SHA-256 mit eigener Vorsilbe): Raumkennung (16 Bytes, Tag `t`), Inhaltsschlüssel.
- **Raum-Schlüsselpaar je Konto:** HMAC(Kontoschlüssel, K). Alle Geräte eines Kontos signieren im Raum gleich; für Relays ist
  es in jedem Raum ein anderer Schlüssel, nicht mit dem Konto verknüpfbar. Wer im Raum ist, erfährt das Konto über die
  **Bindung**: Signatur des Kontos über (Raumkennung, Raum-Schlüssel), nur im verschlüsselten Inhalt.
- Wer den Link hat, ist drin (wie Splits offener Link). Es gibt noch kein Ausschließen und keinen neuen Schlüssel.

## Ereignisse eines Raums

Alle: Tag `["t", <Raumkennung>]`, signiert mit dem Raum-Schlüssel, Inhalt `versiegeln(JSON, Inhaltsschlüssel, AAD)` mit
AAD = `fasan-spiele/raum/v1:<Raumkennung>:<Absender>`. Das JSON wird mit Leerzeichen auf die NIP-44-Stufen aufgefüllt.

| kind | Typ (verschlüsselt) | Inhalt | Regel |
|---|---|---|---|
| 4078 | `hallo` | Konto, Bindung, Name, Farbe, App-Version, Folgenummer | höchste Folgenummer gilt |
| 4078 | `bereit` | ja/nein, Folgenummer | höchste Folgenummer gilt |
| 4078 | `kopf` | Runde, Kopf der Zugkette (Spiel, Regelversion, Sitzordnung, Optionen, Mindestversion) | höchste Runde; gleiche Runde: kleinere Prüfsumme |
| 4078 | `zug` | Glied (Partie, Nummer, Prüfsumme des Vorgängers, Spieler, Zug) | Spieler = Absender |
| 4078 | `absicht` | Zug mit Zufall, wie gewollt, + eigene Festlegung | nur wer am Zug ist |
| 4078 | `festlegen` | Fingerabdruck des eigenen Beitrags | |
| 4078 | `aufdecken` | Beitrag | je Spieler nur einmal je Wurf |
| 20078 | `da` | nichts | ephemer, alle 15 s |

kind 4078 ist „normal“ (NIP-01, Bereich 1000–9999): Relays speichern alle, nichts wird ersetzt (Beschluss 03.12.). 20078 liegt
im ephemeren Bereich (nicht gespeichert). Beide sind in der Kind-Liste der NIPs nicht vergeben. Warum nicht 78: siehe „Risiken“.

## Zugkette und Konflikte

- Jedes Gerät sammelt alle Glieder und rechnet die Kette selbst aus (`kette.ts`), egal in welcher Reihenfolge sie kommen.
- Gültig nur auf dem Vorgänger: Nummer, Prüfsumme, am Zug, erlaubt, beim Zufall vollständig aufgedeckt.
- **Gabel** (zwei Geräte desselben Spielers ziehen gleichzeitig): Es gewinnt der Zweig mit der längsten gültigen Fortsetzung;
  so bleibt ein Zug, auf den schon jemand geantwortet hat. Gleich lang: kleinere Prüfsumme. Nichts wird gelöscht; der unterlegene
  Zug steht in `stand.verworfen` (zur Anzeige auf dem Gerät, das ihn gemacht hat).
- **Abgleich zuerst:** Ein Gerät schreibt nichts (auch keine Begrüßung), bevor jedes Relay geantwortet hat und mindestens eines
  seinen Stand geliefert hat. Ist keines erreichbar, bleibt es stumm.
- **Laden = Nachrechnen:** Die Ereignisse (Chiffretext) liegen in der Ablage (`netz/raum/<Kennung>`); nach dem Neuladen steht der
  Stand sofort da, noch vor dem Relay. Ohne Ablage kommt alles vom Relay.
- **Nachreichen:** Nach jedem EOSE schickt das Gerät dem Relay, was es kennt und das Relay nicht geliefert hat (alle Ereignisse
  sind signiert, also auch fremde). Ein Relay, das vergessen hat, wird so wieder voll.
- Mindestversion: Ein Gerät mit älterer App liest, zieht aber nicht (`app-zu-alt`).
- Die Uhr entscheidet nie. `created_at` braucht NIP-01, es wird nur geschrieben.

## Zufall (Commit-Reveal)

Spiele melden Zufallszüge über `Regeln.zufall(s, z)` und setzen den Zufallsteil mit `mitZufall(s, z, strom)` ein.

1. Wer am Zug ist, schickt `absicht` (den Zug ohne Zufall) und seine Festlegung.
2. Alle anderen legen ihren Beitrag fest. Zusammenhang = Raum/Partie/Nummer/Prüfsumme der Absicht.
3. Sind alle Festlegungen da, deckt jeder auf – nur einmal je Wurf.
4. Samen = `gemeinsamerSamen(alle Beiträge, Zusammenhang)`; der Würfelnde schickt das Glied mit `mitZufall(absicht, Strom(samen))`.
   Alle prüfen genau das nach.

Der Beitrag ist HMAC(Raum-Schlüssel, Zusammenhang): Alle Geräte eines Kontos legen denselben fest. Zwei verschiedene Festlegungen
eines Spielers machen den Wurf ungültig. Weil die Absicht vor jedem Aufdecken feststeht und an den Zusammenhang gebunden ist, kann
niemand nach dem Samen eine andere Wahl treffen. Abweichung vom Beschluss 03.12. („Beiträge für die nächsten Würfe vorab
festgelegt“): heute wird je Wurf festgelegt, das kostet einen Umlauf mehr. Vorab festlegen geht später ohne Formatänderung.

## Was ein Relay sieht (und jeder, der mitliest)

Geprüft in den Tests: keine Namen, keine Kontoschlüssel, kein Spiel, keine Züge im Klartext; Anwesenheit wird nicht gespeichert.

Sichtbar bleibt (Metadaten):

- **Raumkennung:** alle Ereignisse eines Raums gehören erkennbar zusammen.
- **Raum-Schlüssel der Teilnehmer:** wie viele mitspielen, wer wann schreibt; dasselbe Konto auf zwei Geräten = ein Schlüssel.
- **Zeit** (`created_at`, Empfangszeit), **Anzahl** und ungefähre **Größe** der Ereignisse: Spielrhythmus, Anzahl der Züge.
- **IP-Adressen** aller Geräte. Gegenmittel: Tor/Orbot wie in Split (`relayProxy`), hier noch nicht eingebaut.
- **Muster der Art:** kind 4078 plus 20078 mit derselben Kennung ist ein Fingerabdruck dieser App.

Nicht abgedeckt:

- Kein Vorwärtsschutz: Wer K bekommt (Link weitergeleitet, Gerät verloren), liest alles, auch Altes von den Relays.
- Jeder mit dem Link ist voll dabei. Ein Mitglied kann stören: neue Runden eröffnen, Unsinn senden, Würfe durch Nicht-Aufdecken
  aufhalten (`stand.wurf.wartetAuf` zeigt, auf wen). Der Beschluss „Abbruch beim Aufdecken = Aufgabe“ braucht eine Frist, also eine
  Uhr; das gehört in die Oberfläche (Vorschlag: Mitspieler können nach 2 Minuten „Aufgabe werten“ wählen, eigenes Ereignis).
- Drei und mehr Spieler: Schicken zwei Geräte desselben Spielers gleichzeitig **verschiedene** Zufallsabsichten, können die
  anderen für verschiedene aufdecken; dann steht der Wurf (`stand.wurf.streit`). Kein Vorteil für den Spieler, aber eine Sackgasse.
- Speicher und Ereignisse wachsen ohne Grenze (Räume mit sehr vielen Partien).
- Die Ablage enthält nur Chiffretext; K liegt verschlüsselt in der Raumliste im Tresor (siehe unten).

## Risiken

### Wahl der Ereignisart (05.12.)

- **Nicht kind 78/30078:** NIP-78 („Arbeitsdaten einer App“) sagt: Relays SOLLTEN 78 und 30078 nur nach Anmeldung (NIP-42) und
  nur an den Verfasser selbst ausliefern. Gedacht ist das für private Daten eines Nutzers. Bei Mehrspieler-Partien liest jeder die
  Ereignisse der anderen – ein Relay, das NIP-78 befolgt, würde fremde Züge verschweigen. Das Spiel stünde still.
- **Stattdessen kind 4078:** ein *normales* Kind (1000–9999: alle speichern, nichts wird ersetzt). Geprüft am 05.12. gegen die
  Kind-Liste im README von nostr-protocol/nips (nur gelesen): vergeben sind dort im Bereich 1000–9999 u. a. 1018–1068, 1111,
  1222–1337, 1617–1633, 1971–2022, 4550, 5128, 7374–7376, 7516/7517, 8000/8001, 9000–9030, 9041, 9321, 9734/9735, 9802; NIP-90
  (als „unrecommended“ markiert) beansprucht 5000–7000. 4078 liegt frei und außerhalb dieser Bereiche. Eine Websuche nach
  „kind 4078“ fand keine andere Nutzung. Die Endung 78 erinnert an NIP-78, ohne dessen Auslieferungsregel.
- **Anwesenheit bleibt 20078:** ephemer, in der Liste nicht vergeben (vergeben sind dort nur 21059, 22242, 23194/23195, 24133,
  24242, 27235, 28934–28936).
- **Konto-Ereignis bleibt 30078:** Es ist genau der Fall von NIP-78 (nur der Verfasser liest es); ein Relay mit AUTH-Pflicht
  liefert es dem eigenen Konto nach Anmeldung aus. Anmelden per NIP-42 kann der Client heute noch nicht (offen).
- Risiko der Wahl: Relays dürfen unbekannte Kinds ablehnen oder früher löschen. Niemand garantiert, dass 4078 frei bleibt;
  dann hilft die Raumkennung im Tag „t“ und die Verschlüsselung (fremde Ereignisse sind nicht lesbar und werden verworfen).
- **Split ist vom selben NIP-78-Risiko betroffen:** Split legt Gruppen-Dokumente, Beitrittsanfragen, Willkommen und Schlüsselwechsel
  als kind 30078 ab, und alle Mitglieder lesen die 30078-Ereignisse der anderen (`collab/group.dart`, `kindData`). Ein Relay, das
  NIP-78 befolgt, würde Split-Gruppen trennen. Hier nur festgehalten, Split nicht geändert.

### Gegenüber echten Relays ungeprüft

Getestet nur lokal. Nicht geprüft, weil das Schreiben auf fremde Relays verboten ist (Beschluss 02.11.):

- Ob die drei Relays kind 4078 und das ephemere 20078 annehmen und weiterleiten.
- Relays lehnen oft Ereignisse mit `created_at` weit in der Zukunft ab. Eine um einen Tag vorgehende Uhr kann daher bei echten
  Relays scheitern (lokal grün).
- Ratenbegrenzung (`rate-limited`) bei schnellen Zügen und beim Nachreichen.

## Bewusst nicht drin

- **NIP-59 (Gift Wrap):** Split nutzt es nicht. Für einen Raum mit gemeinsamem Schlüssel bringt es wenig: Jede Nachricht müsste je
  Empfänger eingepackt werden, und das `p`-Tag zeigte dem Relay die Empfänger. Sinnvoll später für Einladungen an einen Freund
  (kind 1059) oder Echtzeit (21059).
- **NIP-44 mit 6-Byte-Präfix** (Klartext ab 65536 Bytes): Split kann es nicht, die Testvektor-Datei verlangt dort noch einen Fehler.
- **NIP-19** (npub …): nur zur Anzeige gedacht, nicht im Protokoll.

## Glücksrad online

`gluecksrad/regeln.ts` hat `zufall`/`mitZufall`: Beim Drehen setzt online der gemeinsame Zufall das Feld ein; was der Drehende
schickt, zählt nicht. Offline und gegen den Computer bleibt alles gleich (ziehe nutzt das Feld wie bisher). Test: Partie zu dritt
über das lokale Relay. **Offenes Risiko:** Die Rätsel stehen in den Optionen des Kopfes, also für jedes Gerät im Raum lesbar
(verschlüsselt nur gegenüber Relays). Ein Mitspieler mit geändertem Client kennt die Lösung. Abhilfe später: Rätsel nur als
Fingerabdruck festlegen und je Runde gemeinsam aufdecken, oder Rätsel aus einem gemeinsam gezogenen Index der eingebauten Liste.

## Raumliste und Dienst (`konto/raeume.ts`, `netz/dienst.ts`)

- Raumliste im Tresor (IdbTresor „raeume“, AES-GCM): Spiel, Kennung, Schlüssel, Relays, Optionen, Mitspieler-Namen, letzter Stand
  (Länge, vorbei, ich bin dran). Namen und Stand bleiben auf dem Gerät; Räume und verlassene Räume reisen im Konto-Ereignis.
- `NetzDienst`:
  - Konto: `kontoStatus()`, `kontoAnlegen(name, farbe)` (liefert die 12 Wörter; ersetzt nie ein Konto), `woerter()`,
    `wiederherstellen(woerter)` (holt danach Räume, Name, Farbe der anderen Geräte), `profilSetzen(name, farbe)` (auch in offenen
    Partien), `kontoAbgleichen()`.
  - Räume: `raumErstellen(spielId, optionen)` → Link, `beitreten(link)`, `raeume()` (ohne Schlüssel), `link(tag)`, `verlassen(tag)`
    (wirkt auf allen Geräten des Kontos).
  - `partie(tag, regeln)` → `zug`, `beobachten`, `aktuell`, `anwesende()`, `bereit(b)`, `neuePartie(spieler?)`, `schliessen()`.
  - Fehler als Codes; Texte über `netzText()`.
- Das Konto-Ereignis wird bei Raum erstellen/beitreten/verlassen und Profiländerung gesendet. Es geht an die eingestellten Relays
  und die Relays der Räume. Ohne Konto wirft der Dienst `NetzAusnahme('kein-konto')`.
