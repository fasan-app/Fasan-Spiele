<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Farbzeichen einer Person (Farbe plus Form, nie Farbe allein; Regelwerk 1.8, 5.6). -->
<script lang="ts">
  import { SPIELFARBEN, ZEICHEN } from '../../spiele/farben';
  let { farbe, gross = false }: { farbe: number; gross?: boolean } = $props();
  const f = $derived(Number.isInteger(farbe) && farbe >= 0 && farbe < SPIELFARBEN.length ? farbe : 0);
</script>

<span class="marke" class:gross style:background={SPIELFARBEN[f]} aria-hidden="true">{ZEICHEN[f]}</span>

<style>
  .marke { flex: none; width: 24px; height: 24px; border-radius: 50%; display: inline-grid; place-items: center; color: #111; font-size: 12px; line-height: 1; font-weight: 700; }
  .gross { width: var(--ziel); height: var(--ziel); font-size: 18px; }
</style>
