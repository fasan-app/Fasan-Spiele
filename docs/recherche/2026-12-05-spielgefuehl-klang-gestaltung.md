# Spielgefühl, Bewegung, Klang, Gestaltung (05.12.2026)

Anlass: Nutzer 05.12.: Spiele wirken billig und spartanisch. Bewegung (Steine fallen, Rad dreht) soll hochwertig sein. Effekte zentral
in einem Modul. Töne viel besser. Gestaltung hochwertig.

Gelesen im Repo: `CLAUDE.md`, `docs/recherche/2026-12-04-navigation-scrollen-sprachen.md`, `src/ui/stil.css`, `src/ui/rueckmeldung.ts`,
`src/ui/effekte.ts`, `src/ui/bewegung.ts` (Commit 0e0312d), `src/ui/klang.ts` (noch nicht eingecheckt, von paralleler Sitzung),
`src/spiele/gluecksrad/Rad.svelte`, `src/spiele/vier/` (`bewegung.ts`, `Ansicht.svelte`), `src/spiele/miniaturen.ts`.
Ältere Recherchen in `fasan_ui/docs/recherche/` (02.11.) betreffen Flutter; hier geht es nur um den Browser. Nichts davon wiederholt.

Kennzeichnung: **[B]** = belegt (Quelle direkt dahinter). **[A]** = Ableitung von mir (Rechnung oder Schluss aus Belegen).
**[offen]** = nicht geprüft. Recherche nur lesend; nichts an Dritte gesendet.

Grenze dieser Recherche: Beim Abruf der Seiten griff ein Abruflimit. Darum sind Teile von Frage 5 (NYT Games, chess.com,
Board Game Arena, Apple Arcade) und die Material-3-Zahlen **nicht** aus Primärquellen geprüft. Sie sind unten als [offen] markiert.

---

## 0. Befund im Code (Stand 05.12., Commit 0e0312d + ungesichertes `klang.ts`)

Eine andere Sitzung hat schon begonnen: `ui/bewegung.ts` (Kurven, Federn als `linear()`, Web Animations API) und `ui/klang.ts`
(Rauschen, Moden, FM-Glocke, Hall, Begrenzer, Streuung). Das passt zu den Belegen unten. Offene Punkte **[A]**:

1. **Rad-Stifte werden per `requestAnimationFrame` abgefragt** (`Rad.svelte`, `horch`). Folge: Klick-Zeitpunkte sind auf Bildtakt
   gerastert (bis 16,7 ms Versatz bei 60 Hz). Bei hoher Drehzahl fallen mehrere Stifte in ein Bild; dann klickt es nur einmal.
   Besser: Stift-Zeiten vorab aus der Kurve ausrechnen und im **Audio-Takt** planen (siehe 4.4). Der Zeiger kann als *eine*
   Keyframe-Animation mit allen Wipp-Zeitpunkten laufen. Dann läuft beides ohne Hauptthread.
2. **Rad klickt noch mit `spieleTon(1500, 0.015)`** (Sinus-Piep), nicht mit `klang.ts` → `stift`.
3. **Vier: Aufprall-Ton per `setTimeout(fallDauer)`** (`Ansicht.svelte` Z. 127). `setTimeout` schwankt; Audio-Planung mit
   `ctx.currentTime + fallDauer/1000` ist exakt. Zweiter Rückprall hat keinen Ton.
4. **`effekte.ts`, Konfetti:** fester Zeitschritt `dt = 1/60`. Auf 120-Hz-Bildschirmen fliegt Konfetti doppelt so schnell, bei
   Ruckeln in Zeitlupe. `teile.filter()` baut jedes Bild ein neues Feld (Speicherbereinigung). `save()/restore()` je Teil.
   Farben fest als Regenbogen, nicht aus dem Stil.
5. **`blitz()` animiert `box-shadow`.** Das ist keine Compositor-Eigenschaft und malt jedes Bild neu (siehe 1.1).
6. **`--dauer: 0ms` bei „weniger Bewegung“** schaltet Übergänge ganz aus. Das ist zulässig, aber Ersatz durch kurze Überblendung
   ist freundlicher (siehe 2.4).
7. **`rueckmeldung.ts` nutzt noch reine Sinus/Rechteck-Töne** und geht direkt an `destination`, an `klang.ts` vorbei.

---

## 1. Flüssige Animation auf schwachen Handys

