<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Farben fluten. Farbknöpfe unten (mit Zeichen), Tasten 1–6, oder direkt ein Feld der gewünschten Farbe antippen. -->
<script lang="ts">
  import { t } from '../../texte';
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import { rekordWerte } from '../../ui/vorschalt';
  import { Strom } from '../../kern/zufall';
  import { geschafft, rekord, type Rekord } from '../../kern/rekorde';
  import { melde } from '../../ui/rueckmeldung';
  import { SPIELFARBEN, ZEICHEN } from '../farben';
  import { fertig, neu as neuBrett, verloren, waehle, type Fluten } from './regeln';
  import { lesen, schreiben } from '../../kern/speicher';
  const st = Strom.frisch();
  const STUFEN = [{ n: 10, f: 4, k: 'arcade.opt.leicht', knapp: false }, { n: 14, f: 6, k: 'arcade.opt.normal', knapp: false }, { n: 18, f: 6, k: 'bloecke.gross', knapp: false }, { n: 14, f: 6, k: 'fluten.knapp', knapp: true }] as const;
  let stufe = $state(1);
  const neu = (_?: unknown) => { const x = STUFEN[stufe]!, b = neuBrett(st, x.n, x.f); return x.knapp ? { ...b, erlaubt: b.erlaubt - 4 } : b; };
  let s: Fluten = $state(neuBrett(st)), rek: Rekord | null = $state(null), zeichen = $state(false), gestartet = $state(false);
  void lesen<number>('fluten/stufe').then((x) => { if (x !== undefined) { stufe = x; s = neu(); } void rekord(`fluten-${stufe}`).then((r) => (rek = r)); });
  function waehleStufe(i: number) { stufe = i; s = neu(); void schreiben('fluten/stufe', i); void rekord(`fluten-${i}`).then((r) => (rek = r)); }
  async function farbe(f: number) {
    const n = waehle(s, f);
    if (!n) return;
    s = n; melde('tick');
    if (fertig(s)) { melde('ende'); rek = (await geschafft(`fluten-${stufe}`, s.zuege, null)).r; }
    else if (verloren(s)) melde('falsch');
  }
</script>

<svelte:window onkeydown={(e) => { const i = '123456'.indexOf(e.key); if (gestartet && i >= 0) void farbe(i); }} />
{#if !gestartet}
  <Vorschalt spielen={() => { s = neu(); gestartet = true; }}>
    {#snippet optionen()}
      <Wahl titel={t('vorschalt.staerke')} werte={STUFEN.map((x, i) => ({ wert: i, text: t(x.k) }))} bind:wert={stufe} onwahl={waehleStufe} />
      <Wahl titel={t('fluten.zeichenImBrett')} werte={[{ wert: false, text: t('allg.aus') }, { wert: true, text: t('allg.an') }]} bind:wert={zeichen} />
    {/snippet}
    {#snippet stand()}<Werte werte={rekordWerte(rek, t)} />{/snippet}
  </Vorschalt>
{:else}
<div class="spiel">
  <p class="status zahl" aria-live="polite">{fertig(s) ? t('raetsel.geschafft', s.zuege) : verloren(s) ? t('fluten.keineZuege') : t('fluten.zuegeVon', s.zuege, s.erlaubt)}</p>
  <div class="brett" style:grid-template-columns="repeat({s.n}, 1fr)">
    {#each s.feld as f, i (i)}<button class="zelle" style:background={SPIELFARBEN[f]} tabindex="-1" aria-hidden="true" onclick={() => farbe(f)}>{zeichen ? ZEICHEN[f] : ''}</button>{/each}
  </div>
  <div class="wahl">
    {#each SPIELFARBEN.slice(0, s.farben) as c, i (i)}
      <button class="farbe" style:background={c} aria-label={t('fluten.farbe', i + 1, ZEICHEN[i]!)} disabled={i === s.feld[0]} onclick={() => farbe(i)}>{ZEICHEN[i]}</button>
    {/each}
  </div>
  <div class="leiste">
    <button class="knopf" class:leise={!fertig(s) && !verloren(s)} onclick={() => (s = neu())}>{t('fluten.neuesBrett')}</button>
    <button class="knopf leise" onclick={() => (gestartet = false)}>{t('vorschalt.einstellungen')}</button>
  </div>
</div>
{/if}

<style>
  .spiel { display: flex; flex-direction: column; align-items: center; gap: var(--a3); }
  .status { margin: 0; font-weight: 600; font-size: 18px; }
  .brett { display: grid; width: min(100%, 440px, calc(100dvh - 330px)); aspect-ratio: 1; border-radius: var(--r2); overflow: hidden; }
  .zelle { border: none; padding: 0; color: #fff; font-size: 10px; cursor: pointer; transition: background var(--dauer); }
  .wahl { display: grid; grid-template-columns: repeat(6, 1fr); gap: var(--a2); width: min(100%, 440px); }
  .farbe { height: 52px; border-radius: var(--r2); border: 3px solid transparent; color: #fff; font-size: 20px; cursor: pointer; }
  .farbe[disabled] { border-color: var(--text); opacity: 0.6; cursor: default; }
  .leiste { display: flex; flex-wrap: wrap; gap: var(--a3); align-items: center; justify-content: center; }
</style>
