<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Rahmen für Arcade-Spiele: Leinwand mit fester Welt, Startbild, Pause (auch automatisch, wenn die Seite
     verdeckt wird), Bestwert, Spielende. Fester Zeitschritt, Zeichnen mit der Bildrate des Geräts (bis 120 Hz). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { leereEingabe, type Arcade, type Eingabe, type Klangart } from './motor';
  import { lesen, schreiben } from '../../kern/speicher';
  import { melde, spieleTon, tonBereit } from '../../ui/rueckmeldung';

  let { id, titel, hinweis, neu, optionen = [], option = $bindable(0) }: {
    id: string; titel: string; hinweis: string; neu: (option: number, samen: number) => Arcade;
    optionen?: string[]; option?: number;
  } = $props();

  let leinwand: HTMLCanvasElement;
  let spiel: Arcade | null = null;
  let phase: 'start' | 'laeuft' | 'pause' | 'vorbei' = $state('start');
  let punkte = $state(0), leben = $state(0), stufe = $state(1), bestwert = $state(0), neuerBestwert = $state(false);
  const e: Eingabe = leereEingabe();
  let tippOffen = false, wischStart: { x: number; y: number } | null = null;
  const schluessel = () => `arcade/${id}/${option}`;

  $effect(() => { void option; void (async () => { bestwert = (await lesen<number>(schluessel())) ?? 0; })(); });

  let groesse = () => {};
  function starten() {
    tonBereit();
    spiel = neu(option, (crypto.getRandomValues(new Uint32Array(1))[0] ?? 1)); groesse();
    punkte = 0; neuerBestwert = false; phase = 'laeuft';
  }
  async function ende() {
    phase = 'vorbei'; melde('ende');
    if (spiel && spiel.punkte > bestwert) { bestwert = spiel.punkte; neuerBestwert = true; await schreiben(schluessel(), bestwert); }
  }
  const TON: Record<Klangart, [number, number]> = { tick: [660, 0.05], treffer: [880, 0.08], boom: [110, 0.25], punkt: [1320, 0.07], verloren: [196, 0.4], stufe: [988, 0.25] };
  function klang(k: Klangart) {
    spieleTon(TON[k][0], TON[k][1]);
    if (k === 'boom' || k === 'verloren') melde('setzen');
  }

  // Welt auf Leinwand: einpassen, mittig, Seitenverhältnis bleibt.
  let massstab = 1, versatzX = 0, versatzY = 0, dpr = 1;
  function welt(px: number, py: number) {
    const r = leinwand.getBoundingClientRect();
    return { x: (px - r.left - versatzX) / massstab, y: (py - r.top - versatzY) / massstab };
  }
  function runter(ev: PointerEvent) {
    ev.preventDefault();
    if (phase === 'start' || phase === 'vorbei') { starten(); return; }
    if (phase === 'pause') { phase = 'laeuft'; return; }
    leinwand.setPointerCapture(ev.pointerId);
    const w = welt(ev.clientX, ev.clientY);
    e.x = w.x; e.y = w.y; e.gedrueckt = true; tippOffen = true; wischStart = w;
  }
  function bewegen(ev: PointerEvent) {
    if (!e.gedrueckt) return;
    const w = welt(ev.clientX, ev.clientY);
    e.x = w.x; e.y = w.y;
    if (wischStart) {
      const dx = w.x - wischStart.x, dy = w.y - wischStart.y;
      if (Math.hypot(dx, dy) > 28) { e.wisch = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'u' : 'o'); wischStart = w; }
    }
  }
  function hoch() { e.gedrueckt = false; e.x = null; e.y = null; wischStart = null; }
  const TASTEN: Record<string, keyof Eingabe> = { ArrowLeft: 'links', a: 'links', ArrowRight: 'rechts', d: 'rechts', ArrowUp: 'hoch', w: 'hoch', ArrowDown: 'runter', s: 'runter', ' ': 'aktion', Enter: 'aktion' };
  const WISCH: Record<string, Eingabe['wisch']> = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'o', w: 'o', ArrowDown: 'u', s: 'u' };
  function taste(ev: KeyboardEvent, an: boolean) {
    const k = TASTEN[ev.key];
    if (ev.key === 'Escape' || ev.key === 'p') { if (an) phase = phase === 'laeuft' ? 'pause' : phase === 'pause' ? 'laeuft' : phase; return; }
    if (!k) return;
    ev.preventDefault();
    if (an && (phase === 'start' || phase === 'vorbei') && k === 'aktion') { starten(); return; }
    (e as unknown as Record<string, boolean>)[k] = an;
    if (an && !ev.repeat) { if (k === 'aktion') tippOffen = true; const w = WISCH[ev.key]; if (w) e.wisch = w; }
  }

  onMount(() => {
    groesse = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      const r = leinwand.getBoundingClientRect();
      leinwand.width = Math.round(r.width * dpr); leinwand.height = Math.round(r.height * dpr);
      const W = spiel?.W ?? 360, H = spiel?.H ?? 640;
      massstab = Math.min(r.width / W, r.height / H); versatzX = (r.width - W * massstab) / 2; versatzY = (r.height - H * massstab) / 2;
    };
    const ro = new ResizeObserver(groesse); ro.observe(leinwand);
    const DT = 1 / 120;
    let rest = 0, letzt = performance.now(), rahmen = 0, zeit = 0;
    const schleife = (t: number) => {
      const dt = Math.min(0.1, (t - letzt) / 1000); letzt = t;
      if (spiel && phase === 'laeuft') {
        rest += dt; zeit += dt;
        while (rest >= DT) {
          e.tipp = tippOffen; tippOffen = false;
          spiel.schritt(DT, e);
          e.wisch = null; e.tipp = false;
          rest -= DT;
          if (spiel.vorbei) break;
        }
        for (const k of spiel.klaenge.splice(0)) klang(k);
        punkte = spiel.punkte; leben = spiel.leben; stufe = spiel.stufe;
        if (spiel.vorbei) void ende();
      }
      const c = leinwand.getContext('2d')!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#07080C'; c.fillRect(0, 0, leinwand.width, leinwand.height);
      c.setTransform(dpr * massstab, 0, 0, dpr * massstab, dpr * versatzX, dpr * versatzY);
      if (spiel) { c.save(); c.beginPath(); c.rect(0, 0, spiel.W, spiel.H); c.clip(); spiel.zeichne(c, zeit); c.restore(); }
      rahmen = requestAnimationFrame(schleife);
    };
    rahmen = requestAnimationFrame(schleife);
    // Vorschau im Startbild: ein ruhendes Spiel
    spiel = neu(option, 7); groesse();
    const verdeckt = () => { if (document.hidden && phase === 'laeuft') phase = 'pause'; };
    const ka = (ev: KeyboardEvent) => taste(ev, true), kb = (ev: KeyboardEvent) => taste(ev, false);
    document.addEventListener('visibilitychange', verdeckt); addEventListener('keydown', ka); addEventListener('keyup', kb);
    return () => { cancelAnimationFrame(rahmen); ro.disconnect(); document.removeEventListener('visibilitychange', verdeckt); removeEventListener('keydown', ka); removeEventListener('keyup', kb); };
  });
  $effect(() => { if (phase === 'start') { const o = option; spiel = neu(o, 7); groesse(); } });
