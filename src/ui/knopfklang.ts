// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Grundklang für jede Bedienung: ein feines Klicken bei jedem Knopf, überall gleich, ohne dass ein Spiel etwas tun muss.
// Ein einziger Zuhörer am Dokument (Erfassung). Entsperrt zugleich den Ton bei der ersten Berührung, damit spätere Zeitgeber hörbar sind.
import { spieleKlang, tonBereit } from './rueckmeldung';

let an = false;
export function knopfklangStarten(): void {
  if (an || typeof document === 'undefined') return;
  an = true;
  document.addEventListener('pointerdown', (e) => {
    tonBereit();
    const z = (e.target as Element | null)?.closest?.('button, [role="button"], a[href], summary, label.schalter');
    if (!z || (z as HTMLButtonElement).disabled || z.getAttribute('aria-disabled') === 'true' || z.hasAttribute('data-stumm')) return;
    spieleKlang('knopf', 0.7);
  }, { capture: true, passive: true });
}
