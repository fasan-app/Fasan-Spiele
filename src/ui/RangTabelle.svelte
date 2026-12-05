<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Zeilen einer Rangliste (A31): Platz, Pseudonym, Wertung ± Unsicherheit, Bilanz. Belegte oben, darunter „In Einstufung“.
     Feste Zeilenhöhe, keine Animation: nichts springt. -->
<script lang="ts">
  import type { Zeile } from '../kern/rangliste';
  import { t } from '../texte';
  let { zeilen, ich, max = 50 }: { zeilen: Zeile[]; ich: string; max?: number } = $props();
  const belegt = $derived(zeilen.filter((z) => z.belegt).slice(0, max));
  const einstufung = $derived(zeilen.filter((z) => !z.belegt).slice(0, 10));
  const name = (z: Zeile) => (z.schluessel === ich ? t('rang.du') : t('rang.pseudonym', z.schluessel.slice(0, 4)));
</script>

{#snippet zeile(z: Zeile, platz: number | null)}
  <li class:ich={z.schluessel === ich}>
    <span class="platz zahl">{platz ?? '–'}</span>
    <span class="name">{name(z)}</span>
    <span class="wert zahl">{t('rang.wertung', z.wertung, z.rd)}</span>
    <span class="bilanz leise zahl">{z.siege}·{z.unentschieden}·{z.niederlagen}</span>
  </li>
{/snippet}

<ol class="liste">
  {#each belegt as z, i (z.schluessel)}{@render zeile(z, i + 1)}{/each}
</ol>
<p class="legende leise">{t('rang.legende')}</p>
{#if einstufung.length}
  <h3>{t('rang.einstufung')}</h3>
  <ol class="liste">
    {#each einstufung as z (z.schluessel)}{@render zeile(z, null)}{/each}
  </ol>
{/if}

<style>
  .liste { list-style: none; margin: 0; padding: 0; }
  li { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto 64px; align-items: center; gap: var(--a2); min-height: 40px; padding: 0 var(--a2);
    border-bottom: 1px solid var(--linie); font-size: 15px; }
  li.ich { background: var(--flaeche2); border-radius: var(--r1); font-weight: 700; }
  .platz { color: var(--leise); text-align: right; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .wert, .bilanz { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .bilanz { font-size: 14px; }
  .legende { margin: var(--a1) 0 0; font-size: 13px; text-align: right; }
  h3 { font-size: 14px; margin: var(--a3) 0 var(--a1); color: var(--leise); }
</style>