</script>

<div class="arcade spielflaeche">
  <canvas bind:this={leinwand} onpointerdown={runter} onpointermove={bewegen} onpointerup={hoch} onpointercancel={hoch}
    aria-label="{titel}: Spielfläche"></canvas>
  {#if phase === 'laeuft' || phase === 'pause'}
    <div class="hud">
      <span class="punkte">{punkte.toLocaleString('de-DE')}</span>
      {#if leben > 0}<span class="leben" aria-label="{leben} Leben">{'♥'.repeat(Math.min(leben, 6))}</span>{/if}
      <span class="stufe">Stufe {stufe}</span>
      <button class="pause" onclick={() => (phase = phase === 'pause' ? 'laeuft' : 'pause')} aria-label={phase === 'pause' ? 'Weiter' : 'Pause'}>{phase === 'pause' ? '▶' : 'Ⅱ'}</button>
    </div>
  {/if}
  {#if phase !== 'laeuft'}
    <div class="schicht" class:durchsichtig={phase === 'pause'}>
      {#if phase === 'start'}
        <h2>{titel}</h2>
        <p>{hinweis}</p>
        {#if optionen.length}
          <div class="optionen" role="radiogroup" aria-label="Schwierigkeit">
            {#each optionen as o, k (o)}<button role="radio" aria-checked={option === k} onclick={(ev) => { ev.stopPropagation(); option = k; }}>{o}</button>{/each}
          </div>
        {/if}
        {#if bestwert}<p class="best">Bestwert {bestwert.toLocaleString('de-DE')}</p>{/if}
        <button class="knopf gross" onclick={starten}>Los</button>
      {:else if phase === 'pause'}
        <h2>Pause</h2>
        <button class="knopf gross" onclick={() => (phase = 'laeuft')}>Weiter</button>
      {:else}
        <h2>Vorbei</h2>
        <p class="ergebnis">{punkte.toLocaleString('de-DE')} Punkte</p>
        <p class="best">{neuerBestwert ? 'Neuer Bestwert!' : `Bestwert ${bestwert.toLocaleString('de-DE')}`}</p>
        <button class="knopf gross" onclick={starten}>Nochmal</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .arcade { position: relative; flex: 1; min-height: 440px; border-radius: var(--r3); overflow: hidden; background: #07080C; color: #fff; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .hud { position: absolute; top: 8px; left: 12px; right: 8px; display: flex; align-items: center; gap: 12px; pointer-events: none; }
  .punkte { font-size: 22px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .leben { color: #FF5A6A; letter-spacing: 2px; }
  .stufe { flex: 1; opacity: .7; font-size: 14px; }
  .pause { pointer-events: auto; width: 48px; height: 48px; border-radius: 50%; border: 0; background: rgb(255 255 255 / .14); color: #fff; font-size: 18px; cursor: pointer; }
  .schicht { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px;
    background: linear-gradient(rgb(7 8 12 / .55), rgb(7 8 12 / .85)); text-align: center; padding: 24px; }
  .schicht.durchsichtig { background: rgb(7 8 12 / .6); }
  h2 { margin: 0; font-size: 34px; letter-spacing: -.01em; }
  .schicht p { margin: 0; max-width: 34ch; opacity: .85; line-height: 1.45; }
  .best { font-weight: 700; color: #FFD166; }
  .ergebnis { font-size: 26px; font-weight: 800; }
  .gross { min-width: 160px; min-height: 56px; font-size: 18px; }
  .optionen { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
  .optionen button { min-height: 44px; padding: 0 16px; border-radius: 999px; border: 2px solid rgb(255 255 255 / .3); background: transparent; color: #fff; cursor: pointer; font: inherit; }
  .optionen button[aria-checked='true'] { background: #fff; color: #07080C; border-color: #fff; }
</style>
