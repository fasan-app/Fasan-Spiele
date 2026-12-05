<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Regelsatz einer fremden Partie vor dem Beitritt (A31): zeigt die Klasse (gewertet oder frei) und jedes Feld mit
     seinem Wert, rein lesend. Ungültige Sätze (unbekanntes Feld, ungültiger Wert) werden gezeigt als „nicht lesbar“ und nie
     stillschweigend geändert. Gebraucht, sobald es einen Beitrittsweg in der Oberfläche gibt (Einladung, Raum). -->
<script lang="ts">
  import { gewertet, type Varianten } from '../kern/varianten';
  import { pruefe, klassenName, feldName, wertName } from './regelwahl';
  import { t } from '../texte';

  let { varianten, regelsatz, vors }: { varianten: Varianten; regelsatz: unknown; vors: string } = $props();
  const p = $derived(pruefe(varianten, regelsatz));
</script>

<section class="regeln karte">
  <h3>{t('regel.dieserPartie')}</h3>
  {#if p}
    <p class="klasse">{gewertet(p.klasse) ? t('regel.gewertet', klassenName(vors, p.klasse)) : t('regel.frei')}</p>
    <dl>
      {#each Object.keys(varianten.felder) as f (f)}
        <div><dt>{feldName(vors, f)}</dt><dd>{wertName(vors, f, p.satz[f]!)}</dd></div>
      {/each}
    </dl>
  {:else}
    <p class="klasse">{t('regel.ungueltig')}</p>
  {/if}
</section>

<style>
  .regeln { display: grid; gap: var(--a2); }
  h3 { font-size: 15px; margin: 0; color: var(--leise); }
  .klasse { margin: 0; font-weight: 600; }
  dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--a1) var(--a4); margin: 0; font-size: 14px; }
  dl div { display: flex; justify-content: space-between; gap: var(--a2); }
  dt { color: var(--leise); } dd { margin: 0; font-weight: 600; text-align: right; }
</style>
