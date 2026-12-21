// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Bildschirmtastatur (Nutzer 20.12.: „beim Einblenden der Tastatur durchweg eine Katastrophe“; Regel aus Split: beim
// Öffnen der Tastatur verschiebt sich nichts). Drei Teile:
//  1. <meta viewport interactive-widget=resizes-content> (index.html): Der Browser verkleinert das Layout um die Tastatur, statt die
//     Seite unter ihr wegzuschieben. Fest positionierte Blätter mit bottom: 0 sitzen so von selbst über der Tastatur.
//  2. Damit das Spiel darunter dabei nicht neu umbricht (Rad, Tafel würden schrumpfen und springen), merkt sich --rahmen-h die Höhe
//     ohne Tastatur; der Spielrahmen behält sie. Aktualisiert wird nur, solange kein Eingabefeld den Fokus hat (Drehen, Fenstergröße).
//  3. --tastatur = wie viel vom (gleich hohen) Spielrahmen unten verdeckt ist: Rahmenhöhe minus sichtbarer Bereich (visualViewport).
//     Blätter (ui/Blatt, absolut unten im Spiel, kein fixed) heben sich um genau diesen Betrag – in beiden Browser-Arten gleich.
const eingabe = (e: Element | null) => !!e && (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || (e as HTMLElement).isContentEditable);

export function tastaturBeobachten(): void {
  if (typeof window === 'undefined') return;
  const root = document.documentElement.style, vv = window.visualViewport;
  const hoehe = () => { if (!eingabe(document.activeElement)) root.setProperty('--rahmen-h', `${window.innerHeight}px`); };
  const verdeckt = () => {
    const rahmen = parseFloat(document.documentElement.style.getPropertyValue('--rahmen-h')) || window.innerHeight;
    const h = Math.max(0, Math.round(rahmen - (vv ? vv.height + vv.offsetTop : window.innerHeight)));
    root.setProperty('--tastatur', `${h}px`);
    root.setProperty('--sicht-h', `${Math.round(vv ? vv.height : window.innerHeight)}px`);
  };
  hoehe(); verdeckt();
  window.addEventListener('resize', () => { hoehe(); verdeckt(); });
  vv?.addEventListener('resize', verdeckt);
  vv?.addEventListener('scroll', verdeckt);
  // Tastatur zu: Fokus weg → wieder volle Höhe übernehmen
  document.addEventListener('focusout', () => setTimeout(() => { hoehe(); verdeckt(); }, 350));
}
