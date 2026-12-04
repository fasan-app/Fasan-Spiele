<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Würfelfigur in Schrägansicht (isometrisch). Verdeckte Flächen werden weggelassen, von hinten nach vorn gezeichnet.
     „vorn“ = links unten sichtbare Seite, „rechts“ = rechts unten (passend zu ansicht() in figuren.ts). -->
<script lang="ts">
  import { t } from '../../texte';
  import type { Figur, P } from './figuren';
  let { figur, farbe = '#3B82F6', seiten = false, groesse = 150 }: { figur: Figur; farbe?: string; seiten?: boolean; groesse?: number } = $props();
  const C = Math.cos(Math.PI / 6), S = 0.5;
  const pr = (x: number, y: number, z: number): [number, number] => [(y - x) * C, (x + y) * S - z];
  const belegt = $derived(new Set(figur.map((p) => p.join(','))));
  const flaechen = $derived.by(() => {
    const m = [0, 1, 2].map((a) => Math.min(...figur.map((p) => p[a]!)));
    const f = figur.map((p) => p.map((v, i) => v - m[i]!) as P).sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]) || a[2] - b[2]);
    const frei = (x: number, y: number, z: number) => !belegt.has([x + m[0]!, y + m[1]!, z + m[2]!].join(','));
    const out: { pkt: string; ton: number }[] = [];
    const poly = (q: [number, number, number][]) => q.map((p) => pr(...p).map((v) => v.toFixed(3)).join(',')).join(' ');
    for (const [x, y, z] of f) {
      if (frei(x, y, z + 1)) out.push({ ton: 0, pkt: poly([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]]) });
      if (frei(x + 1, y, z)) out.push({ ton: 1, pkt: poly([[x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x + 1, y, z + 1]]) });
      if (frei(x, y + 1, z)) out.push({ ton: 2, pkt: poly([[x, y + 1, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]]) });
    }
    return out;
  });
  const box = $derived.by(() => {
    const m = [0, 1, 2].map((a) => Math.max(...figur.map((p) => p[a]!)) - Math.min(...figur.map((p) => p[a]!)) + 1);
    const ecken = [0, m[0]!].flatMap((x) => [0, m[1]!].flatMap((y) => [0, m[2]!].map((z) => pr(x, y, z))));
    const xs = ecken.map((e) => e[0]), ys = ecken.map((e) => e[1]), r = seiten ? 1.1 : 0.3;
    return { x: Math.min(...xs) - r, y: Math.min(...ys) - 0.3, w: Math.max(...xs) - Math.min(...xs) + 2 * r, h: Math.max(...ys) - Math.min(...ys) + (seiten ? 1.2 : 0.6) };
  });
  const TOENE = [1, 0.78, 0.56];
</script>

<svg viewBox="{box.x} {box.y} {box.w} {box.h}" width={groesse} height={groesse * box.h / box.w} aria-hidden="true">
  {#each flaechen as f, i (i)}
    <polygon points={f.pkt} fill={farbe} style:filter="brightness({TOENE[f.ton]})" stroke="rgb(0 0 0 / .55)" stroke-width="0.04" stroke-linejoin="round" />
  {/each}
  {#if seiten}
    <text x={box.x + 0.15} y={box.y + box.h - 0.15} font-size="0.42" fill="currentColor" font-weight="700">{t('raumblick.vorn')}</text>
    <text x={box.x + box.w - 0.15} y={box.y + box.h - 0.15} font-size="0.42" fill="currentColor" font-weight="700" text-anchor="end">{t('raumblick.rechts')}</text>
  {/if}
</svg>
