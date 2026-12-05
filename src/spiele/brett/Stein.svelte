<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Spielstein für Brettspiele (SVG-Gruppe): Farbe plus Form, damit beide Seiten auch ohne Farbsehen unterscheidbar
     sind: Spieler 1 voll, Spieler 2 mit hellem Ring innen. Dame: zweiter Stein darunter (wie auf dem echten Brett) und eine Krone. -->
<script lang="ts">
  import Glanz from '../../ui/Glanz.svelte';
  let { x, y, r = 34, p, dame = false, leise = false }: { x: number; y: number; r?: number; p: number; dame?: boolean; leise?: boolean } = $props();
  const farbe = $derived(p === 0 ? 'var(--stein1)' : 'var(--stein2)');
</script>

<g class="stein" opacity={leise ? 0.45 : 1}>
  <!-- Kontaktschatten und Glanz aus der Material-Schicht (Verläufe, kein Filter); Flach blendet beides aus -->
  <Glanz cx={x} cy={y + (dame ? r * 0.22 : 0)} {r} licht={false} />
  {#if dame}
    <circle cx={x} cy={y + r * 0.22} {r} style:fill="color-mix(in srgb, {farbe} 72%, black)" />
    <Glanz cx={x} cy={y + r * 0.22} {r} schatten={false} />
  {/if}
  <circle cx={x} cy={y} {r} fill={farbe} />
  <Glanz cx={x} cy={y} {r} schatten={false} />
  {#if p === 1}<circle cx={x} cy={y} r={r * (dame ? 0.8 : 0.55)} fill="none" stroke="var(--grund)" stroke-opacity="0.85" stroke-width={r * 0.14} />{/if}
  {#if dame}
    <path d="M{x - r * 0.42} {y + r * 0.22} L{x - r * 0.5} {y - r * 0.28} L{x - r * 0.2} {y - r * 0.02} L{x} {y - r * 0.4} L{x + r * 0.2} {y - r * 0.02} L{x + r * 0.5} {y - r * 0.28} L{x + r * 0.42} {y + r * 0.22} Z"
      fill="var(--grund)" fill-opacity="0.92" />
  {/if}
</g>
