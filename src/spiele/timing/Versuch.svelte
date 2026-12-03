<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Timing: Erst tippen startet eine unsichtbare Uhr, zweites Tippen stoppt sie. Ziel: genau 2,00 s. Die Uhr ist während
     des Laufens versteckt. Wert = Abweichung in Millisekunden. -->
<script lang="ts">
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  const ZIEL = 2000;
  let t0 = 0, zustand: 'bereit' | 'laeuft' | 'fertig' = $state('bereit'), gemessen = $state(0);
  function tippen(ts: number) {
    if (zustand === 'bereit') { t0 = ts; zustand = 'laeuft'; return; }
    if (zustand === 'laeuft') {
      gemessen = ts - t0; zustand = 'fertig';
      setTimeout(() => fertig(Math.round(Math.abs(gemessen - ZIEL))), 1200);
    }
  }
</script>

<button class="flaeche" class:laeuft={zustand === 'laeuft'} onpointerdown={(e) => tippen(e.timeStamp)}
  onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tippen(e.timeStamp); } }}>
  <span aria-live="polite">{zustand === 'bereit' ? 'Tippen zum Starten' : zustand === 'laeuft' ? 'Nach 2 Sekunden wieder tippen' : `${(gemessen / 1000).toFixed(2)} s`}</span>
</button>

<style>
  .flaeche { flex: 1; min-height: 50vh; width: 100%; border: none; border-radius: var(--r3); font-size: 24px; font-weight: 700; cursor: pointer;
    touch-action: manipulation; user-select: none; -webkit-user-select: none; background: var(--flaeche2); padding: var(--a4); }
  .laeuft { background: var(--akzent); color: var(--auf-akzent); }
</style>
