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
| `konto/konto.ts` | Konto anlegen/wiederherstellen (12 Wörter, NIP-06), Name, Farbe, verschlüsselte Ablage, Konto-Ereignis je Gerät. |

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
| 78 | `hallo` | Konto, Bindung, Name, Farbe, App-Version, Folgenummer | höchste Folgenummer gilt |
| 78 | `bereit` | ja/nein, Folgenummer | höchste Folgenummer gilt |
| 78 | `kopf` | Runde, Kopf der Zugkette (Spiel, Regelversion, Sitzordnung, Optionen, Mindestversion) | höchste Runde; gleiche Runde: kleinere Prüfsumme |
| 78 | `zug` | Glied (Partie, Nummer, Prüfsumme des Vorgängers, Spieler, Zug) | Spieler = Absender |
| 78 | `absicht` | Zug mit Zufall, wie gewollt, + eigene Festlegung | nur wer am Zug ist |
| 78 | `festlegen` | Fingerabdruck des eigenen Beitrags | |
| 78 | `aufdecken` | Beitrag | je Spieler nur einmal je Wurf |
| 20078 | `da` | nichts | ephemer, alle 15 s |

kind 78 ist „normal“ (NIP-01): Relays speichern alle, nichts wird ersetzt (Beschluss 03.12.). 20078 liegt im ephemeren Bereich
(nicht gespeichert); die Nummer ist nicht vergeben (README der NIPs), eigene Wahl.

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
- **Muster der Art:** kind 78 plus 20078 mit derselben Kennung ist ein Fingerabdruck dieser App.

Nicht abgedeckt:

- Kein Vorwärtsschutz: Wer K bekommt (Link weitergeleitet, Gerät verloren), liest alles, auch Altes von den Relays.
- Jeder mit dem Link ist voll dabei. Ein Mitglied kann stören: neue Runden eröffnen, Unsinn senden, Würfe durch Nicht-Aufdecken
  aufhalten (`stand.wurf.wartetAuf` zeigt, auf wen). Der Beschluss „Abbruch beim Aufdecken = Aufgabe“ braucht eine Frist, also eine
  Uhr; das gehört in die Oberfläche (Vorschlag: Mitspieler können nach 2 Minuten „Aufgabe werten“ wählen, eigenes Ereignis).
- Drei und mehr Spieler: Schicken zwei Geräte desselben Spielers gleichzeitig **verschiedene** Zufallsabsichten, können die
  anderen für verschiedene aufdecken; dann steht der Wurf (`stand.wurf.streit`). Kein Vorteil für den Spieler, aber eine Sackgasse.
- Speicher und Ereignisse wachsen ohne Grenze (Räume mit sehr vielen Partien).
- Die Ablage enthält nur Chiffretext; K selbst muss im Tresor liegen (Konto-Ereignis); die Raumliste ist noch nicht gebaut.

## Grenzen gegenüber echten Relays (ungeprüft)

Getestet nur lokal. Nicht geprüft, weil das Schreiben auf fremde Relays verboten ist (Beschluss 02.11.):

- NIP-78 sagt, Relays SOLLTEN kind 78/30078 nur nach AUTH (NIP-42) und nur an den Verfasser ausliefern. Ein Relay, das das tut,
  liefert fremde Züge nicht aus. Split liest 30078 von vielen Verfassern auf denselben drei Relays; ob die Relays 78 genauso
  ausliefern, ist offen.
- Ob die drei Relays das unvergebene ephemere kind 20078 weiterleiten.
- Relays lehnen oft Ereignisse mit `created_at` weit in der Zukunft ab. Eine um einen Tag vorgehende Uhr kann daher bei echten
  Relays scheitern (lokal grün).
- Ratenbegrenzung (`rate-limited`) bei schnellen Zügen und beim Nachreichen.

## Bewusst nicht drin

- **NIP-59 (Gift Wrap):** Split nutzt es nicht. Für einen Raum mit gemeinsamem Schlüssel bringt es wenig: Jede Nachricht müsste je
  Empfänger eingepackt werden, und das `p`-Tag zeigte dem Relay die Empfänger. Sinnvoll später für Einladungen an einen Freund
  (kind 1059) oder Echtzeit (21059).
- **NIP-44 mit 6-Byte-Präfix** (Klartext ab 65536 Bytes): Split kann es nicht, die Testvektor-Datei verlangt dort noch einen Fehler.
- **NIP-19** (npub …): nur zur Anzeige gedacht, nicht im Protokoll.
