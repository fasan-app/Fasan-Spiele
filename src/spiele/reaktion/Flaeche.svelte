<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – ein Versuch der Reaktionszeit. Wartet zufällig 1,5–4 s, schlägt dann um; gemessen wird vom ersten Bild-Takt
     nach dem Umschlagen bis zum Zeitstempel des Antippens (pointerdown). Zu früh zählt als daneben. Taste: Leertaste oder Eingabe. -->
<script lang="ts">
  import { t } from '../../texte';
  import { onDestroy } from 'svelte';
  import { Strom } from '../../kern/zufall';
  let { fertig }: { fertig: (w: number | null) => void } = $props();

  let zustand: 'warten' | 'jetzt' | 'zufrueh' = $state('warten');
  let t0 = 0, gemeldet = false;
  const timer = setTimeout(() => { zustand = 'jetzt'; requestAnimationFrame((t) => { t0 = t; }); }, 1500 + Strom.frisch().bruch() * 2500);
  onDestroy(() => clearTimeout(timer));

  function tippen(ts: number) {
    if (gemeldet) return;
    if (zustand === 'warten') { clearTimeout(timer); zustand = 'zufrueh'; gemeldet = true; setTimeout(() => fertig(null), 900); return; }
    if (zustand === 'jetzt' && t0) { gemeldet = true; fertig(Math.max(0, Math.round(ts - t0))); }
  }
</script>

<button class="flaeche {zustand}" onpointerdown={(e) => tippen(e.timeStamp)}
  onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tippen(e.timeStamp); } }}>
  <span aria-live="assertive">{t(zustand === 'warten' ? 'reaktion.warten' : zustand === 'jetzt' ? 'reaktion.jetzt' : 'gruen.zuFrueh')}</span>
</button>

<style>
  .flaeche { flex: 1; min-height: 50vh; width: 100%; border: none; border-radius: var(--r3); font-size: 32px; font-weight: 700;
    cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-select: none; background: var(--flaeche2); color: var(--leise); }
  .jetzt { background: var(--akzent); color: var(--auf-akzent); }
  .zufrueh { background: var(--schlecht); color: #fff; }
</style>
