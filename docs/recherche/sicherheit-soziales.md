# Sicherer Raum: Blockieren, Melden, Freunde, Nachrichten (Recherche 05.12.2026)

Nur lesende Quellen. Keine Rechtsberatung. Stand: Entwurf, nichts gebaut.

## Befunde
- Nostr-Bausteine: NIP-17 (private Nachrichten, verschlüsselt, Gift Wrap), NIP-51 (Listen, auch privat: Stummschaltliste), NIP-56 (Meldung, Ereignisart 1984), NIP-32 (Beschriftungen, 1985), NIP-72 (moderierte Gemeinschaften), NIP-13 (Rechenaufwand). NIP-04 ist veraltet.
- Offene Systeme ohne Betreiber haben drei Hebel gegen Spam und Belästigung: Kosten, Ruf (Vertrauensnetz), Moderation. Kosten per Rechenaufwand gelten als schwach gegen Massenspam (Forenmeinung, [Likely]). Gemeinschaftssperrlisten sind in dezentralen Netzen üblich (arXiv 2506.05522).
- Nostr-Grundsatz: nur Moderatoren zählen, die die Person selbst wählt. Wer niemanden wählt, wird von fremden Meldungen nicht berührt.
- Spiele-Praxis: Roblox erlaubt vorgefertigte Sätze („Quick Words“), solange sie kein freies Gespräch ermöglichen. eSafety (AU): Kinder nur mit Menschen sprechen lassen, die sie kennen; öffentlicher Chat nicht empfohlen. CEOP (UK): Schnell-Chat mit festen Sätzen als sichere Form.
- Recht (DE/EU): DSA verlangt von Hosting-Diensten ein Melde- und Abhilfeverfahren (Art. 16); Plattformpflichten (Art. 19 ff.) entfallen für Klein- und Kleinstunternehmen. Jugendschutzgesetz §24a verlangt von Diensten, die fremde Inhalte speichern, Vorsorge (Meldeverfahren, Voreinstellungen); gemeint sind auch Online-Spiele mit Chat. Evaluationsbericht Bundesregierung 14.10.2026: DSA-Leitlinien gelten in der Regel nicht für Apps und Spiele. Ob eine Anwendung ohne eigenen Speicher als „Hosting“ gilt, ist offen. Bundestag-Gutachten WD 7 026/26 behandelt dezentrale Netzwerke. Vor Start mit Fremden juristisch klären.
- Offen, selbst zu prüfen: NIP-17-Nachrichten sind bewusst abstreitbar. Als Beweis in einer Meldung taugen sie womöglich nicht; dann braucht es ein eigenes signiertes Format.

## Entwurf (Vorschlag, braucht Freigabe)
1. Fremde: kein Freitext. Nur feste Sätze und Emojis. Namen und Bilder für Fremde erzeugt aus Listen (kein freier Spitzname).
2. Freundschaft nur mit Zustimmung beider Seiten. Anfrage ohne Text, begrenzte Anzahl pro Tag.
3. Freitext-Nachrichten nur zwischen gegenseitigen Freunden (verschlüsselt). Lokaler Wortfilter, standardmäßig an, abschaltbar.
4. Blockieren: lokal und privat. Sperrt Räume, Anfragen und Nachrichten. Sofort wirksam.
5. Melden: verschlüsselt an die Moderatoren des Raums beziehungsweise des Projekts, mit Beweis (signiert, soweit möglich). Meldende können den Beweis als Datei für eine Anzeige exportieren.
6. Folgen: Moderatoren veröffentlichen signierte Beschriftungen auf Schlüsseln. Geräte beachten nur Moderatoren, die der Nutzer vertraut (Standard: Projekt-Moderatoren, abwählbar). Gekennzeichnete Schlüssel kommen nicht in Räume mit Fremden.
7. Neue Schlüssel: Probezeit in Räumen mit Fremden (mitspielen ja, Buzzer und Freundschaftsanfragen erst nach einigen Partien).
8. Ehrliche Grenze: Beleidigung und Nötigung lassen sich ohne Betreiber nie technisch ausschließen. Wir verkleinern die Fläche (kein Freitext unter Fremden) und geben Mittel (Blockieren, Melden, Beweis).
9. Voraussetzung: es braucht Menschen als Moderatoren. Wer, wie viele, wie erreichbar: offene Entscheidung.
