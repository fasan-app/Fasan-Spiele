# Reaktionszeit fair und betrugsbegrenzt messen (A29, Entwurf und Stand 05.12.2026)

Stand: Kernmodul `src/kern/reaktion.ts` gebaut und getestet (`tests/reaktion.test.ts`). Keine Oberfläche, keine Anbindung an die
Netzschicht, nichts an A30 angebunden. Nur nachgebildete Laufzeiten, nie ein Relay.

## Problem
Die Netzschicht läuft über Nostr-Relays. Ankunftsreihenfolge am Relay ist unfair (Laufzeit je Spieler verschieden), `created_at`
hat nur Sekunden. Also misst jedes Gerät seine Reaktionszeit selbst. Das lässt sich fälschen. Ziel: den Gewinn eines Fälschers
messbar und nach oben begrenzen. Verhindern lässt sich Fälschung nicht ganz.

## Ablauf einer Runde
1. **Start** (`StartRunde`). Jeder Spieler legt zwei Werte fest: Beitrag und Signal-Geheimnis (Commit). Danach deckt jeder den
   Beitrag auf. Gemeinsamer Samen = `gemeinsamerSamen` aller Beiträge (wie `kern/zufall.ts`). Aus dem Samen folgt der Signalgeber
   (Versuch 0, bei Ausfall Versuch 1 …). Wer nicht aufdeckt oder widerspricht, fliegt raus und bekommt Sperrzeit.
2. **Startzeitpunkt.** Wartezeit = Zufall aus Samen **und** Geheimnis des Signalgebers (2–6 s, gleichverteilt). Das Geheimnis
   deckt er erst im Signal auf. Vorher kann niemand das Signal vorausberechnen und blind drücken. Der Signalgeber kann die Zeit
   nicht wählen, weil er sich festgelegt hat. Beobachter prüfen, dass das Signal nicht zu früh nach der Startmarke kam
   (`signalZeitOk`).
3. **Messung** (`Reaktionsuhr`). Jedes Gerät misst ab dem Bildwechsel, in dem die Frage sichtbar wird. Druck davor = Frühdruck
   (Meldung `frueh`, Ausschluss, Sperrzeit). Sperrzeit aus der Vorrunde: Drücke in den ersten 2 s zählen nicht.
4. **Druck = Festlegung.** Das Gerät schickt sofort nur den Fingerabdruck der Zeit (`druck`, gebunden an Runde, Spieler, Salz). Die
   Ankunft dieses Datensatzes bei den anderen ist die Messgröße. Wer die Zeit später ändert, passt nicht zur Festlegung.
5. **Fenster.** 1,5 s ab dem ersten Eingang (nicht vor dem Signal). Spätere Drücke sind „zu spät“ (keine Strafe). Danach decken
   alle auf (`zeit`). Fehlende Aufdeckung: Ausschluss und Sperrzeit.
6. **Beobachtungen.** Jedes Gerät veröffentlicht je Mitspieler: Abstand = Ankunft des Drucks − Ankunft des Signals (eigene
   monotone Uhr) und die Toleranz, die es für ihn aus Ping/Echo hat (`Laufzeiten`, Median der letzten 9 Umlaufzeiten, höchstens
   Obergrenze).
7. **Klammer.** Schranke = Median der Beobachtungen (Abstand − Toleranz) aller Beobachter außer dem Spieler selbst.
   Ergebnis = max(gemeldet, Schranke). Unter 100 ms wird abgelehnt.
8. **Sieger** = kleinste geklammerte Zeit (auf 0,1 ms gerundet). Gleichstand: kleinster Hash aus (Salz, Spieler); Salz ist der
   Samen der Startrunde, damit niemand den Hash vorab schleifen kann. `pruefsumme` zeigt, ob zwei Geräte dieselbe Datenmenge haben.

## Warum die Klammer funktioniert
Signalquelle S, Spieler P, Beobachter O. Einweg-Laufzeiten d. P sieht das Signal bei d(S,P), drückt nach r, der Druck erreicht O bei
d(S,P) + r + d(P,O). O sieht das Signal bei d(S,O). Abstand = r + d(S,P) + d(P,O) − d(S,O). Mit der Dreiecksungleichung
d(S,P) ≥ d(S,O) − d(P,O) folgt r ≥ Abstand − 2·d(P,O) ≈ Abstand − Umlaufzeit(O,P). Die gemessene Umlaufzeit ist also genau die
Toleranz, die ein Ehrlicher braucht. Der Gewinn eines Fälschers gegenüber seiner wahren Zeit ist daher höchstens die Toleranz,
und die ist nach oben begrenzt (Standard 150 ms). Der Test prüft das in der Simulation (Gewinn ≤ Obergrenze, mit Jitter ≤
Toleranz + 2·Jitter).

## Messwerte aus der Simulation
Gerät-Zugangslaufzeit a ∈ [10, 150] ms, Einweg zwischen zwei Geräten a_i + a_j (20–300 ms), wahre Reaktionszeit 180–500 ms,
3–8 Spieler, Betrüger meldet immer 100 ms. Seeds fest, Läufe 150 (ehrlich) und 100 (Betrüger) je Obergrenze:

| Obergrenze | ehrlich: Schnellster gewinnt | Schnellster oder Zweiter | größter Gewinn des Betrügers | Betrüger gewinnt Runde |
|---|---|---|---|---|
| 100 ms | 60 % | 89 % | 100 ms | 21 % |
| 150 ms (Standard) | 78 % | 97 % | 150 ms | 36 % |
| 200 ms | 82 % | 100 % | 200 ms | 44 % |
| 300 ms | 100 % | 100 % | 300 ms | 56 % |

