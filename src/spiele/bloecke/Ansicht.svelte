<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Farbblöcke abräumen. Antippen einer Gruppe (ab 2) räumt sie ab; am PC zeigt Darüberfahren die Gruppe und ihre Punkte. -->
<script lang="ts">
  import { Strom } from '../../kern/zufall';
  import { lesen, schreiben } from '../../kern/speicher';
  import { melde } from '../../ui/rueckmeldung';
  import { SPIELFARBEN, ZEICHEN } from '../farben';
  import { gruppe, neu, rest, tippe, vorbei, type Bloecke } from './regeln';
  const st = Strom.frisch();
  let s: Bloecke = $state(neu(st)), beste = $state(0), zeige = $state<Set<string>>(new Set()), zeichen = $state(false);
  void lesen<number>('rekord/bloecke').then((b) => (beste = b ?? 0));
  function klick(x: number, y: number) {
    const n = tippe(s, x, y);
    if (!n) { melde('falsch'); return; }
    s = n; zeige = new Set(); melde('setzen');
    if (vorbei(s)) { melde('ende'); if (s.punkte > beste) { beste = s.punkte; void schreiben('rekord/bloecke', beste); } }
  }
  function ueber(x: number, y: number) { const g = gruppe(s, x, y); zeige = new Set(g.length >= 2 ? g.map(([a, c]) => `${a},${c}`) : []); }
</script>

<div class="spiel">
  <div class="kopf zahl"><span>Punkte <strong>{s.punkte}</strong></span>{#if zeige.size}<span class="leise">+{(zeige.size - 2) ** 2}</span>{/if}<span class="leise">Bestes {beste}</span></div>
  <div class="brett" style:aspect-ratio="{s.b} / {s.h}" onpointerleave={() => (zeige = new Set())} role="grid" tabindex="-1">
    {#each s.spalten as sp, x (x)}
      {#each sp as f, y (y)}
        <button class="block" class:zeig={zeige.has(`${x},${y}`)} style:left="{(x / s.b) * 100}%" style:bottom="{(y / s.h) * 100}%"
          style:width="{100 / s.b}%" style:height="{100 / s.h}%" style:--c={SPIELFARBEN[f]} aria-label="Farbe {f + 1}"
          onpointerenter={(e) => e.pointerType === 'mouse' && ueber(x, y)} onclick={() => klick(x, y)}>{zeichen ? ZEICHEN[f] : ''}</button>
      {/each}
    {/each}
    {#if vorbei(s)}
      <div class="decke"><p>{rest(s) ? `Keine Gruppen mehr · ${rest(s)} übrig` : 'Alles abgeräumt! +1000'}</p><button class="knopf" onclick={() => (s = neu(st))}>Neues Spiel</button></div>
    {/if}
  </div>
  <div class="leiste">
    <button class="knopf leise" onclick={() => (s = neu(st))}>Neues Spiel</button>
    <label class="schalter"><input type="checkbox" bind:checked={zeichen} /> Zeichen</label>
  </div>
</div>

<style>
  .spiel { display: flex; flex-direction: column; align-items: center; gap: var(--a3); }
  .kopf { display: flex; gap: var(--a4); font-size: 18px; min-height: 28px; }
  .brett { position: relative; width: min(100%, 420px, calc((100dvh - 300px) * 10 / 12)); background: var(--flaeche2); border-radius: var(--r2); overflow: hidden; }
  .block { position: absolute; padding: 2px; border: none; background: none; cursor: pointer; color: #fff; font-size: 13px;
    transition: left calc(var(--dauer) * 0.8), bottom calc(var(--dauer) * 0.8); }
  .block::before { content: ''; position: absolute; inset: 2px; border-radius: 6px; background: var(--c); z-index: -1; }
  .brett { isolation: isolate; }
  .zeig::before { filter: brightness(1.25); outline: 2px solid var(--text); }
  .decke { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--a3);
    background: color-mix(in srgb, var(--grund) 75%, transparent); }
  .decke p { margin: 0; font-weight: 700; text-align: center; }
  .leiste { display: flex; gap: var(--a3); align-items: center; }
  .schalter { display: flex; align-items: center; gap: var(--a2); min-height: var(--ziel); cursor: pointer; }
  .schalter input { width: 22px; height: 22px; accent-color: var(--akzent); }
</style>
