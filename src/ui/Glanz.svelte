<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Glanz- und Schattenebene für runde Teile in SVG (Steine, Kugeln). Liegt über einem Kreis gleicher Lage und Größe.
     Flach blendet sie aus (CSS), plastisch und Foto-3D zeigen sie mit unterschiedlicher Stärke. Kein Filter, kein Neuzeichnen. -->
<script lang="ts">
  let { cx, cy, r, schatten = true, licht = true }: { cx: number; cy: number; r: number; schatten?: boolean; licht?: boolean } = $props();
</script>
{#if schatten}<ellipse class="kontakt" cx={cx + r * 0.05} cy={cy + r * 0.92} rx={r * 0.95} ry={r * 0.3} />{/if}
{#if licht}<circle class="glanz" {cx} {cy} {r} />
<circle class="kante" {cx} {cy} r={r * 0.94} fill="none" stroke-width={Math.max(1.5, r * 0.07)} />{/if}
