<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Miniatur eines Spiels: kleines Bild des Spielfelds als Symbol (eigene SVG-Zeichnung aus miniaturen.ts). -->
<script lang="ts">
  import type { SpielEintrag } from '../spiele/katalog';
  import { miniatur } from '../spiele/miniaturen';
  let { spiel, groesse = 44 }: { spiel: SpielEintrag; groesse?: number } = $props();
  const svg = $derived(miniatur(spiel.id, spiel.farben));
</script>

<span class="mini" style:width="{groesse}px" style:height="{groesse}px" aria-hidden="true">
  <!-- eigene, feste Zeichnung aus dem Quelltext, keine Eingabe von außen -->
  {@html `<svg viewBox="0 0 48 48" width="${groesse}" height="${groesse}">${svg}</svg>`}
</span>

<style>
  .mini { display: inline-flex; flex: none; border-radius: calc(var(--r2) - 2px); overflow: hidden;
    box-shadow: 0 0 0 1px rgb(0 0 0 / 0.08) inset, 0 1px 2px rgb(0 0 0 / 0.12); }
  :global(.mini svg) { display: block; }
</style>
