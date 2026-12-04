<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Spielkachel: ganze Fläche ist ein Link (wo man Tippen erwartet, kann man tippen). Farbe immer plus Form. -->
<script lang="ts">
  import type { SpielEintrag } from '../spiele/katalog';
  import { t } from '../texte';
  let { spiel }: { spiel: SpielEintrag } = $props();
  const r = $derived(spiel.form === 'kreis' ? '50%' : spiel.form === 'raute' ? '4px' : '4px');
</script>

<a class="kachel karte" href="#/spiel/{spiel.id}">
  <span class="bild" aria-hidden="true">
    <span class="f1" style:background={spiel.farben[0]} style:border-radius={r} class:raute={spiel.form === 'raute'}></span>
    <span class="f2" style:background={spiel.farben[1]} style:border-radius={spiel.form === 'balken' ? '3px' : r}></span>
  </span>
  <span class="name">{spiel.name}</span>
  <span class="meta leise">{spiel.spieler === '1' ? t('start.allein') : t('allg.spielerAnzahl', spiel.spieler)}</span>
</a>

<style>
  .kachel { display: flex; flex-direction: column; gap: var(--a1); min-height: 148px; text-decoration: none; color: var(--text);
    transition: transform var(--dauer); }
  .kachel:active { transform: scale(0.98); }
  .bild { position: relative; height: 56px; margin-bottom: var(--a2); }
  .f1, .f2 { position: absolute; width: 40px; height: 40px; }
  .f1 { left: 0; top: 0; }
  .f2 { left: 24px; top: 14px; opacity: 0.92; }
  .raute { transform: rotate(45deg) scale(0.8); }
  .name { font-weight: 600; line-height: 1.25; }
  .meta { font-size: 14px; margin-top: auto; }
</style>
