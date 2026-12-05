<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Glanz- und Schattenebene für runde Teile in SVG (Steine, Kugeln). Liegt über einem Kreis gleicher Lage und Größe.
     Flach blendet sie aus (CSS), plastisch und Foto-3D zeigen sie mit unterschiedlicher Stärke. Kein Filter, kein Neuzeichnen. -->
<script lang="ts">
  let { cx, cy, r, schatten = true }: { cx: number; cy: number; r: number; schatten?: boolean } = $props();
</script>
{#if schatten}<ellipse class="kontakt" cx={cx + r * 0.05} cy={cy + r * 0.92} rx={r * 0.95} ry={r * 0.3} />{/if}
<circle class="glanz" {cx} {cy} {r} />
