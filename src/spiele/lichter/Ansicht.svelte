<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Lichter-Puzzle. Tippen schaltet Lampe und Nachbarn. Ziel: alle aus. Tastatur: Pfeile und Eingabe. -->
<script lang="ts">
  import { t, tn } from '../../texte';
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import { rekordWerte } from '../../ui/vorschalt';
  import { Strom } from '../../kern/zufall';
  import { geschafft, rekord, type Rekord } from '../../kern/rekorde';
  import { melde } from '../../ui/rueckmeldung';
  import { druecke, geloest, neu as neuRaetsel, type Lichter } from './regeln';
  import { lesen, schreiben } from '../../kern/speicher';

  const st = Strom.frisch();
  const STUFEN = [{ n: 3, d: 3, k: 'arcade.opt.leicht' }, { n: 5, d: 6, k: 'buehne.mittel' }, { n: 5, d: 11, k: 'arcade.opt.schwer' }, { n: 7, d: 18, k: 'bloecke.gross' }] as const;
  let stufe = $state(1);
  const neu = () => neuRaetsel(st, STUFEN[stufe]!.d, STUFEN[stufe]!.n);
  let s: Lichter = $state(neuRaetsel(st, 6, 5));
  void lesen<number>('lichter/stufe').then((x) => { if (x !== undefined) { stufe = x; s = neu(); } void rekord(`lichter-${stufe}`).then((r) => (rek = r)); });
  let gestartet = $state(false);
  const N = $derived(s.n);
  function waehleStufe(i: number) { stufe = i; s = neu(); fertig = false; void schreiben('lichter/stufe', i); void rekord(`lichter-${i}`).then((r) => (rek = r)); }
  let rek: Rekord | null = $state(null);
  let fokus = $state(0);
  let fertig = $state(false);

  async function tippe(i: number) {
    if (fertig) return;
    s = { ...s, an: druecke(s.an, i, s.n), zuege: s.zuege + 1 };
    melde('tick');
    if (geloest(s)) { fertig = true; melde('ende'); rek = (await geschafft(`lichter-${stufe}`, s.zuege, null)).r; }
  }
  function taste(e: KeyboardEvent) {
    const m: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N };
    if (e.key in m) { fokus = (fokus + m[e.key]! + N * N) % (N * N); e.preventDefault(); (document.getElementById(`l${fokus}`) as HTMLElement)?.focus(); }
  }
</script>

{#if !gestartet}
  <Vorschalt spielen={() => { s = neu(); fertig = false; gestartet = true; }}>
    {#snippet optionen()}<Wahl titel={t('vorschalt.staerke')} werte={STUFEN.map((x, i) => ({ wert: i, text: `${t(x.k)} · ${x.n}×${x.n}` }))} bind:wert={stufe} onwahl={waehleStufe} />{/snippet}
    {#snippet stand()}<Werte werte={rekordWerte(rek, t)} />{/snippet}
  </Vorschalt>
{:else}
<div class="raetsel">
  <p class="status" aria-live="polite">{fertig ? t('raetsel.geschafft', s.zuege) : `${t('lichter.ziel')} · ${tn('allg.zuege', s.zuege)}`}</p>
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div class="gitter" role="grid" tabindex="-1" onkeydown={taste} style:grid-template-columns="repeat({N}, 1fr)">
    {#each s.an as an, i (i)}
      <button id="l{i}" class="lampe material" class:an aria-pressed={an} aria-label={t('lichter.lampe', Math.floor(i / N) + 1, i % N + 1)} tabindex={i === fokus ? 0 : -1} onclick={() => tippe(i)}></button>
    {/each}
  </div>
  <div class="leiste">
    <button class="knopf" class:leise={!fertig} onclick={() => { s = neu(); fertig = false; }}>{t('lichter.neuesRaetsel')}</button>
    <button class="knopf leise" onclick={() => (gestartet = false)}>{t('vorschalt.einstellungen')}</button>
  </div>
</div>
{/if}

<style>
  .raetsel { display: flex; flex-direction: column; align-items: center; gap: var(--a4); }
  .status { margin: 0; font-weight: 600; font-size: 18px; }
  .gitter { display: grid; gap: var(--a2); width: min(100%, 440px); }
  .lampe { aspect-ratio: 1; border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; transition: background var(--dauer), box-shadow var(--dauer); }
  .lampe.an { background: #E9B23C; border-color: #E9B23C; box-shadow: 0 0 18px #E9B23C88; }
  .leiste { display: flex; gap: var(--a3); align-items: center; flex-wrap: wrap; justify-content: center; }
</style>
