<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Blatt von unten (Erklärung im Quiz, Lösen und Zusatzrunden im Glücksrad). Das eine gemeinsame Muster für alle Blätter.
     Kein `position: fixed; bottom: 0` (Firefox für Android verschiebt solche Leisten, während die Adressleiste ein- und ausfährt, und lässt
     sie dann springen). Stattdessen zieht das Blatt in den Blattplatz des Spielrahmens um (`.blattplatz`, letztes Kind der Spielfläche,
     `sticky` am unteren Rand, Höhe 0): Es liegt im Fluss der festen Spielfläche und bleibt unten, in jedem Browser. Ohne Spielrahmen
     (Tests, Proben) bleibt es an seinem Platz und ist `sticky` im Fluss.
     Geschlossen: nur `visibility: hidden` und `opacity: 0`, kein Wegschieben per `transform` (das vergrößerte den scrollbaren Bereich).
     Das Öffnen gleitet 12 px und blendet ein; bei „weniger Bewegung“ (--dauer 0) sofort. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { offen, klasse = '', rolle, beschriftung, live, children }: {
    offen: boolean; klasse?: string; rolle?: 'dialog'; beschriftung?: string; live?: 'polite'; children: Snippet;
  } = $props();
  function umziehen(el: HTMLElement) {
    const platz = el.closest('.rahmen')?.querySelector<HTMLElement>('.blattplatz');
    if (platz) platz.append(el);
    return () => el.remove();
  }
</script>

<div class="blatt {klasse}" class:offen inert={!offen} role={rolle} aria-modal={rolle ? 'false' : undefined} aria-label={beschriftung} aria-live={live} {@attach umziehen}>
  {@render children()}
</div>

<style>
  .blatt { position: absolute; left: 0; right: 0; bottom: var(--tastatur, 0px); /* über der Tastatur (ui/tastatur.ts); kein fixed (Firefox-Adressleiste) */ z-index: 25; max-width: 640px; margin: 0 auto; background: var(--flaeche);
    border-radius: var(--r3) var(--r3) 0 0; border: 2px solid var(--linie); border-bottom: 0; box-shadow: 0 -10px 30px rgb(0 0 0 / .24);
    padding: var(--a4) var(--a4) calc(var(--a4) + env(safe-area-inset-bottom)); max-height: min(62dvh, calc(var(--sicht-h, 100dvh) - 24px)); overflow-y: auto; overscroll-behavior: contain;
    opacity: 0; visibility: hidden; transition: opacity var(--dauer) ease-out, visibility 0s linear var(--dauer); }
  .blatt.offen { opacity: 1; visibility: visible; transition: opacity var(--dauer) ease-out, visibility 0s; animation: blatt-auf calc(var(--dauer) * 1.1) cubic-bezier(.2, .8, .2, 1); }
  @keyframes blatt-auf { from { transform: translateY(12px); } }
</style>
