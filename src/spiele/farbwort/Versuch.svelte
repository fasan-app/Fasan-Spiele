<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Farbwort-Test (Stroop): Ein Farbwort steht in einer Farbe. Getippt wird die FARBE der Schrift, nicht das Wort.
     Farben nach Okabe-Ito; die Knöpfe zeigen Farbe und Namen. Braucht Farbsehen, das sagt die Anleitung. -->
<script lang="ts">
  import { t } from '../../texte';
  import { Strom } from '../../kern/zufall';
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  const FARBEN = [['farbe.rot', '#D55E00'], ['farbe.blau', '#0072B2'], ['farbe.gruen', '#009E73'], ['farbe.gelb', '#E9B23C']] as const;
  const st = Strom.frisch();
  const wort = st.zahl(4);
  const tinte = st.bruch() < 0.75 ? (wort + 1 + st.zahl(3)) % 4 : wort; // meist unpassend
  let t0 = 0, gemeldet = false, falsch = $state(false);
  requestAnimationFrame((ts) => { t0 = ts; });
  function wahl(i: number, ts: number) {
    if (gemeldet || !t0) return;
    gemeldet = true;
    if (i !== tinte) { falsch = true; setTimeout(() => fertig(null), 700); return; }
    fertig(Math.round(ts - t0));
  }
</script>

<svelte:window onkeydown={(e) => { const i = '1234'.indexOf(e.key); if (i >= 0) wahl(i, e.timeStamp); }} />
<div class="feld">
  <p class="wort" style:color={FARBEN[tinte]![1]} aria-live="assertive">{falsch ? t('farbwort.daneben') : t(FARBEN[wort]![0]).toLocaleUpperCase()}</p>
  <div class="knoepfe">
    {#each FARBEN as [name, farbe], i (name)}
      <button class="wahl" onpointerdown={(e) => wahl(i, e.timeStamp)}><span style:background={farbe}></span>{t(name)}</button>
    {/each}
  </div>
</div>

<style>
  .feld { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: var(--a6); }
  .wort { text-align: center; font-size: clamp(48px, 14vw, 96px); font-weight: 800; margin: 0; letter-spacing: 0.02em; }
  .knoepfe { display: grid; grid-template-columns: 1fr 1fr; gap: var(--a2); }
  .wahl { min-height: 64px; border-radius: var(--r2); border: none; background: var(--flaeche); font-size: 18px; font-weight: 600; cursor: pointer;
    display: flex; align-items: center; justify-content: center; gap: var(--a2); touch-action: manipulation; }
  .wahl span { width: 22px; height: 22px; border-radius: 50%; }
</style>
