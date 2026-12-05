<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Blockliste (#/freunde/block): nur lokal, nie gesendet. Sperre aufheben stellt keine Freundschaft wieder her. -->
<script lang="ts">
  import VollbildKnopf from '../../ui/VollbildKnopf.svelte';
  import { t } from '../../texte';
  import { kennung } from '../../freunde/code';
  import { freunde, dienst } from './freunde.svelte';
  import { tagText } from './zeit';
  const liste = $derived(freunde.ansicht?.blockierte ?? []);
</script>

<main>
  <header>
    <a class="knopf leise klein" href="#/freunde">‹ {t('freunde.chat.zurueck')}</a>
    <h1>{t('freunde.block.titel')}</h1>
    <VollbildKnopf />
  </header>
  <p class="leise klein">{t('freunde.block.text')}</p>
  {#if liste.length === 0}
    <p class="leise">{t('freunde.block.leer')}</p>
  {:else}
    <ul>
      {#each liste as b (b.pub)}
        <li>
          <span class="was"><b>{b.name || t('freunde.ohneName')}</b><span class="leise klein">{t('freunde.kennung', kennung(b.pub))} · {t('freunde.block.seit', tagText(b.zeit))}</span></span>
          <button class="knopf klein leise" onclick={async () => (await dienst()).entblocken(b.pub)}>{t('freunde.entblocken')}</button>
        </li>
      {/each}
    </ul>
  {/if}
</main>

<style>
  main { max-width: 720px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); display: grid; gap: var(--a4); align-content: start; }
  header { display: flex; align-items: center; gap: var(--a3); }
  h1 { font-size: 20px; margin: 0; flex: 1; }
  p { margin: 0; line-height: 1.45; }
  .klein { font-size: 14px; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; }
  li { display: flex; align-items: center; justify-content: space-between; gap: var(--a2); padding: var(--a2) 0; border-top: 1px solid var(--linie); min-height: 56px; }
  li:first-child { border-top: 0; }
  .was { display: grid; min-width: 0; overflow-wrap: anywhere; }
</style>
