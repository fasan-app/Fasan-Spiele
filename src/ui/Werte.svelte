<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Kennzahlen für „Dein Stand“ (Entwurf V2): Zahl groß, Wort darunter. Fehlt ein Wert, steht „–“ (Platz bleibt gleich). -->
<script lang="ts">
  let { werte }: { werte: { wert: string; text: string; ton?: 'gut' | 'schlecht' }[] } = $props();
</script>

<dl>
  {#each werte as w, i (i)}
    <div><dt>{w.text}</dt><dd class:gut={w.ton === 'gut'} class:schlecht={w.ton === 'schlecht'}>{w.wert}</dd></div>
  {/each}
</dl>

<style>
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(72px, 1fr)); gap: var(--a2); margin: 0; }
  div { display: flex; flex-direction: column-reverse; justify-content: flex-end; background: var(--flaeche2); border-radius: var(--r1); padding: var(--a2) var(--a2); text-align: center; }
  dd { margin: 0; font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  dt { font-size: 14px; color: var(--leise); }
  .gut { color: var(--gut); } .schlecht { color: var(--schlecht); }
</style>
