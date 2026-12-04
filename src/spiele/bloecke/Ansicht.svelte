<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Farbblöcke nach Art von Swell Foop: Größen Klein 6×5, Normal 15×10, Groß 20×15; 3 bis 5 Farben; Formen und Farben
     (abschaltbar). Antippen einer Gruppe (ab 2) räumt sie ab; Blöcke fallen sichtbar nach und rücken nach links. Am PC zeigt
     Darüberfahren die Gruppe und ihre Punkte; auf dem Handy markiert der erste Tipp die Gruppe, der zweite räumt ab (abschaltbar). -->
<script lang="ts">
  import { t, type Schluessel } from '../../texte';
  import { Strom } from '../../kern/zufall';
  import { lesen, schreiben } from '../../kern/speicher';
  import { melde } from '../../ui/rueckmeldung';
  import { SPIELFARBEN, ZEICHEN } from '../farben';
  import { GROESSEN, gruppe, neu, punkteFuer, rest, tippe, vorbei, type Bloecke } from './regeln';

  type Groesse = keyof typeof GROESSEN;
  type Wahl = { groesse: Groesse; farben: number; formen: boolean; zweimal: boolean };
  const st = Strom.frisch();
  let wahl: Wahl = $state({ groesse: 'klein', farben: 3, formen: true, zweimal: false });
  const frisch = () => neu(st, GROESSEN[wahl.groesse][0], GROESSEN[wahl.groesse][1], wahl.farben);
  let s: Bloecke = $state(frisch()), beste = $state(0), zeige = $state<Set<string>>(new Set());
  const schl = $derived(`rekord/bloecke-${wahl.groesse}-${wahl.farben}`);
  void (async () => { const w = await lesen<Wahl>('bloecke/wahl'); if (w) { wahl = w; s = frisch(); } beste = (await lesen<number>(schl)) ?? 0; })();

  async function setze(t: Partial<Wahl>) {
    wahl = { ...wahl, ...t }; s = frisch(); zeige = new Set();
    await schreiben('bloecke/wahl', wahl); beste = (await lesen<number>(schl)) ?? 0;
  }
  function klick(x: number, y: number, maus: boolean) {
    const g = gruppe(s, x, y);
    if (g.length < 2) { melde('falsch'); zeige = new Set(); return; }
    const k = `${x},${y}`;
    if (!maus && wahl.zweimal && !zeige.has(k)) { zeige = new Set(g.map(([a, c]) => `${a},${c}`)); melde('tick'); return; }
    s = tippe(s, x, y)!; zeige = new Set(); melde('setzen');
    if (vorbei(s)) { melde('ende'); if (s.punkte > beste) { beste = s.punkte; void schreiben(schl, beste); } }
  }
  function ueber(x: number, y: number) { const g = gruppe(s, x, y); zeige = new Set(g.length >= 2 ? g.map(([a, c]) => `${a},${c}`) : []); }
  let zeigerArt = 'mouse';
</script>

