<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – eine Rechenaufgabe: Zeit bis OK, falsche Antwort = daneben (die richtige wird gezeigt). -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Ziffernblock from '../../ui/Ziffernblock.svelte';
  import { Strom } from '../../kern/zufall';
  import { einmaleins, kopfrechnen } from './aufgaben';
  let { fertig, art }: { fertig: (w: number | null | undefined) => void; art: 'einmaleins' | 'kopfrechnen' } = $props();
  const a = untrack(() => (art === 'einmaleins' ? einmaleins : kopfrechnen)(Strom.frisch())); // je Versuch neu eingehängt
  const t0 = performance.now();
  let wert = $state(''), falsch = $state(false);
  function ok() {
    if (falsch) return;
    if (Number(wert) === a.loesung) fertig(Math.round(performance.now() - t0));
    else { falsch = true; setTimeout(() => fertig(null), 1200); }
  }
</script>

<div class="aufgabe">
  <p class="frage zahl">{a.text} = <span class:falsch>{falsch ? a.loesung : wert || '?'}</span></p>
  <Ziffernblock bind:wert {ok} aktiv={!falsch} />
</div>

<style>
  .aufgabe { display: flex; flex-direction: column; align-items: center; gap: var(--a4); flex: 1; }
  .frage { font-size: clamp(36px, 11vw, 56px); font-weight: 700; margin: var(--a4) 0 0; }
  .falsch { color: var(--schlecht); }
</style>
