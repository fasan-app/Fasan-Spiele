<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Schlange. Steuerung: Wischen, Pfeiltasten/WASD oder Steuerkreuz. Pausiert, wenn der Tab im Hintergrund ist.
     Gezeichnet auf Canvas, nur bei Änderungen. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { bytesToHex } from '@noble/hashes/utils.js';
  import { zufallsBytes } from '../../kern/zufall';
  import { lesen, schreiben } from '../../kern/speicher';
  import { melde } from '../../ui/rueckmeldung';
  import { schritt, start, takt, type Richtung, type Schlange } from './regeln';

  let s: Schlange = $state(start(bytesToHex(zufallsBytes(16))));
  let laeuft = $state(false), beste = $state(0), canvas: HTMLCanvasElement | undefined = $state();
  const wunsch: Richtung[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  void lesen<number>('rekord/schlange').then((b) => (beste = b ?? 0));

  function tick() {
    const alt = s.punkte;
    s = schritt(s, wunsch.shift());
    zeichne();
    if (s.punkte > alt) melde('tick');
    if (s.ende) {
      laeuft = false; melde('falsch');
      if (s.punkte > beste) { beste = s.punkte; void schreiben('rekord/schlange', beste); }
      return;
    }
    timer = setTimeout(tick, takt(s));
  }
  function los() { if (s.ende) s = start(bytesToHex(zufallsBytes(16))); laeuft = true; wunsch.length = 0; clearTimeout(timer); timer = setTimeout(tick, takt(s)); }
  function pause() { laeuft = false; clearTimeout(timer); }
  function richtung(r: Richtung) { if (!laeuft && !s.ende) los(); if (wunsch.length < 3) wunsch.push(r); }
  onDestroy(() => clearTimeout(timer));
  const sichtbar = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', sichtbar);
  onDestroy(() => document.removeEventListener('visibilitychange', sichtbar));

  function zeichne() {
    if (!canvas) return;
    const dpr = devicePixelRatio || 1, w = canvas.clientWidth;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr); }
    const c = canvas.getContext('2d')!, z = (w * dpr) / s.b;
    const css = getComputedStyle(canvas);
    c.fillStyle = css.getPropertyValue('--flaeche2'); c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = '#D55E00'; c.beginPath(); c.arc((s.apfel[0] + 0.5) * z, (s.apfel[1] + 0.5) * z, z * 0.38, 0, 7); c.fill();
    const akz = css.getPropertyValue('--akzent');
    s.koerper.forEach(([x, y], i) => {
      c.fillStyle = i === 0 ? css.getPropertyValue('--text') : akz;
      c.beginPath(); c.roundRect(x * z + 1, y * z + 1, z - 2, z - 2, z * 0.3); c.fill();
    });
  }
  $effect(() => { void canvas; zeichne(); });
  const TASTEN: Record<string, Richtung> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 };
  let x0 = 0, y0 = 0;
</script>

<svelte:window onkeydown={(e) => { const r = TASTEN[e.key]; if (r !== undefined) { e.preventDefault(); richtung(r); } else if (e.key === ' ') { e.preventDefault(); if (laeuft) pause(); else los(); } }}
  onresize={zeichne} />
<div class="spiel">
  <div class="kopf zahl"><span>Äpfel <strong>{s.punkte}</strong></span><span class="leise">Bestes {beste}</span></div>
  <div class="buehne">
    <canvas bind:this={canvas} class="feld" aria-label="Spielfeld der Schlange"
      onpointerdown={(e) => { x0 = e.clientX; y0 = e.clientY; }}
      onpointerup={(e) => { const dx = e.clientX - x0, dy = e.clientY - y0; if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) { if (!laeuft) los(); return; }
        richtung(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0)); }}></canvas>
    {#if !laeuft}
      <div class="decke"><p>{s.ende ? `Vorbei – ${s.punkte} Äpfel` : s.punkte ? 'Pause' : 'Wischen oder tippen zum Starten'}</p><button class="knopf" onclick={los}>{s.ende ? 'Noch einmal' : 'Los'}</button></div>
    {/if}
  </div>
  <div class="kreuz" aria-label="Steuerkreuz">
    <button class="t hoch" aria-label="Hoch" onpointerdown={() => richtung(0)}>▲</button>
    <button class="t links" aria-label="Links" onpointerdown={() => richtung(3)}>◀</button>
    <button class="t rechts" aria-label="Rechts" onpointerdown={() => richtung(1)}>▶</button>
    <button class="t runter" aria-label="Runter" onpointerdown={() => richtung(2)}>▼</button>
  </div>
</div>

<style>
  .spiel { display: flex; flex-direction: column; align-items: center; gap: var(--a3); }
  .kopf { display: flex; gap: var(--a5); font-size: 18px; }
  .buehne { position: relative; width: min(100%, 460px, calc(100dvh - 330px)); aspect-ratio: 1; }
  .feld { width: 100%; height: 100%; border-radius: var(--r2); touch-action: none; display: block; }
  .decke { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--a3);
    background: color-mix(in srgb, var(--grund) 70%, transparent); border-radius: var(--r2); }
  .decke p { margin: 0; font-weight: 700; font-size: 18px; }
  .kreuz { display: grid; grid-template-areas: '. h .' 'l . r' '. u .'; grid-template-columns: repeat(3, 56px); grid-template-rows: repeat(3, 48px); gap: 4px; }
  .t { border: none; border-radius: var(--r1); background: var(--flaeche); font-size: 18px; cursor: pointer; touch-action: manipulation; }
  .hoch { grid-area: h; } .links { grid-area: l; } .rechts { grid-area: r; } .runter { grid-area: u; }
  @media (pointer: fine) { .kreuz { display: none; } }
</style>
