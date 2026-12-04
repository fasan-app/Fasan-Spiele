<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – „Alle ›“ eines Regals als Liste (#/sammlung/<name>); Zwilling zum waagerechten Wischen. -->
<script lang="ts">
  import Hauptrahmen from './Hauptrahmen.svelte';
  import SpielListe from './SpielListe.svelte';
  import { nutzerdaten, spieleIn, titelVon, type Nutzerdaten, type Sammlung } from './sammlungen';
  import { t, tn } from '../texte';
  let { name }: { name: Sammlung } = $props();
  let d = $state<Nutzerdaten | null>(null);
  void nutzerdaten().then((n) => (d = n));
  // Liste beim Öffnen einfrieren: Entfernt man einen Favoriten, bleibt die Zeile stehen (kein Springen), bis man wiederkommt.
  const spiele = $derived.by(() => (d ? spieleIn(name, { ...d, favoriten: [...d.favoriten] }) : []));
  let fest: typeof spiele | null = $state(null);
  $effect(() => { if (d && !fest) fest = spiele; });
</script>

<Hauptrahmen bereich="spiele" titel={titelVon(name)}>
  <a class="zurueck" href="#/"><span class="pfeil" aria-hidden="true">‹</span>{t('nav.spiele')}</a>
  {#if d && fest}
    <p class="anzahl">{tn('start.spiele', fest.length)}</p>
    <SpielListe spiele={fest} daten={d} />
  {/if}
</Hauptrahmen>

<style>
  .pfeil { font-size: 22px; line-height: 1; margin-right: 6px; }
  .zurueck { display: inline-flex; align-items: center; min-height: var(--ziel); padding-right: var(--a3); color: var(--akzent); font-weight: 600; text-decoration: none; }
  .anzahl { color: var(--leise); margin: 0 0 var(--a2); font-size: 14px; }
</style>
