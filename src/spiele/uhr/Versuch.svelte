<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Uhr lesen: Eine Zeigeruhr zeigt eine Zeit (5-Minuten-Schritte). Die passende Digitalzeit aus vier wählen.
     Wert = Zeit bis zur richtigen Antwort; falsch = daneben. -->
<script lang="ts">
  import { t } from '../../texte';
  import { Strom } from '../../kern/zufall';
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  const st = Strom.frisch();
  const h = st.zahl(12) + 1, m = st.zahl(12) * 5;
  const text = (hh: number, mm: number) => `${hh}:${String(mm).padStart(2, '0')}`;
  const echt = text(h, m);
  const set = new Set([echt]);
  // Ablenker, die typische Fehler abbilden: Stunden- und Minutenzeiger vertauscht, eine Stunde daneben, 15 Minuten daneben
  const kandidaten = [text(((m / 5 + 11) % 12) + 1, ((h % 12) * 5) % 60), text((h % 12) + 1, m), text(((h + 10) % 12) + 1, m), text(h, (m + 15) % 60), text(h, (m + 45) % 60)];
  for (const k of st.mische(kandidaten)) if (set.size < 4) set.add(k);
  while (set.size < 4) set.add(text(st.zahl(12) + 1, st.zahl(12) * 5));
  const wahl = st.mische([...set]);
  const t0 = performance.now();
  let falsch = $state('');
  const winkelM = m * 6, winkelH = (h % 12) * 30 + m * 0.5;
  function antworte(w: string) {
    if (falsch) return;
    if (w === echt) fertig(Math.round(performance.now() - t0)); else { falsch = w; setTimeout(() => fertig(null), 1000); }
  }
</script>

<div class="feld">
  <svg viewBox="-100 -100 200 200" class="uhr" role="img" aria-label={t('uhr.zeigeruhr')}>
    <circle r="96" fill="var(--flaeche)" stroke="var(--text)" stroke-width="4" />
    {#each Array(12) as _, i (i)}<line y1="-86" y2={i % 3 ? -80 : -72} stroke="var(--text)" stroke-width={i % 3 ? 3 : 5} transform="rotate({i * 30})" />{/each}
    <line y2="-48" stroke="var(--text)" stroke-width="8" stroke-linecap="round" transform="rotate({winkelH})" />
    <line y2="-76" stroke="var(--akzent)" stroke-width="5" stroke-linecap="round" transform="rotate({winkelM})" />
    <circle r="6" fill="var(--text)" />
  </svg>
  <div class="wahl">
    {#each wahl as w (w)}<button class="antwort zahl" class:falsch={falsch === w} class:richtig={!!falsch && w === echt} onclick={() => antworte(w)}>{w}</button>{/each}
  </div>
</div>

<style>
  .feld { display: flex; flex-direction: column; align-items: center; gap: var(--a4); flex: 1; }
  .uhr { width: min(70vw, 280px); }
  .wahl { display: grid; grid-template-columns: 1fr 1fr; gap: var(--a2); width: min(100%, 360px); }
  .antwort { min-height: 60px; font-size: 24px; font-weight: 700; border-radius: var(--r2); border: none; background: var(--flaeche); cursor: pointer; }
  .falsch { background: var(--schlecht); color: #fff; } .richtig { background: var(--gut); color: #fff; }
</style>
