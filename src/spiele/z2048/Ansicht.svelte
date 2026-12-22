<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – 2048. Wischen in vier Richtungen, Pfeiltasten oder WASD. Spielstand bleibt über Neuladen erhalten. -->
<script lang="ts">
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Werte from '../../ui/Werte.svelte';
  import { t } from '../../texte';
  import { lesen, schreiben } from '../../kern/speicher';
  import { zufallsBytes } from '../../kern/zufall';
  import { bytesToHex } from '@noble/hashes/utils.js';
  import { melde, spieleKlang, meldeEnde, neuerRekord } from '../../ui/rueckmeldung';
  import { schiebe, start, type Richtung, type Z2048 } from './regeln';

  let s: Z2048 = $state(start(bytesToHex(zufallsBytes(16))));
  let beste = $state(0), bisher = 0, zielGesehen = $state(false), gestartet = $state(false), bereit = $state(false);
  void (async () => {
    const g = await lesen<Z2048>('partie/2048');
    if (g && !g.vorbei) { s = g; gestartet = g.punkte > 0; } // angefangene Partie: ohne Umweg weiterspielen
    beste = (await lesen<number>('rekord/2048')) ?? 0; bisher = beste;
    zielGesehen = s.ziel; bereit = true;
  })();

  async function zug(r: Richtung) {
    const n = schiebe(s, r);
    if (!n) return;
    const gewinn = n.punkte - s.punkte, zielErreicht = n.ziel && !s.ziel;
    s = n;
    if (gewinn > 0) spieleKlang('stift', 0.6 + Math.min(0.4, gewinn / 512), 0.8 + Math.min(1, Math.log2(gewinn) / 8)); else melde('tick');
    if (s.punkte > beste) { beste = s.punkte; void schreiben('rekord/2048', beste); }
    if (s.vorbei) meldeEnde(neuerRekord(s.punkte, bisher)); else if (zielErreicht) meldeEnde(true);
    await schreiben('partie/2048', $state.snapshot(s));
  }
  function neuesSpiel() { bisher = beste; s = start(bytesToHex(zufallsBytes(16))); zielGesehen = false; void schreiben('partie/2048', $state.snapshot(s)); }
  const TASTEN: Record<string, Richtung> = { ArrowUp: 'hoch', ArrowDown: 'runter', ArrowLeft: 'links', ArrowRight: 'rechts', w: 'hoch', s: 'runter', a: 'links', d: 'rechts' };
  let x0 = 0, y0 = 0;
  // Feste Farbreihe (hell → kräftig), Schrift dunkel auf hellen, weiß auf kräftigen Steinen: Kontrast mind. 4,5:1
  const FARBEN: Record<number, [string, string]> = {
    2: ['#F3E8D6', '#1B1B1A'], 4: ['#EFD9B5', '#1B1B1A'], 8: ['#F2B47B', '#1B1B1A'], 16: ['#E98A4F', '#1B1B1A'], 32: ['#D9622B', '#FFFFFF'],
    64: ['#B3261E', '#FFFFFF'], 128: ['#E9B23C', '#1B1B1A'], 256: ['#C99416', '#1B1B1A'], 512: ['#009E73', '#FFFFFF'],
    1024: ['#0072B2', '#FFFFFF'], 2048: ['#1D4E89', '#FFFFFF'],
  };
  const farbe = (v: number) => (v ? (FARBEN[v] ?? ['#1B1B1A', '#FFFFFF'])[0] : 'var(--flaeche)');
  const schrift = (v: number) => (FARBEN[v] ?? ['#1B1B1A', '#FFFFFF'])[1];
</script>

<svelte:window onkeydown={(e) => { if (!gestartet) return; const r = TASTEN[e.key]; if (r) { e.preventDefault(); void zug(r); } }} />
{#if bereit && !gestartet}
  <Vorschalt spielen={() => (gestartet = true)}>
    {#snippet stand()}<Werte werte={[{ wert: beste ? String(beste) : '–', text: t('vorschalt.bestwert') }]} />{/snippet}
  </Vorschalt>
{:else if bereit}
<div class="raetsel">
  <div class="kopf zahl"><span>{t('bloecke.punkte')} <strong>{s.punkte}</strong></span><span class="leise">{t('bloecke.bestes', beste)}</span></div>
  <div class="brett" role="application" aria-label={t('z2048.spielfeldMitPfeiltastenOder')}
    onpointerdown={(e) => { x0 = e.clientX; y0 = e.clientY; }}
    onpointerup={(e) => {
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      void zug(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'rechts' : 'links') : (dy > 0 ? 'runter' : 'hoch'));
    }}>
    {#each s.feld as v, i (i)}
      <div class="feld zahl" class:material={v > 0} style:background={farbe(v)} style:color={schrift(v)} style:font-size={v >= 1024 ? '24px' : v >= 128 ? '30px' : '36px'}>{v || ''}</div>
    {/each}
    {#if s.vorbei || (s.ziel && !zielGesehen)}
      <div class="decke">
        <p>{s.vorbei ? t('fluten.keineZuege') : t('z2048.erreicht')}</p>
        <div class="leiste">
          {#if !s.vorbei}<button class="knopf" onclick={() => (zielGesehen = true)}>{t('start.weiterspielen')}</button>{/if}
          <button class="knopf" class:leise={!s.vorbei} onclick={neuesSpiel}>{t('bloecke.neuesSpiel')}</button>
        </div>
      </div>
    {/if}
  </div>
  <button class="knopf leise" onclick={neuesSpiel}>{t('bloecke.neuesSpiel')}</button>
</div>
{/if}

<style>
  .raetsel { display: flex; flex-direction: column; align-items: center; gap: var(--a4); }
  .kopf { display: flex; gap: var(--a5); font-size: 18px; }
  .brett { position: relative; width: min(100%, 440px); aspect-ratio: 1; display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(4, 1fr); gap: var(--a2);
    padding: var(--a2); background: var(--flaeche2); border-radius: var(--r3); touch-action: none; user-select: none; -webkit-user-select: none; }
  .feld { border-radius: var(--r2); display: grid; place-items: center; font-weight: 800; transition: background var(--dauer); }
  .decke { position: absolute; inset: 0; border-radius: var(--r3); background: color-mix(in srgb, var(--grund) 82%, transparent);
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--a3); }
  .decke p { font-size: 24px; font-weight: 700; margin: 0; }
  .leiste { display: flex; gap: var(--a2); }
</style>
