<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Umriss einer Würfelfigur von einer Seite: belegte Zellen als Quadrate. -->
<script lang="ts">
  let { zellen, groesse = 110 }: { zellen: string[]; groesse?: number } = $props();
  const pkt = $derived(zellen.map((z) => z.split(',').map(Number) as [number, number]));
  const n = $derived(Math.max(3, ...pkt.map((p) => Math.max(p[0], p[1]) + 1)));
</script>
<svg viewBox="-0.2 -0.2 {n + 0.4} {n + 0.4}" width={groesse} height={groesse} aria-hidden="true">
  {#each Array(n) as _, i (i)}{#each Array(n) as _, j (j)}<rect x={i} y={j} width="1" height="1" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width=".04" />{/each}{/each}
  {#each pkt as [x, y], k (k)}<rect x={x + 0.06} y={y + 0.06} width=".88" height=".88" rx=".12" fill="currentColor" />{/each}
</svg>
