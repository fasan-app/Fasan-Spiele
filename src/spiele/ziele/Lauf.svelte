<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Ziele antippen: 15 Kreise erscheinen nacheinander an zufälligen Stellen in wechselnder Größe. Wert = mittlere Zeit
     je Treffer in Millisekunden. Daneben tippen zählt nur als Fehler. -->
<script lang="ts">
  import { t } from '../../texte';
  import { Strom } from '../../kern/zufall';
  import { median } from '../../kern/messung';
  import { melde } from '../../ui/rueckmeldung';
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  const st = Strom.frisch();
  const ANZAHL = 15;
  let n = $state(0), x = $state(50), y = $state(50), r = $state(40), t0 = 0, fehl = $state(0);
  const zeiten: number[] = [];
  function neu() { r = 22 + st.zahl(30); x = 10 + st.bruch() * 80; y = 10 + st.bruch() * 80; requestAnimationFrame((t) => (t0 = t)); }
  neu();
  function treffer(e: PointerEvent) {
    e.stopPropagation();
    if (t0) zeiten.push(e.timeStamp - t0);
    n++; melde('tick');
    if (n >= ANZAHL) fertig(Math.round(median(zeiten))); else neu();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="feld" onpointerdown={() => { fehl++; melde('falsch'); }}>
  <span class="stand leise">{n} / {ANZAHL}{fehl ? ` · ${t('ziele.daneben', fehl)}` : ''}</span>
  <button class="ziel kugel" aria-label={t('ziele.ziel')} style:left="{x}%" style:top="{y}%" style:width="{r * 2}px" style:height="{r * 2}px" onpointerdown={treffer}></button>
</div>

<style>
  .feld { position: relative; flex: 1; min-height: 55vh; border-radius: var(--r3); background: var(--flaeche2); touch-action: manipulation; overflow: hidden; }
  .stand { position: absolute; left: var(--a3); top: var(--a2); }
  .ziel { position: absolute; transform: translate(-50%, -50%); border-radius: 50%; border: none; background-color: var(--akzent); cursor: pointer; }
</style>
