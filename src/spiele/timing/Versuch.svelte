<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Timing: Erst tippen startet eine unsichtbare Uhr, zweites Tippen stoppt sie. Ziel: die gewählte Zeit. Die Uhr ist während
     des Laufens versteckt. Wert = Abweichung in Millisekunden. -->
<script lang="ts">
  import { t, format, zahl } from '../../texte';
  let { fertig, ziel = 2000 }: { fertig: (w: number | null | undefined) => void; ziel?: number } = $props();
  let t0 = 0, zustand: 'bereit' | 'laeuft' | 'fertig' = $state('bereit'), gemessen = $state(0);
  function tippen(ts: number) {
    if (zustand === 'bereit') { t0 = ts; zustand = 'laeuft'; return; }
    if (zustand === 'laeuft') {
      gemessen = ts - t0; zustand = 'fertig';
      setTimeout(() => fertig(Math.round(Math.abs(gemessen - ziel))), 1200);
    }
  }
</script>

<button class="flaeche" class:laeuft={zustand === 'laeuft'} onpointerdown={(e) => tippen(e.timeStamp)}
  onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tippen(e.timeStamp); } }}>
  <span aria-live="polite">{zustand === 'bereit' ? t('timing.bereit') : zustand === 'laeuft' ? t('timing.laeuft', format(ziel / 1000)) : `${zahl(gemessen / 1000, 2)} s (${gemessen >= ziel ? '+' : '−'}${Math.round(Math.abs(gemessen - ziel))} ms)`}</span>
</button>

<style>
  .flaeche { flex: 1; min-height: 50vh; width: 100%; border: none; border-radius: var(--r3); font-size: 24px; font-weight: 700; cursor: pointer;
    touch-action: manipulation; user-select: none; -webkit-user-select: none; background: var(--flaeche2); padding: var(--a4); }
  .laeuft { background: var(--akzent); color: var(--auf-akzent); }
</style>
