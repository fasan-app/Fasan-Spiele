<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Zahlentafel (nach Art der Schulte-Tabelle): Zahlen 1 bis 25 liegen gemischt; so schnell wie möglich der Reihe nach
     antippen. Wert = Zeit in Sekunden; falsche Tipps zählen mit und kosten nichts außer Zeit. -->
<script lang="ts">
  import { Strom } from '../../kern/zufall';
  import { melde } from '../../ui/rueckmeldung';
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  const zahlen = Strom.frisch().mische([...Array(25).keys()].map((i) => i + 1));
  let naechste = $state(1), falsch = $state(-1), t0 = 0;
  function tippe(z: number) {
    if (z === naechste) {
      if (z === 1) t0 = performance.now();
      naechste++; melde('tick');
      if (naechste > 25) fertig(Math.round((performance.now() - t0) / 100) / 10);
    } else { falsch = z; melde('falsch'); setTimeout(() => (falsch = -1), 250); }
  }
</script>

<div class="feld">
  <p class="leise">Tippe {naechste <= 25 ? naechste : '–'}</p>
  <div class="tafel">
    {#each zahlen as z (z)}
      <button class="zelle zahl" class:weg={z < naechste} class:falsch={falsch === z} onpointerdown={() => tippe(z)}>{z}</button>
    {/each}
  </div>
</div>

<style>
  .feld { display: flex; flex-direction: column; align-items: center; gap: var(--a3); flex: 1; }
  .feld p { margin: 0; font-size: 18px; }
  .tafel { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--a2); width: min(100%, 420px); }
  .zelle { aspect-ratio: 1; border: none; border-radius: var(--r1); background: var(--flaeche); font-size: clamp(18px, 6vw, 28px); font-weight: 700; cursor: pointer; touch-action: manipulation; }
  .weg { opacity: 0.25; }
  .falsch { background: var(--schlecht); color: #fff; }
</style>
