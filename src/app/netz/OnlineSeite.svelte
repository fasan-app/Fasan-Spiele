<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Weg #/online/<Raum>: schlägt den Raum nach und öffnet das passende Spiel mit dem Raum (Lobby, dann Partie). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import SpielRahmen from '../SpielRahmen.svelte';
  import { finde, type SpielEintrag } from '../../spiele/katalog';
  import { t } from '../../texte';
  import { raumInfo } from './netz.svelte';
  import VollbildKnopf from '../../ui/VollbildKnopf.svelte';
  let { tag }: { tag: string } = $props();
  let spiel = $state<SpielEintrag | null>(null), fehlt = $state(false);
  onMount(async () => {
    const r = await raumInfo(tag);
    const s = r ? finde(r.spiel) : undefined;
    if (s?.online) spiel = s; else fehlt = true;
  });
</script>

{#if spiel}
  <SpielRahmen {spiel} raum={tag} />
{:else if fehlt}
  <main>
    <header><VollbildKnopf /></header>
    <div class="karte"><p>{t('online.fehlt')}</p><a class="knopf" href="#/">{t('beitreten.zurStart')}</a></div>
  </main>
{/if}

<style>
  main { max-width: 560px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); display: grid; gap: var(--a4); }
  header { display: flex; justify-content: flex-end; min-height: var(--ziel); }
  .karte { display: grid; gap: var(--a3); justify-items: center; text-align: center; }
  p { margin: 0; }
</style>
