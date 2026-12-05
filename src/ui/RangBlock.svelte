<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – kleine Rangliste auf der Vorschaltseite eines Spiels (A31): „Rangliste · Regelsatz X“, die ersten drei, mein Stand,
     „Alle ansehen“. Feste Mindesthöhe, damit beim Laden nichts springt. Rechnet nur mit dem, was das Gerät kennt (kein Netzzugriff). -->
<script lang="ts">
  import { rangDaten, rangFuer } from '../app/rangliste';
  import type { Ranglisten } from '../kern/rangliste';
  import { regelsatzText } from './rangtexte';
  import RangTabelle from './RangTabelle.svelte';
  import { t } from '../texte';
  let { spiel, klasse }: { spiel: string; klasse: string } = $props();
  let daten: Awaited<ReturnType<typeof rangDaten>> | undefined = $state(), geladen = $state(false);
  void rangDaten().then((d) => { daten = d; geladen = true; }, () => { geladen = true; });
  const r: Ranglisten | null = $derived(daten ? rangFuer(daten, spiel, klasse) : null);
  const zeilen = $derived((r?.freunde.zeilen ?? []).filter((z) => z.belegt).slice(0, 3));
  const mein = $derived(r?.freunde.zeilen.find((z) => z.schluessel === daten?.ich) ?? r?.ich.zeile ?? null);
</script>

<section class="karte block" aria-label={t('rang.block.titel')}>
  <h3>{t('rang.block.titel')} · {regelsatzText(spiel, klasse)}</h3>
  {#if !geladen}<p class="leise" aria-hidden="true"></p>
  {:else if !daten}<p class="leise">{t('rang.kein.konto')}</p>
  {:else}
    {#if zeilen.length}<RangTabelle zeilen={zeilen} ich={daten.ich} max={3} />{:else}<p class="leise">{t('rang.block.leer')}</p>{/if}
    <p class="ich leise">
      {#if mein?.belegt}{t('rang.block.ich', t('rang.wertung', mein.wertung, mein.rd))}
      {:else if mein}{t('rang.block.ichEinstufung', mein.partien)}
      {:else}{t('rang.block.ichNeu')}{/if}
    </p>
  {/if}
  <a class="alle" href={`#/ranglisten/${spiel}/${klasse}`}>{t('rang.block.alle')}</a>
</section>

<style>
  .block { display: grid; gap: var(--a2); min-height: 150px; align-content: start; }
  h3 { font-size: 15px; margin: 0; color: var(--leise); }
  p { margin: 0; font-size: 14px; }
  .alle { min-height: var(--ziel); display: inline-flex; align-items: center; color: var(--akzent); font-weight: 600; text-decoration: none; justify-self: start; }
</style>