<div class="spiel">
  <div class="kopf zahl" aria-live="polite">
    <span>{t('bloecke.punkte')} <strong>{s.punkte}</strong></span>
    <span class="leise">{zeige.size ? `+${punkteFuer(zeige.size)}` : t('bloecke.uebrig', rest(s))}</span>
    <span class="leise">{t('bloecke.bestes', beste)}</span>
  </div>
  <div class="brett" style:aspect-ratio="{s.b} / {s.h}" style:width="min(100%, {s.b * 56}px, calc((100dvh - 330px) * {s.b / s.h}))"
    onpointerleave={() => zeigerArt === 'mouse' && (zeige = new Set())} role="grid" tabindex="-1">
    {#each s.spalten as sp, x (sp[0]?.id ?? x)}
      {#each sp as blk, y (blk.id)}
        <button class="block" class:zeig={zeige.has(`${x},${y}`)} style:left="{(x / s.b) * 100}%" style:bottom="{(y / s.h) * 100}%"
          style:width="{100 / s.b}%" style:height="{100 / s.h}%" style:--c={SPIELFARBEN[blk.f]} aria-label={t('bloecke.farbe', blk.f + 1)}
          onpointerdown={(e) => (zeigerArt = e.pointerType)}
          onpointerenter={(e) => e.pointerType === 'mouse' && ueber(x, y)} onclick={() => klick(x, y, zeigerArt === 'mouse')}>
          {#if wahl.formen}<span class="form">{ZEICHEN[blk.f]}</span>{/if}
        </button>
      {/each}
    {/each}
    {#if vorbei(s)}
      <div class="decke"><p>{rest(s) ? `${t('bloecke.keineGruppen')} · ${t('bloecke.uebrig', rest(s))}` : t('bloecke.alles')}</p><p class="zahl">{t('bloecke.ergebnis', s.punkte, s.zuege)}</p><button class="knopf" onclick={() => (s = frisch())}>{t('bloecke.neuesSpiel')}</button></div>
    {/if}
  </div>
  <div class="leiste">
    <div class="wahl" role="radiogroup" aria-label={t('bloecke.groesse')}>
      {#each [['klein', 'bloecke.klein'], ['normal', 'arcade.opt.normal'], ['gross', 'bloecke.gross']] as [g, k] (g)}<button role="radio" aria-checked={wahl.groesse === g} class="chip" onclick={() => setze({ groesse: g as Groesse })}>{t(k as Schluessel)}</button>{/each}
    </div>
    <div class="wahl" role="radiogroup" aria-label={t('bloecke.farben')}>
      {#each [3, 4, 5] as f (f)}<button role="radio" aria-checked={wahl.farben === f} class="chip" onclick={() => setze({ farben: f })}>{t('bloecke.farben', f)}</button>{/each}
    </div>
    <label class="schalter"><input type="checkbox" checked={wahl.formen} onchange={(e) => setze({ formen: e.currentTarget.checked })} /> {t('bloecke.formen')}</label>
    <label class="schalter"><input type="checkbox" checked={wahl.zweimal} onchange={(e) => setze({ zweimal: e.currentTarget.checked })} /> {t('bloecke.erstZeigenDannAbraeumen')}</label>
    <button class="knopf leise" onclick={() => (s = frisch())}>{t('bloecke.neuesSpiel')}</button>
  </div>
</div>

<style>
  .spiel { display: flex; flex-direction: column; align-items: center; gap: var(--a3); }
  .kopf { display: flex; gap: var(--a4); font-size: 18px; min-height: 28px; }
  .brett { position: relative; background: var(--flaeche2); border-radius: var(--r2); overflow: hidden; isolation: isolate; touch-action: manipulation; }
  .block { position: absolute; padding: 0; border: none; background: none; cursor: pointer; color: rgb(255 255 255 / 0.92); display: grid; place-items: center;
    transition: left 260ms cubic-bezier(.3,.6,.3,1) 60ms, bottom 220ms cubic-bezier(.55,0,1,.45); }
  .block::before { content: ''; position: absolute; inset: 2px; border-radius: 22%; background: var(--c); z-index: -1; transition: transform 120ms, filter 120ms; }
  .form { font-size: clamp(10px, 3.4vw, 22px); line-height: 1; }
  .zeig::before { filter: brightness(1.2); transform: scale(0.9); }
  .decke { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--a2);
    background: color-mix(in srgb, var(--grund) 78%, transparent); z-index: 1; }
  .decke p { margin: 0; font-weight: 700; text-align: center; }
  .leiste { display: flex; flex-wrap: wrap; gap: var(--a2); align-items: center; justify-content: center; }
  .wahl { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { min-height: 40px; padding: 0 var(--a3); border-radius: 999px; border: 2px solid var(--linie); background: var(--flaeche); cursor: pointer; font-size: 14px; }
  .chip[aria-checked='true'] { border-color: var(--akzent); font-weight: 700; }
  .schalter { display: flex; align-items: center; gap: var(--a2); min-height: var(--ziel); cursor: pointer; }
  .schalter input { width: 22px; height: 22px; accent-color: var(--akzent); }
  @media (prefers-reduced-motion: reduce) { .block { transition: none; } }
</style>
