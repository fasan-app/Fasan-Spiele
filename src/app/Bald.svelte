<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Platzhalter für Freunde und Ranglisten: zeigt, was kommt, deaktiviert mit Grund statt weggelassen
     (Regelwerk 1.1 „Kommt später“, Prüfliste G1). Keine Funktion wird vorgetäuscht. -->
<script lang="ts">
  import Hauptrahmen from './Hauptrahmen.svelte';
  import { t } from '../texte';
  let { bereich }: { bereich: 'freunde' | 'ranglisten' } = $props();
</script>

<Hauptrahmen {bereich} titel={t(`bald.${bereich}.titel`)}>
  <section class="karte bald">
    <p class="text">{t(`bald.${bereich}.text`)}</p>
    {#if bereich === 'freunde'}
      <ul class="liste">
        {#each ['bald.einladen', 'bald.partien', 'bald.chat'] as const as k (k)}
          <li><span class="was">{t(k)}</span><span class="marke">{t('allg.kommtSpaeter')}</span></li>
        {/each}
      </ul>
    {:else}
      <a class="knopf" href="#/statistik">{t('bald.zurStatistik')}</a>
    {/if}
  </section>
</Hauptrahmen>

<style>
  .bald { margin-top: var(--a3); display: grid; gap: var(--a4); }
  .text { margin: 0; font-size: 18px; line-height: 1.5; }
  .text { hyphens: manual; }
  .liste { list-style: none; margin: 0; padding: 0; display: grid; }
  .liste li { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); flex-wrap: wrap; min-height: 56px;
    padding: var(--a2) 0; border-top: 1px solid var(--linie); }
  .was { font-weight: 600; color: var(--leise); }
  .marke { font-size: 14px; color: var(--leise); border: 1.5px dashed var(--linie); border-radius: 999px; padding: 2px var(--a3); }
  a.knopf { justify-self: start; text-decoration: none; }
</style>
