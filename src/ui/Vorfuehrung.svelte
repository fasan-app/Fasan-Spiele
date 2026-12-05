<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Animierte Anleitung: die Miniatur des Spiels groß, darüber ein Finger, der die Bedienung vormacht (tippen,
     halten, wischen). Der passende Schritt der Anleitung leuchtet mit. Bei „weniger Bewegung“ steht die Vorführung still. -->
<script lang="ts">
  import { t, type Schluessel } from '../texte';
  import type { SpielEintrag } from '../spiele/katalog';
  import { miniatur } from '../spiele/miniaturen';
  import { gesten, type Geste } from '../spiele/vorfuehrungen';
  let { spiel, schritt = $bindable(0) }: { spiel: SpielEintrag; schritt?: number } = $props();

  const folge = $derived(gesten(spiel));
  let k = $state(0), phase = $state(0); // phase 0..1 innerhalb einer Geste
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  $effect(() => {
    if (still) return;
    const f = folge; let t0 = performance.now(), i = 0, rahmen = 0;
    const lauf = (t: number) => {
      const g = f[i]!, d = g.dauer ?? 1400;
      phase = Math.min(1, (t - t0) / d);
      if (phase >= 1) { i = (i + 1) % f.length; t0 = t; }
      k = i; schritt = f[i]!.schritt ?? 0;
      rahmen = requestAnimationFrame(lauf);
    };
    rahmen = requestAnimationFrame(lauf);
    return () => cancelAnimationFrame(rahmen);
  });

  const g = $derived<Geste>(folge[k] ?? folge[0]!);
  // Fingerposition: bei Wischen von x,y nach zx,zy; sonst fest
  const p = $derived.by(() => {
    const u = Math.min(1, Math.max(0, (phase - 0.25) / 0.5));
    const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    return g.art === 'wisch' && g.zx !== undefined ? { x: g.x + (g.zx - g.x) * e, y: g.y + (g.zy! - g.y) * e } : { x: g.x, y: g.y };
  });
  const druck = $derived(g.art === 'halten' ? phase > 0.2 && phase < 0.85 : g.art === 'wisch' ? phase > 0.2 && phase < 0.8 : phase > 0.3 && phase < 0.45);
  const welle = $derived(g.art === 'tipp' ? Math.max(0, (phase - 0.35) / 0.4) : g.art === 'halten' ? Math.max(0, (phase - 0.2) / 0.65) : 0);
</script>

<div class="vorfuehrung" aria-hidden="true">
  <svg viewBox="0 0 48 48">
    <!-- feste Zeichnung aus dem Quelltext -->
    <g>{@html miniatur(spiel.id, spiel.farben)}</g>
    {#if welle > 0 && welle < 1}
      <circle cx={p.x} cy={p.y} r={2 + welle * (g.art === 'halten' ? 5 : 9)} fill="none" stroke="#fff" stroke-width={g.art === 'halten' ? 1.6 : 1} opacity={1 - welle * (g.art === 'halten' ? 0.4 : 1)} />
    {/if}
    {#if g.art === 'wisch' && druck}
      <path d="M{g.x} {g.y} L{p.x} {p.y}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".5" />
    {/if}
    <g transform="translate({p.x} {p.y}) scale({druck ? 0.9 : 1})" style="transition: transform 120ms">
      <circle r="4.2" fill={druck ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.7)'} stroke="#1B1B1A" stroke-width=".8" />
      <circle r="1.4" fill="#1B1B1A" opacity=".35" />
    </g>
  </svg>
  {#if g.text}<span class="unter">{t(g.text as Schluessel)}</span>{/if}
</div>

<style>
  .vorfuehrung { position: relative; width: min(220px, 60vw); aspect-ratio: 1; margin: 0 auto var(--a3); border-radius: var(--r3); overflow: hidden;
    box-shadow: 0 10px 30px rgb(0 0 0 / .25); }
  svg { display: block; width: 100%; height: 100%; }
  .unter { position: absolute; left: 8px; right: 8px; bottom: 8px; text-align: center; font-size: 14px; font-weight: 700; color: #fff;
    background: rgb(0 0 0 / .55); border-radius: 999px; padding: 4px 10px; }
</style>