### 1.1 Was im Compositor läuft
- [B] web.dev empfiehlt, Animationen auf `opacity` und `transform` zu beschränken; alles, was Layout oder Malen auslöst, meiden.
  Weichzeichnung wie Schatten kostet beim Malen mehr als ein einfaches Rechteck.
  [web.dev: High-performance CSS animations](https://web.dev/articles/animations-guide)
- [B] `will-change` nur sparsam und erst bei echtem Problem; für seltene Änderungen per Skript kurz vorher setzen und danach entfernen.
  Ebenen kosten selbst Leistung. [web.dev](https://web.dev/articles/animations-guide),
  [web.dev: Compositor-only properties](https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count)
- [B] Chrome beschleunigt `opacity`, `filter`, `transform` in Hardware. **SVG-Animationen** sind seit Chromium 89 hardwarebeschleunigt;
  Firefox tat das schon vorher. Prozent-Transformationen nur, wenn sich die Größe nicht jedes Bild ändert.
  [Chrome: Hardware-accelerated animations (2021)](https://developer.chrome.com/blog/hardware-accelerated-animations)
- [B] Firefox: Transform-Animationen können abseits des Hauptthreads laufen (OMTA); CSS-Animationen sind dort laut MDN besser als
  rAF-Skripte. [MDN: CSS and JavaScript animation performance](https://developer.mozilla.org/en-US/docs/Web/Performance/CSS_JavaScript_animation_performance)
  Seit Firefox 124 auch mit `backface-visibility: hidden` im Compositor. [Bugzilla 1186204](https://bugzilla.mozilla.org/show_bug.cgi?id=1186204)
- [B] WebKit: „Threaded animation resolution“ ist seit 13.02.2026 in WebKit standardmäßig an. Beschleunigt: `opacity`, `transform`,
  `filter`, `backdrop-filter`, Motion Path. **Nicht** beschleunigt: Transform, wenn zugleich Breite/Höhe animiert wird; Filter, bei
  denen `drop-shadow()` nicht die letzte Operation ist. Auf iOS ist WebKit wählerisch bei über 60 Hz.
  [WebKit Bug 250970](https://bugs.webkit.org/show_bug.cgi?id=250970). Welche Safari-Version das trägt: [offen].
- [A] Regeln für uns:
  - Nur `transform` und `opacity` animieren. Nie `box-shadow`, `filter: blur/drop-shadow` am bewegten Element, nie SVG-Attribute
    wie `cx`, `r`, `d` per Skript je Bild.
  - Schatten als **eigene, ruhende oder nur per `opacity`/`transform` bewegte Ebene** (z. B. weicher Schatten-Kreis unter dem Stein,
    der beim Fallen skaliert und blasser wird).
  - Kein Filter am **Elternteil** einer Bewegung. Sonst muss der gefilterte Bereich jedes Bild neu entstehen (genau der Rad-Fehler,
    den 0e0312d behoben hat).
  - Lichtblitz: Überlagerung (Pseudo-Element) mit Verlauf, nur `opacity` 0→0,5→0 und `transform: scale`.

### 1.2 Kurven: CSS `linear()` für Federn
- [B] `linear()` nähert beliebige Kurven über Stützstellen an; Chrome zeigt Federn mit ca. 40 und Abprallen mit ca. 16 Stützstellen.
  Mehr Stellen = glatter, aber größeres CSS. Rückfall: erst normale Kurve deklarieren, dann `linear()`; oder `CSS.supports()`.
  Keine Überschwing-Kurve auf `opacity` (unter 0 / über 1 → Flackern). Dauer muss fest angegeben werden.
  [Chrome: Physics-based easing (Stand 27.08.2026)](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/physics-based-easing),
  [Chrome: linear()](https://developer.chrome.com/docs/css-ui/css-linear-easing-function)
- [B] `linear()` ist Baseline „weitgehend verfügbar“ seit Dezember 2023.
  [MDN linear()](https://developer.mozilla.org/en-US/docs/Web/CSS/easing-function/linear)
- [A] `ui/bewegung.ts` macht das schon richtig (48 Stützstellen, Rückfall-Bézier). Ergänzen: Überschwing-Kurven nur für `transform`
  zulassen (Typ-Sperre oder Test).

### 1.3 Scroll-gebundene Animationen
- [B] Firefox 159 schaltet scroll-driven animations standardmäßig ein; damit Baseline „neu verfügbar“ (Oktober 2026).
  [web.dev: Neu im Oktober 2026](https://web.dev/blog/web-platform-10-2026),
  [Mozilla Intent to Ship, 25.09.2026](https://groups.google.com/a/mozilla.org/g/dev-platform/c/uLZPrpA5Ic0)
- [B] Safari 26.0 hat scroll-driven animations.
  [WebKit: Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)
- [A] Für Spielflächen unwichtig (dort scrollt nichts). Für Startseite schon genutzt (Commit eafe186). Ältere Firefox-Versionen
  brauchen den heutigen Rückfall weiter.

### 1.4 Canvas 2D, SVG oder WebGL?
- [B] Canvas-Tipps von MDN: Wiederholtes vorab auf Offscreen-Canvas zeichnen; ganze Koordinaten; Ebenen auf mehrere Canvas aufteilen
  (Hintergrund, Spiel, Oberfläche); `shadowBlur` meiden; `{alpha:false}` wenn kein durchsichtiger Grund; Größe mit `devicePixelRatio`;
  statische Hintergründe per CSS statt je Bild zeichnen; Aufrufe bündeln.
  [MDN: Optimizing canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas)
- [B] OffscreenCanvas (auch im Worker) ist Baseline weitgehend verfügbar seit 27.09.2025: Chrome 69, Firefox 105, Safari/iOS 16.4.
  [web-features: offscreen-canvas](https://web-platform-dx.github.io/web-features-explorer/features/offscreen-canvas)
- [B] WebGPU ist ab Safari 26.0 da; WebKit nennt es Nachfolger von WebGL.
  [WebKit: Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)
- [A] Empfehlung:
  - **Bretter, Steine, Karten, Rad: SVG oder HTML**, jedes bewegte Teil als eigenes Element, bewegt nur per `transform`.
    Wenige Dutzend Teile, scharf bei jeder Größe, barrierearm, Tests möglich.
  - **Partikel (Konfetti, Funken, Staub): eine gemeinsame Canvas-2D-Ebene**, nur während des Effekts vorhanden.
    Bei messbarem Ruckeln (z. B. KI rechnet gleichzeitig) in einen Worker mit OffscreenCanvas verlegen.
  - **WebGL/WebGPU nicht** für diese Sammlung: Startkosten, Kontextverlust, Akku, kein Gewinn bei unseren Mengen.

### 1.5 Messen
- [B] Long Animation Frames (LoAF): Bild verzögert über 50 ms; `PerformanceObserver` Typ `long-animation-frame`, Felder `duration`,
  `blockingDuration`, `renderStart`, `scripts`. Nur Chrome/Edge ab 123, nicht Firefox/Safari.
  [Chrome: LoAF](https://developer.chrome.com/docs/web-platform/long-animation-frames)
- [B] DevTools: Leistungs-Zusammenfassung zeigt Layout-Arbeit; FPS-Anzeige; „Paint flashing“ zeigt Neumalen.
  [web.dev](https://web.dev/articles/animations-guide)
- [A] Unser Messpaket (Playwright, auch Firefox):
  1. rAF-Zeitstempel während einer Rad-Drehung und eines Steinfalls sammeln → Anteil Bilder > 1,5 × Bildtakt; Ziel < 1 %.
  2. In Chrome zusätzlich LoAF: Ziel 0 Einträge während Bewegung.
  3. Mit CPU-Drosselung 4× (Chrome DevTools-Protokoll) wiederholen, um schwache Handys anzunähern.
  4. iOS bleibt ungeprüft (Beschluss 03.12.).

---

## 2. „Game feel“ und „Juice“

### 2.1 Belege
- [B] Ursprung des Begriffs im Vortrag „Juice It or Lose It“ (Jonasson, Purho, GDC Europe 2012): kleine Kniffe machen jedes Spiel
  befriedigender. [GDC Vault](https://gdcvault.com/play/1016487/Juice-It-or-Lose)
- [B] Gegenstimme „Don't Juice It or Lose It“ (Folmer Kelly, GDC Europe 2014): Glanz kann Eintauchen schwächen; Beispiele:
  Verläufe auf begrenzten Paletten, Staubwolken, wo kein Staub ist, federnde Bewegung bei harten Steinen.
  [GDC Vault](https://gdcvault.com/play/1020861/Don-t-Juice-It-or)
- [B] Nijman (Vlambeer): Bildschirm wackelt leicht **entgegen** der Schussrichtung; 30 kleine Änderungen, jede macht es etwas besser.
  [Game Developer, 02.01.2014](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games)
- [B] Hicks (Doktorarbeit, Lincoln 2020): Verzierungen steigern den wahrgenommenen visuellen Reiz; Wirkung hängt von Umsetzung und
  Zusammenhang ab; keine bessere Leistung, aber Spieler *fühlen* sich besser. Zitiert Kao: Juice hilft nur, solange er nicht
  überwältigt. [Hicks 2020 (PDF)](https://core.ac.uk/download/492524999.pdf)
- [B] „Juicy Haptic Design“ (CHI 2021, 38 Personen, Breakout): Vibration verbesserte das Spielerlebnis gegenüber keiner;
  wenig und viel unterschieden sich kaum. Haptik muss **exakt** mit dem Bild synchron sein, Energie des Objekts zeigen und in Stärke
  und Schärfe variieren. Antizipation, Staging, Nachschwingen, Übertreibung profitierten.
  [Uni Waterloo, Haptic Experience Lab](https://uwaterloo.ca/haptic-experience-lab/projects/juicy-haptic-design-vibrotactile-embellishments-can-improve)
- [B] Apple HIG Motion: Bewegung zweckvoll; optional machen und nie einziges Signal (Haptik, Ton dazu); Rückmeldung **kurz und
  präzise**, genau an die Aktion gebunden; Bewegung abbrechbar, nie auf Animation warten lassen; Spiele 30–60 fps konstant;
  keine dauerhaften Schwingungen um 0,2 Hz (visionOS).
  [Apple HIG: Motion](https://developer.apple.com/design/human-interface-guidelines/motion)

### 2.2 Was hochwertig wirkt, was billig [A, aus 2.1]
| Hochwertig | Billig |
|---|---|
| Bewegung folgt Physik des Materials (Holz: kurzer, harter Stopp; Kunststoff: kleiner Rückprall) | Gleiches Federn für alles (Kelly) |
| Bild, Ton, Vibration im selben Augenblick (CHI 2021) | Ton ein Bild zu spät (setTimeout) |
| Stärke folgt Energie (Fallhöhe → Lautstärke, Rückprall, Vibration) | Jedes Ereignis gleich laut |
| Kleine Abweichung je Wiederholung (Tonhöhe, Winkel) | Maschinengewehr-Gleichklang |
| Antizipation vor großen Aktionen (Rad zieht 4° zurück, bevor es losdreht) | Sofortstart ohne Ausholen |
| Nachschwingen von Anbauteilen (Zeiger, Klapper) | Starre Teile |
| Feier kurz, überspringbar | Lange Siegesanimation, die blockiert (Apple) |
| Wenige, gezielte Partikel in Spielfarben | Regenbogen-Konfetti bei jedem Kleinsieg |
| Wackeln gerichtet, 2–4 px, ≤ 150 ms | Zufallswackeln, groß, lang |

### 2.3 Dauer- und Kurvenwerte [A]
Grundlage: Apple „kurz und präzise“, Chrome-Beispiele, unsere Messung des Steinfalls. Material-3-Tokens wären eine zweite Quelle,
konnten aber nicht abgerufen werden [offen].
- Tippen/Antippen-Antwort: 80–120 ms, `transform: scale(0.96)` hin, Feder zurück (Steifigkeit 600, Dämpfung 30 → kaum Überschwingen).
- Auswahl/Hervorheben: 150–200 ms, ausklingende Kurve.
- Stein fällt: Fallzeit ∝ √Höhe (so schon in `vier/bewegung.ts`); Aufprall-Stauchung `scale(1.08, 0.90)` mit Ursprung unten,
  60–80 ms, dann Feder zurück (Steifigkeit 500, Dämpfung 18); Rückprall ≤ 7 % der Höhe (wie heute).
- Rad: Ausholen 120 ms −4°; Lauf 3,6–5,6 s; Auslauf mit konstanter Reibung entspricht quadratischem Abbremsen
  `1-(1-u)^2`; das heutige `^4` hat einen sehr langen Schleich-Schluss. Vorschlag `^3` als Mitte. Am Ende 1–2° Rückfedern,
  wenn der letzte Stift den Zeiger zurückdrückt (Feder 300/12, 300 ms).
- Zeiger-Klapper: Ausschlag ∝ Drehgeschwindigkeit, 6–18°, Feder 420/14 (wie heute), aber nie zwei Wipp-Animationen übereinander
  (neue ersetzt alte: `composite: 'replace'`).
- Karte umdrehen: 280–340 ms, `rotateY` mit `perspective: 800px`, Hälfte-Wechsel bei 50 %, kleine Anhebung `translateZ`/Schatten.
- Würfel: 600–900 ms rollen, 2–3 kleiner werdende Abpraller.
- Sieg: Hervorhebung der Gewinnlinie 400 ms, Konfetti ≤ 1,2 s, jederzeit durch Tippen beendbar.
- Wackeln (Fehler, Wucht): 2–4 px, gerichtet, 3 Ausschläge, ≤ 150 ms.
- Lichtblitz: ≤ 1 je Sekunde; WCAG-Grenze ist 3 Blitze pro Sekunde
  ([web.dev: Animation and motion](https://web.dev/learn/accessibility/motion)).

### 2.4 Weniger Bewegung
- [B] WCAG 2.3.3 (AAA): durch Interaktion ausgelöste Bewegung muss abschaltbar sein, außer sie ist wesentlich. Parallax und
  Bewegung, die über das Scrollen hinausgeht, sind typische Auslöser für Schwindel.
  [W3C: Understanding 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)
- [B] web.dev: auch Mikro-Bewegung entfernen; Nutzer steuern lassen.
  [web.dev](https://web.dev/learn/accessibility/motion)
- [B] Svelte 5 bietet `prefersReducedMotion` (ab 5.7) sowie `Spring`/`Tween` (ab 5.8).
  [Svelte: svelte/motion](https://svelte.dev/docs/svelte/svelte-motion)
- [A] Regel: Bei „weniger Bewegung“ **Ortswechsel** (translate, rotate, scale, Wackeln, Partikel, Kamera) aus; stattdessen Überblendung
  ≤ 150 ms (`opacity`). Rad: Ergebnis sofort, Feld leuchtet auf. Stein: erscheint mit Überblendung an der Zielstelle. **Ton und
  Vibration bleiben** (Apple: Bewegung nie einziges Signal). Einstellung der App und Systemeinstellung beide beachten (so schon).

---

## 3. Zentrales Effektmodul für Svelte

### 3.1 Belege zu Bausteinen
- [B] Svelte-Attachments (`{@attach}`, ab 5.29): laufen beim Einhängen, laufen bei Zustandsänderung neu, geben Aufräumfunktion zurück,
  die auch beim Entfernen läuft. [Svelte: @attach](https://svelte.dev/docs/svelte/@attach). Unser Svelte: 5.60.1.
- [B] Web-Audio-Quellknoten sind Einweg; Zeitplanung mit `AudioParam`-Methoden statt `value`.
  [MDN: Web Audio best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)

### 3.2 Schnittstelle [A]
Ein Eingang je **Ereignis**, nicht je Technik. Das Spiel sagt *was* passierte; das Modul entscheidet Bild, Ton, Haptik.
So ändert eine Verbesserung alle Spiele (Wunsch des Nutzers).

```ts
// src/ui/effekt/index.ts – einziger Import für Spiele
effekt('stein-faellt', { el, hoehe, x });      // plant Fall + Stauchung + Aufprall-Ton + Vibration, gibt Promise zurück
effekt('rad-dreht', { scheibe, zeiger, von, bis, dauer, felder }); // plant Scheibe, Zeiger-Keyframes, alle Stift-Klicks
effekt('wuerfel', { el, augen });
effekt('karte-dreht', { el });
effekt('sieg', { linie: [el1, el2, …] });       // Licht über Linie, Fanfare, kurzes Konfetti in Spielfarben
effekt('fehler', { el });                       // gerichtetes Wackeln, weiches „Bonk“, Doppelvibration
effekt('knopf', { el });                        // Druck + Klick (Attachment {@attach druck} für alle Knöpfe)
```
Darunter getrennte, testbare Teile:
- `bewegung.ts` (vorhanden): `bewege`, `wippe`, `feder`, `easing`. Ergänzen: `stauche(el, staerke)`, `wackle(el, richtung)`,
  `keyframesAusZeiten(zeiten, ausschlag)` für Zeiger.
- `klang.ts` (in Arbeit): Rezepte mit Parametern `staerke`, `panorama`, `zeit` (Audio-Zeit!). Neu: `plane(rezept, inSekunden)`.
- `partikel.ts`: eine Canvas-Ebene, fester Vorrat, echte Zeitdifferenz.
- `haptik.ts`: aus `rueckmeldung.ts` herausgelöst.
- `ereignisse.ts`: Tabelle Ereignis → Zusammenstellung. Einziger Ort für Stärken und Dauern.
- Einstellungen: `ton`, `vibration`, `weniger` (vorhanden) plus **Effektstärke** (aus / dezent / voll) und **Lautstärke** (0–100 %).

### 3.3 Takt: Bild und Ton aus einer Uhr [A]
- Bewegung als Web Animation planen; Ereigniszeiten (Aufprall, Stift) **vorher** aus der Kurve berechnen.
- Töne zu `ctx.currentTime + t` planen. Für das Rad: Kurve `θ(u)` umkehren (Bisektion), Zeit je Stift `k·seg` → Liste → alle Klicks
  vorab planen (bei 7 Runden × 24 Feldern ≈ 170 Klicks; bei sehr dichten Stellen Klicks unter 12 ms Abstand zusammenfassen).
  Lautstärke je Klick ∝ Winkelgeschwindigkeit zu diesem Zeitpunkt.
- Zeiger: *eine* `animate()` mit Keyframes an denselben Zeitpunkten (Offset = t/Dauer) → läuft im Compositor.
- Abbruch (Seite verlassen): `Animation.cancel()`, geplante Klänge über einen gemeinsamen Gain je Ereignis stummschalten und trennen.
- Vibration lässt sich nicht im Audio-Takt planen; `setTimeout` mit Vorlauf ist hier hinnehmbar (CHI 2021 verlangt Gleichzeitigkeit;
  10–20 ms Versatz [offen] ob spürbar).

### 3.4 Partikel ohne Speicherlecks [A]
- Fester Vorrat (z. B. 160 Teile) als Struktur aus `Float32Array` (x, y, vx, vy, Winkel, Drehung, Alter, Farbe-Index).
  Kein `filter()`, kein `new` je Bild.
- Zeitschritt aus rAF-Zeitstempel, begrenzt auf 32 ms (sonst Sprünge nach Tab-Wechsel).
- `setTransform(cos, sin, -sin, cos, x, y)` statt `save/translate/rotate/restore`.
- Farben aus CSS-Variablen des Stils (`--akzent`, `--stein1`, `--stein2`, `--gut`) einmal je Ausbruch lesen.
- Ebene bei Leerlauf entfernen (so schon), bei `visibilitychange` (versteckt) sofort leeren.
- Menge abhängig von gemessener Bildzeit: wenn die letzten 30 Bilder im Mittel > 20 ms, Menge halbieren.

### 3.5 Aufräumen allgemein [A]
- Web Animations: nach Ende `commitStyles()` + `cancel()` (so in `bewege`), sonst sammeln sich gefüllte Animationen.
- Audio: ein `AudioContext` (so schon); Quellknoten trennen sich nach `stop()` selbst los; Filter/Panner hängen nur an ihnen.
  Bei verstecktem Tab `ctx.suspend()`, beim Zurückkehren `resume()` (Akku).
- Svelte: jedes Effekt-Attachment gibt eine Aufräumfunktion zurück.
- Test (Vitest): reine Teile prüfen — `feder()` endet bei 1, `easing()` liefert gültiges `linear()`, Stift-Zeiten steigen streng,
  Klicks pro Sekunde ≤ Grenze, Vorrat läuft nie über.

---

## 4. Klang

### 4.1 Rahmenbedingungen im Browser
- [B] Ton ohne vorherige Nutzergeste wird blockiert; `navigator.getAutoplayPolicy("audiocontext")` fragt das ab; Firefox kann
  Web Audio bis zur „sticky activation“ sperren. [MDN: Autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)
- [B] Kontext in einer Geste erzeugen oder fortsetzen (`resume()`).
  [MDN: Best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)
- [B] `latencyHint: 'interactive'` ist Standard und wählt die kleinste Latenz ohne Aussetzer; tatsächliche Latenz in `baseLatency`
  prüfen. [MDN: AudioContext()](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/AudioContext)
- [B] **iOS-Stummschalter:** Web Audio ist bei stummem iPhone stumm, weil der Standardtyp `ambient` ist; mit
  `navigator.audioSession.type = 'playback'` (ab iOS 17) spielt es trotzdem. [WebKit Bug 237322](https://bugs.webkit.org/show_bug.cgi?id=237322)
- [B] `ambient` mischt sich mit anderem Ton; `playback` ist exklusiv und pausiert andere Wiedergabe (Musik).
  [MDN: AudioSession.type](https://developer.mozilla.org/docs/Web/API/AudioSession/type).
  Audio Session API nur in Safari/iOS ab 16.4, nicht Chrome/Firefox.
  [web-features: audio-session](https://web-platform-dx.github.io/web-features-explorer/features/audio-session)
- [A] Bei `ambient` bleiben (so heute): respektiert Stummschalter, unterbricht keine Musik. Kein „Ton trotz Stumm“-Schalter.
- [B] Vibration: nur Chrome Android (ab 32); Firefox Android und Safari iOS nicht; negative Standardposition.
  [web-features: vibration](https://web-platform-dx.github.io/web-features-explorer/features/vibration/)
  → Der iOS-Schalter-Trick in `rueckmeldung.ts` bleibt der einzige Weg auf dem iPhone; Firefox Android hat **keine** Haptik.

### 4.2 Synthese statt Samples – Belege
- [B] Material wird vor allem über die **Abklingrate** erkannt, weniger über die Frequenz (etwa doppelter Einfluss). Modell: Summe
  gedämpfter Sinusschwingungen `y(t) = Σ A_k e^(−f_k t/τd) sin(2π f_k t)`; Zeit bis 1/e = `τd / f`. Grenzwerte
  log τd ≈ 0,46 Gummi, 0,50 Holz, 2,10 Glas, 2,65 Stahl.
  [Klatzky, Pai, Krotkov 2000](https://www.cs.ubc.ca/labs/lci/papers/docs2000/pai-KlaPai00.pdf)
- [B] Modale Synthese (FoleyAutomatic): Bank gedämpfter Oszillatoren. Härte über Kontaktdauer (Kraftform `1−cos`). Harte Kontakte
  klingen „zu sauber“ → kurze Impulsfolgen an den stärksten Moden (Mikro-Stöße); vier Moden reichten für überzeugende Stöße.
  Rollen: tiefpassgefiltertes Rauschen bzw. Gammaton-Filter. Glocke mit 20 Moden; 800 Moden in Echtzeit auf 900-MHz-PC.
  [van den Doel, Kry, Pai, SIGGRAPH 2001](https://www.cs.mcgill.ca/~kry/pubs/foleyautomatic/foleyautomatic.pdf)
- [B] Farnell, *Designing Sound* (MIT Press), Schalter-Klick: Rauschen → Bandpass 5000 Hz, Q 12, Anstieg 1 ms, Abklingen 20 ms.
  Druckknopf: vier Teil-Klicks bei 0 / 30 / 140 / 150 ms (4000 / 3000 / 4000 / 7000 Hz, Q 8, Abklingen 20–50 ms) in einen
  Körper-Resonator (Bandpass 700 Hz, Q 3, Rückkopplung 0,1).
  [Farnell, Practical 19 Switches](https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/practical19.html)
- [B] Farnell, springender Ball: Abstand der Sprünge schrumpft linear von 300 ms gegen 0 über 3 s; Abklingzeit je Sprung 2/3 des
  Abstands; Grundton 80 Hz plus Tonhöhensprung im Anschlag.
  [Farnell, Practical 7 Bouncing Ball](https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/practical07.html)
- [B] Mini Metro: Klänge an Spielereignisse gebunden, auf einen musikalischen Raster (Sechzehntel, Triolen) gelegt; Anzahl gleichzeitiger
  Ereignisse begrenzt; Harmonie je Stadt.
  [Designing Sound: Interview Disasterpeace, 2016](https://designingsound.org/2016/02/18/the-programmed-music-of-mini-metro-interview-with-rich-vreeland-disasterpeace)
- [B] Faltungshall per `ConvolverNode`; `normalize` skaliert die Impulsantwort.
  [MDN: ConvolverNode](https://developer.mozilla.org/en-US/docs/Web/API/ConvolverNode)

### 4.3 Kette und Lautheit [A]
`klang.ts` hat sie schon: Eingang → trocken + Hall (Rauschen × Abfall, Stereo) → Kompressor → Ausgang. Ergänzen:
- **Master-Lautstärke** aus Einstellung vor dem Kompressor; **Begrenzer** als zweite Stufe (Schwelle −3 dB, Verhältnis 20, Attack 1 ms),
  damit Fanfare + Konfetti + Klicks nie übersteuern.
- **Panorama aus der Bildschirmposition**: `pan = 0,6 · (x / Breite · 2 − 1)`. Stein links klingt links.
- **Stärke = Energie**: Lautstärke ∝ √(Fallhöhe), Klapper ∝ Winkelgeschwindigkeit.
- **Streuung**: Tonhöhe ±3–4 %, Lautstärke ±1 dB (so schon in `streu`).
- **Dichte begrenzen** (Mini Metro): höchstens 1 gleiches Rezept je 12 ms, höchstens ~24 Stimmen gleichzeitig.
- **Klickfrei**: Hüllkurve immer ab 0,0001, Anstieg ≥ 1,5 ms, `stop()` erst nach Ausklingen (so schon).
- **Tonalität**: Melodische Rückmeldungen (dran, gut, Fanfare) in einer Tonart je Spiel (z. B. C-Dur Pentatonik), damit sie sich nie
  beißen.

### 4.4 Rezepte (konkret) [A, Zahlen aus 4.2 abgeleitet]
Regel für Moden: Abklingdauer bis −78 dB (`ab` in `huelle`, ca. 9 Zeitkonstanten) = `9 · τd / f`.
Holz τd ≈ 3,2 → bei 185 Hz `ab` ≈ 0,155 s, bei 540 Hz ≈ 0,053 s, bei 1230 Hz ≈ 0,023 s.
`klang.ts → holz` nutzt 0,09 / 0,06 / 0,035 s: Grundmode etwas kurz, obere etwas lang → klingt eher nach Kunststoff. Für alle Moden
**dasselbe τd** nehmen; Material nur über τd wählen.

1. **Stein setzt auf Holz** (Vier, Mühle, Dame): Anschlag = Rauschen Bandpass 2,5–4 kHz, Q 2, 3–5 ms (Mikro-Stöße), plus 3–4 Moden
   unharmonisch (z. B. f, 2,9 f, 6,6 f; f = 160–220 Hz je Stein gestreut), τd = 3,2. Rückprall: zweiter Anschlag nach Fallkurve,
   Lautstärke × 0,25, ohne tiefste Mode.
   **Kunststoff-Chip in Kunststoffrahmen** (Vier in einer Reihe ist im Original Kunststoff): τd ≈ 15–30 (zwischen Holz und Glas;
   Wert [offen], nach Gehör stimmen), Grundmode höher (350–600 Hz), dazu ein kurzes Rasseln (2–3 Anschläge im Abstand 15–25 ms),
   weil der Stein in der Spalte an den Wänden anschlägt.
2. **Würfel rollen**: 6–10 Anschläge, Abstand schrumpft (Farnell-Ball: von ~120 ms gegen 20 ms), Lautstärke fällt, Panorama wandert
   leicht; jeder Anschlag = Rauschen Bandpass 1,5–3 kHz, Q 2,5, 20 ms + eine Mode 600–1400 Hz, τd = 3,2 (Holztisch).
   Darunter Rollgeräusch: Rauschen Tiefpass 600 Hz, sehr leise (−24 dB), 0,4 s. Letzter Anschlag + 1–2 winzige Nachklicks.
3. **Rad-Stift (Klapper)**: Farnell-Klick: Rauschen → Bandpass 3,5–4,5 kHz, Q 8, Anstieg 1 ms, Abklingen 15–20 ms; plus Körper:
   Bandpass 700 Hz, Q 3, −12 dB, 40 ms (Holzrad). Lautstärke ∝ Geschwindigkeit (Minimum 30 %). Tonhöhe sinkt mit Geschwindigkeit
   um bis 8 % (Zeiger schwingt weiter aus). Alle Klicks vorab im Audio-Takt planen (3.3).
4. **Gewinn-Fanfare**: 0,8–1,2 s. Dur-Arpeggio (1-3-5-8) im Abstand 70–90 ms als Marimba/Glocke (so in `klang.ts`), danach weiches
   Akkordbett mit sich öffnendem Tiefpass (600 → 2200 Hz), Hall-Anteil höher (−12 dB). Gewinnlinie: je Stein ein aufsteigender Ton
   der Tonleiter, synchron mit dem Aufleuchten. Kein Rechteck, kein Sägezahn ohne Filter.
5. **Fehler**: leise (−6 dB unter Normal), tief, kurz: Dreieck 230 → 140 Hz über 180 ms durch Tiefpass 900 Hz + Mode 116 Hz
   (so in `klang.ts`). Nie Summer/Rechteck (wirkt strafend und billig).
6. **Karte umdrehen**: Wisch = Rauschen Bandpass Q 1,4, Mitte 900 → 3400 Hz über 110 ms (so in `klang.ts`); dazu bei Ende der
   Drehung ein leiser Papier-Tipp (Rauschen Hochpass 2 kHz, 8 ms). Ton an Bild-Mitte (50 %) koppeln.
7. **Knopfdruck**: zwei Teile wie ein echter Taster (Farnell): Drücken bei `pointerdown` (4 kHz, Q 8, 20 ms), Loslassen bei `pointerup`
   (3 kHz, 50 ms, −6 dB). Sehr leise (Knöpfe sind häufig; Apple: häufige Interaktionen zurückhaltend).

### 4.5 Kleine Samples als Alternative
- [B] Kenney bietet Klangpakete u. a. „Casino Audio“ (Würfel, Karten, Chips), „Interface Sounds“, „UI Audio“.
  [kenney.nl Casino Audio](https://kenney.nl/assets/casino-audio), [Interface Sounds](https://kenney.nl/assets/interface-sounds).
  Lizenz CC0 laut Kenney – auf der Seite vor Übernahme prüfen [offen, nicht abgerufen].
- [B] Safari: WebM-Opus in `<audio>` lief laut Entwicklern ab Safari 17.4 durchgehend; **für `decodeAudioData` gibt es keinen
  Beleg**; der WebKit-Fehler ist offen. [WebKit Bug 183852](https://bugs.webkit.org/show_bug.cgi?id=183852)
- [A] Empfehlung: **Synthese bleibt Standard** (0 Byte, keine Lizenzfrage, Parameter je Ereignis). Samples nur, wenn ein Rezept nach
  Hörtest nicht reicht (am ehesten Würfel und Karten). Dann je Datei ≤ 15 KB, Mono, 0,1–0,4 s; Format für alle Browser via
  `decodeAudioData`: **MP3 oder AAC (m4a)**, nicht nur Opus. Eigene Datei `LIZENZEN-KLANG.md` mit Quelle je Datei.

---

## 5. Hochwertige Gestaltung

### 5.1 Belege aus erfolgreichen Spielen
- [B] Monument Valley: Vorbilder Escher, japanisches Blumenstecken, Low-Poly-3D; Bild tief mit Spiel, Geschichte und Gestaltung
  verwoben (Ken Wong, GDC 2015). [Game Developer](https://gamedeveloper.com/production/video-crafting-the-striking-art-style-of-i-monument-valley-i-)
- [B] Alto's Odyssey (Harry Nesbitt): „Wie weit kann man eine Form vereinfachen, bis nur ihr Wesen bleibt“; hellere, mutigere Farben;
  lebendige Welt durch kleine Details; Eindruck statt Detail; viel Wirkung aus wenigen Bausteinen.
  [Game Developer: Road to the IGF](https://www.gamedeveloper.com/business/road-to-the-igf-team-alto-s-i-alto-s-odyssey-i-)
- [B] Alto's Adventure: dynamisches Licht und Wetter als lebendige Welt.
  [80.lv](https://80.lv/articles/altos-adventure-a-game-with-style)
- [B] Mini Metro: Ton aus dem Spielgeschehen (s. 4.2).
- [B] Kelly: Verzierung muss zum Zusammenhang passen (s. 2.1).
- [B] **Lizenzfalle Lichess:** Figurensätze cburnett und merida sind GPLv2+, viele weitere CC BY-NC-SA (nicht frei für uns), Brett-
  Bilder und Klänge AGPLv3+. Erlaubt wären z. B. MIT (fantasy, spatial, celtic), CC0 (rhosgfx), Apache (chessnut), CC BY 4.0.
  [lila COPYING.md](https://github.com/lichess-org/lila/blob/master/COPYING.md). Für uns gilt: keine GPL → nichts von Lichess
  übernehmen, ohne die Zeile zu prüfen.
- [offen] NYT Games (Wordle, Pips), chess.com, Board Game Arena, Apple-Arcade-Titel: Quellen gefunden
  ([Creative Review zu NYT Games](https://www.creativereview.co.uk/new-york-times-games-wordle-crossplay-design-jonathan-knight/),
  [Creative Boom zu Pips](https://www.creativeboom.com/news/the-new-york-times-launches-its-first-original-logic-puzzle-pips/)),
  aber wegen Abruflimit nicht gelesen. Nicht als Beleg verwenden, bis gelesen.

### 5.2 Billig vs. hochwertig [A, aus 5.1 und 2.1]
| Merkmal | Billig | Hochwertig |
|---|---|---|
| Farbe | Volle Regenbogen-Sättigung (heute: Rad, Konfetti) | Kuratierte Palette je Stil, 1 Akzent, Sättigung gestaffelt |
| Licht | Flach oder zufällige Schatten | **Eine** Lichtquelle (oben links) für alles: Glanz oben links, Schatten unten rechts |
| Material | Reine Flächenfarbe | Weicher Verlauf (±6 % Helligkeit), Innenschatten bei Mulden, Glanzkante bei Erhebungen |
| Tiefe | Gleiches Gewicht überall | 3 Ebenen: Tisch (Grund), Brett (erhaben), Steine (höher, Kontaktschatten) |
| Körnung | — | Ganz leichte Körnung (2–4 % Deckkraft) auf Tisch/Brett, statisch |
| Typografie | Viele Gewichte, Systemschrift ohne Zahlenbreite | 1 Familie, 2 Gewichte, `tabular-nums` für Punkte (so schon) |
| Symbole | Gemischte Stile | Ein Strichmaß (z. B. 2 px bei 24 px), gleiche Ecken |
| Bewegung | Lineare oder gleiche Kurven | Materialgerecht (2.2) |
| Ton | Sinus-Piep | Material-Klänge (4.4) |

### 5.3 Umsetzung leicht und schnell (SVG/CSS) [A]
- **Steine** (Vier, Dame, Mühle): ein SVG-`<symbol>` je Steinfarbe, einmal definiert, per `<use>` wiederverwendet:
  `radialGradient` (Mitte 35 %/30 %, hell +12 % → Grundfarbe → dunkel −10 % am Rand), innerer Ring (Riffelung als `stroke-dasharray`
  mit 8 % Deckkraft), kleiner Glanzfleck (Ellipse weiß 25 %). Kontaktschatten = eigener Kreis, `fill` schwarz 18 %, leicht versetzt,
  **ohne Filter** (weicher Rand per `radialGradient` statt `blur`).
- **Brett**: Fläche mit linearem Verlauf (oben +4 %, unten −4 %); Löcher mit Innenschatten = `radialGradient` im Loch (Rand dunkler).
  Oberkante 1 px Licht (weiß 15 %), Unterkante 1 px Schatten.
- **Körnung**: [B] SVG `feTurbulence` erzeugt Rauschen
  ([MDN: feTurbulence](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feTurbulence)).
  [A] **Nicht live** als Filter über bewegten Teilen (Filter kosten, s. 1.1). Einmal beim Start in ein 128×128-Canvas rendern →
  `toDataURL()` → als `background-image` kacheln, Deckkraft 3 %. Kein Netz, keine Datei.
- **Rad**: Palette statt 9 Regenbogenfarben: 6 Farben aus dem Stil (Akzent, Stein 1/2, Gut, zwei Neutrale) in zwei Helligkeiten;
  Rand als Metall (konischer Verlauf `conic-gradient` im HTML-Rahmen, ruht); Stifte mit Glanzpunkt; Nabe mit Verlauf;
  Glanz-Ebene ruht über der drehenden Scheibe (so schon).
- **Miniaturen** (`miniaturen.ts`): gleiche Lichtregel (Verlauf im Hintergrund, Kontaktschatten unter Hauptform), gleiche
  Strichstärke; Farben aus 6–8 Spielfamilien-Tönen statt freier Hex-Werte.
- **Knöpfe**: heute schon Glanzkante + Unterkante; gut. Druck: `translateY(2px)` + Schatten weg (so schon).
- **Hell/Dunkel**: Im Dunkeln Schatten schwächer, Glanz schwächer, dafür feine helle Kante (1 px, 8 %).
- Alles per CSS-Variablen je Stil (Ruhe, Spieltisch, Bauhaus). Bauhaus bewusst ohne Verlauf und Körnung (flach ist dort Absicht).
- Gestaltung nur nach Freigabe von Entwürfen (CLAUDE.md). Vorschlag: 3 Entwürfe für Vier und Rad (flach-ruhig / Material / Spieltisch).

---

## 6. Priorisierte Umsetzungsliste (mit Werten)

| # | Was | Werte | Warum zuerst |
|---|---|---|---|
| 1 | Rad: Stift-Zeiten vorab aus Kurve, Klicks im Audio-Takt planen, Zeiger als eine Keyframe-Animation; `klang.stift` statt Sinus | Klapper: BP 3,5–4,5 kHz, Q 8, 1/18 ms + Körper 700 Hz Q 3; Laut ∝ Geschw.; Zeiger 6–18°, Feder 420/14; Klicks < 12 ms zusammenfassen | Nutzer nannte Rad ausdrücklich; heute Rasterung auf Bildtakt |
| 2 | `rueckmeldung.melde()` auf `klang.ts` umstellen (eine Kette für alles) | Master-Gain + Begrenzer −3 dB; Streuung ±4 % / ±1 dB | Eine Änderung verbessert alle 39 Spiele |
| 3 | Vier: Aufprall-Ton im Audio-Takt, Stauchung, zweiter Rückprall hörbar, Panorama aus Spalte | Stauchung `scale(1.08,0.90)` 70 ms, Ursprung unten; Ton-Laut ∝ √Höhe; Rückprall × 0,25; pan = 0,6·(2x/B−1) | Nutzer nannte Steinfall ausdrücklich |
| 4 | Material-Regel für Moden (gleiches τd) in `klang.ts` | Holz τd 3,2 → `ab = 9·τd/f`; Kunststoff τd 15–30 (nach Gehör) | Klang wirkt sofort „echt“ |
| 5 | Zentrales `effekt(ereignis, …)` + Einstellungen Effektstärke/Lautstärke | aus / dezent / voll; 0–100 % | Wunsch: nicht jedes Spiel umbauen |
| 6 | Partikel neu: Vorrat, echte Zeit, Farben aus Stil, Menge nach Bildzeit | 160 Teile Vorrat; dt ≤ 32 ms; halbieren bei Mittel > 20 ms; Konfetti ≤ 1,2 s, abbrechbar | Fehler bei 120 Hz; Regenbogen wirkt billig |
| 7 | `blitz()` auf Überlagerung mit `opacity` | 0 → 0,5 → 0 in 240 ms, ≤ 1 je s | `box-shadow` malt jedes Bild |
| 8 | Weniger Bewegung: Ortswechsel → Überblendung, Ton/Haptik bleiben | Überblendung ≤ 150 ms | WCAG 2.3.3, Apple |
| 9 | Messpaket in Playwright (Chrome + Firefox) | Bilder > 1,5 × Takt < 1 %; LoAF = 0 während Bewegung; CPU-Drosselung 4× | Ohne Messung kein Beleg „flüssig“ |
| 10 | Gestaltungs-Entwürfe (3 je Vier und Rad) mit Licht/Material/Körnung | Verlauf ±6 %; Körnung 3 %, statisch; 1 Lichtquelle oben links; Kontaktschatten 18 % ohne Filter | Erst Freigabe, dann bauen |
| 11 | Antizipation und Rückfedern am Rad | −4° in 120 ms vor Start; Auslauf `1-(1-u)^3`; am Ende 1–2° zurück, 300 ms | Feinschliff |
| 12 | Würfel- und Kartenrezepte, Knopf zweiteilig | s. 4.4 | Für kommende Spiele |
| 13 | Offene Quellen nachlesen: NYT Games, chess.com, BGA, Material 3 Motion, Kenney-Lizenz | — | Abruflimit in dieser Sitzung |
