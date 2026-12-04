<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Rahmen: Wege über den Teil nach „#“ (#/, #/spiel/<id>, #/sammlung/<name>, #/suche, #/freunde, #/ranglisten, #/statistik, #/einstellungen). Zurück im Browser funktioniert. -->
<script lang="ts">
  import Start from './Start.svelte';
  import Einstellungen from './Einstellungen.svelte';
  import SpielRahmen from './SpielRahmen.svelte';
  import Statistik from './Statistik.svelte';
  import Sammlung from './Sammlung.svelte';
  import Suche from './Suche.svelte';
  import Bald from './Bald.svelte';
  import { REGALE, type Sammlung as SammlungName } from './sammlungen';
  import { finde } from '../spiele/katalog';
  import { flushSync } from 'svelte';
  import { wechsel } from '../ui/effekte';

  let weg = $state(location.hash.slice(1) || '/');
  $effect(() => {
    const neu = () => wechsel(() => { flushSync(() => { weg = location.hash.slice(1) || '/'; }); window.scrollTo(0, 0); });
    addEventListener('hashchange', neu);
    return () => removeEventListener('hashchange', neu);
  });
  const spielId = $derived(weg.startsWith('/spiel/') ? weg.slice(7) : null);
  const spiel = $derived(spielId ? finde(spielId) : undefined);
  const sammlung = $derived.by(() => { const n = weg.startsWith('/sammlung/') ? weg.slice(10) : ''; return n === 'alle' || (REGALE as string[]).includes(n) ? (n as SammlungName) : null; });
</script>

{#if spiel}
  {#key spiel.id}<SpielRahmen {spiel} />{/key}
{:else if weg === '/statistik'}
  <Statistik />
{:else if sammlung}
  {#key sammlung}<Sammlung name={sammlung} />{/key}
{:else if weg === '/suche'}
  <Suche />
{:else if weg === '/freunde' || weg === '/ranglisten'}
  {#key weg}<Bald bereich={weg === '/freunde' ? 'freunde' : 'ranglisten'} />{/key}
{:else if weg === '/einstellungen'}
  <Einstellungen />
{:else}
  <Start />
{/if}