Lesart: Die Obergrenze tauscht Fairness für Ehrliche gegen Schutz. Ehrliche mit sehr langsamer Leitung (Umlaufzeit über der
Obergrenze) werden um den Überschuss benachteiligt. Ein Betrüger gewinnt im Mittel nichts gegenüber seiner wahren Zeit, kann aber
einzelne Runden knapp holen. Die Zahlen sind eine Simulation, keine Messung im Netz. Der Test „ehrlich“ verlangt nur > 65 % (70 Läufe),
damit er stabil bleibt.

## Ausreißer-Prüfung (ab drei Spielern)
`DruckRunde.auffaelligkeiten(priv, laufzeiten)` liefert signierte Datensätze `auffaellig` {zus, von, ueber, grund, staerke 1–3, wert}.
Gründe: `unter-schranke` (gemeldet kleiner als eigener Abstand − unbegrenzte Umlaufzeit; ein Ehrlicher liegt nie darunter),
`statistik` (modifizierter z-Wert < −3,5 über Median/MAD aller gemeldeten Zeiten; schwach, denn ein Schneller ist nicht verdächtig),
`frueh`, `vor-signal`, `kein-aufdecken`, `widerspruch`, `unmoeglich`. **Schnittstelle für A30:** Nur diese Datensätze. Hier wird nichts
gesendet und nichts gezählt. Wie sie ins Vertrauensnetz eingehen, ist offen.

## Gegen Wiederholung und Fälschung
- Jeder Datensatz ist mit dem Raum-Schlüssel des Spielers signiert (BIP-340, über kanonisches JSON mit Domänenpräfix) und trägt die Runde. Wiederholung aus anderer Runde: abgelehnt.
- Dieselbe Wiederholung in derselben Runde ist ein Doppel: zählt nicht neu, **die erste Ankunft bleibt**.
- Zwei verschiedene Datensätze derselben Art vom selben Absender: Widerspruch, Ausschluss, doppelte Sperrzeit.
- Ein kopierter Fingerabdruck eines anderen lässt sich nie aufdecken (der Spieler steckt im Hash).
- Echo-Wiederholung: jedes Ping hat eine Zufallszahl, ein Echo zählt einmal und nur vom richtigen Gegenüber.
- Reihenfolgetausch: Aufdeckung vor Festlegung wird gemerkt und beim Ergebnis geprüft. Das Ergebnis hängt nicht von der Annahmereihenfolge ab.

## Annahmen
- Wege über ein gemeinsames Relay sind ungefähr symmetrisch und erfüllen die Dreiecksungleichung. Bei verschiedenen Relays je Spieler
  gilt das nur näherungsweise. Echte Messungen fehlen (nur mit Freigabe).
- Mindestens ein ehrlicher Beobachter außer dem Fälscher. Bei zwei Spielern ist der Gegner der einzige Beobachter: Er kann dem
  anderen höchstens schaden, nicht ihn bevorteilen, und er schadet sich damit nicht selbst.
- Der Median der Beobachter verkraftet weniger als die Hälfte lügender Beobachter.
- Die Spielschicht liefert die Ankunftszeiten (monotone Uhr, `performance.now()`) und setzt die Fristen (Aufdecken, Abschluss).

## Grenzen (ehrlich)
- **Bots und Client-Manipulation unterhalb der Toleranz bleiben möglich.** Ein Bot, der das Signal im eigenen Client sofort liest und
  nach 100 ms „drückt“, kommt höchstens um die Toleranz (bis 150 ms) schneller durch als ein Mensch mit gleicher Leitung. Er
  fällt nur durch die Statistik auf (schwach). Gegen echte Maschinen hilft das nicht.
- Wer Echos verzögert, erhöht seine Toleranz, aber nur bis zur Obergrenze.
- Zu niedrige Obergrenze benachteiligt Ehrliche mit schlechter Leitung (Tabelle).
- Der Signalgeber sieht das Signal zuerst. Seine Zeit misst er ab eigener Anzeige, daher kein Fehler im Ergebnis, aber die anderen
  haben eine spätere Anzeige. `signalgeberAusgleich` liefert den Median der Einweg-Laufzeiten, um die er seine Anzeige verzögern
  könnte; die Beobachter kennen diesen Wert nicht, die Klammer rechnet ihn nicht ein. **Offen**, ob und wie.
- Fenster und Zugehörigkeit richten sich nach der Ankunft am jeweiligen Gerät. Verschiedene Geräte können einen Grenzfall
  verschieden sehen. Die `pruefsumme` macht Abweichung sichtbar; die Einigung (z. B. Sieger als Zug in die Zugkette) ist nicht gebaut.
- Wer als Letzter aufdeckt, kann zurückhalten und so zwischen zwei Samen wählen. Das kostet ihn Ausschluss und Sperrzeit; der Gewinn
  daraus (anderer Signalgeber) ist klein, weil die Wartezeit sein Geheimnis braucht.
- Gegen Fremde nur Gelegenheitsspiel ohne Rangliste (Beschluss A29).

## Noch zu tun
Anbindung an `netz/partie.ts` (Ereignisarten, Fristen, Ping-Takt), Oberfläche mit `t()`-Texten, Messung gegen ein echtes Relay (nur
mit ausdrücklicher Freigabe), Anbindung der `auffaellig`-Datensätze an A30, Entscheidung zum Signalgeber-Ausgleich, Wahl der Obergrenze.
