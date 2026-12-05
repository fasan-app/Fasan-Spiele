<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Minensuche. Tippen deckt auf; langes Drücken, Rechtsklick oder der Markier-Schalter setzt eine Fahne. Tipp auf eine
     Zahl mit passenden Fahnen deckt die Nachbarn auf. Drei Größen. -->
<script lang="ts">
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import { t } from '../../texte';
  import { onDestroy } from 'svelte';
  import { Strom } from '../../kern/zufall';
  import { rekordWerte } from '../../ui/vorschalt';
  import { geschafft, rekord, zeitText, type Rekord } from '../../kern/rekorde';
  import { melde } from '../../ui/rueckmeldung';
  import { akkord, aufdecken, leer, markieren, zahl, type Minen } from './regeln';

  const GROESSEN = { klein: [9, 9, 10], mittel: [12, 14, 28], gross: [16, 20, 60] } as const;
  type G = keyof typeof GROESSEN;
  const st = Strom.frisch();
  let groesse: G = $state('klein');
  let s: Minen = $state(leer(9, 9, 10));
  let modusFahne = $state(false), start = 0, jetzt = $state(0), rek: Rekord | null = $state(null), gestartet = $state(false);
  const uhr = setInterval(() => { if (start && !s.ende) jetzt = Date.now() - start; }, 500);
  onDestroy(() => clearInterval(uhr));
  void rekord('minen-klein').then((r) => (rek = r));

  function neu(g: G = groesse) {
    groesse = g; const [b, h, n] = GROESSEN[g]; s = leer(b, h, n); start = 0; jetzt = 0;
    void rekord(`minen-${g}`).then((r) => (rek = r));
  }
  async function nachher(alt: Minen) {
    if (s.ende === 'verloren') melde('falsch');
    else if (s.ende === 'gewonnen') { melde('ende'); jetzt = Date.now() - start; rek = (await geschafft(`minen-${groesse}`, null, jetzt)).r; }
    else if (s !== alt) melde('tick');
  }
  function tippe(i: number) {
    if (s.ende) return;
    if (modusFahne) { fahne(i); return; }
    if (!start) start = Date.now();
    const alt = s;
    s = s.offen[i] ? akkord(s, i, st) : aufdecken(s, i, st);
    void nachher(alt);
  }
  function fahne(i: number) { const n = markieren(s, i); if (n !== s) { s = n; melde(n.markiert[i] ? 'setzen' : 'tick'); } }

  // Langes Drücken setzt/entfernt die Fahne genau einmal. Android löst beim langen Drücken zusätzlich „contextmenu“ aus – das
  // würde die Fahne sofort wieder umschalten (Fehler vom 04.12.). Darum zählt „contextmenu“ nur als Rechtsklick der Maus.
  let halte: ReturnType<typeof setTimeout> | undefined, gehalten = false, zeiger = 'mouse';
  const runter = (i: number, e: PointerEvent) => {
    zeiger = e.pointerType;
    if (e.button === 2) return;
    gehalten = false;
    halte = setTimeout(() => { gehalten = true; fahne(i); }, 420);
  };
  const hoch = (i: number) => { clearTimeout(halte); if (!gehalten) tippe(i); };
  const kontext = (i: number, e: Event) => {
    e.preventDefault();
    if (zeiger !== 'mouse' || gehalten) return;
    clearTimeout(halte);
    fahne(i);
  };
  const fahnen = $derived(s.markiert.filter(Boolean).length);
  const FARBE = ['', '#0072B2', '#009E73', '#D55E00', '#1D4E89', '#8E44AD', '#00838F', 'var(--text)', 'var(--leise)'];
</script>

{#if !gestartet}
  <Vorschalt spielen={() => { neu(); gestartet = true; }}>
    {#snippet optionen()}
      <Wahl titel={t('bloecke.groesse')} werte={(Object.keys(GROESSEN) as G[]).map((g) => ({ wert: g, text: t('minen.groesseWert', t(g === 'klein' ? 'bloecke.klein' : g === 'mittel' ? 'buehne.mittel' : 'bloecke.gross'), GROESSEN[g][2]) }))} bind:wert={groesse} onwahl={(g) => neu(g)} merke="wahl/minen" />
    {/snippet}
    {#snippet stand()}<Werte werte={rekordWerte(rek, t, true, zeitText).filter((_, i) => i !== 1)} />{/snippet}
  </Vorschalt>
{:else}
<div class="raetsel">
  <div class="kopf zahl" aria-live="polite">
    <span>{t('minen.anzahl', s.anzahl - fahnen)}</span><span>{zeitText(jetzt)}</span>
    <span class="ende">{s.ende === 'gewonnen' ? t('minen.geschafft') : s.ende === 'verloren' ? t('minen.getroffen') : ''}</span>
  </div>
  <div class="brett" role="grid" tabindex="-1" style:grid-template-columns="repeat({s.b}, 1fr)" style:max-width="min({s.b * 44}px, calc((100dvh - 250px) * {s.b / s.h}))" oncontextmenu={(e) => e.preventDefault()}>
    {#each s.offen as offen, i (i)}
      {@const z = offen && !s.mine[i] ? zahl(s, i) : 0}
      <button class="feld" class:material={!offen} class:offen class:mine={offen && s.mine[i]} aria-label={offen ? (s.mine[i] ? t('minen.mine') : z ? String(z) : t('minen.leer')) : s.markiert[i] ? t('minen.fahne') : t('minen.verdeckt')}
        style:color={FARBE[z]} onpointerdown={(e) => runter(i, e)} onpointerup={() => hoch(i)} onpointerleave={() => clearTimeout(halte)}
        oncontextmenu={(e) => kontext(i, e)}
        onkeydown={(e) => { if (e.key === 'f' || e.key === 'F') fahne(i); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tippe(i); } }}>
        {offen ? (s.mine[i] ? '●' : z || '') : s.markiert[i] ? '⚑' : ''}
      </button>
    {/each}
  </div>
  <div class="leiste">
    <label class="schalter"><input type="checkbox" bind:checked={modusFahne} /> {t('minen.markieren')}</label>
    <button class="knopf leise" onclick={() => neu()}>{t('bloecke.neuesSpiel')}</button>
    <button class="knopf leise" onclick={() => (gestartet = false)}>{t('vorschalt.einstellungen')}</button>
  </div>
  <p class="leise klein">{t('minen.langesDrueckenOderRechtsklick')}</p>
</div>
{/if}

<style>
  .raetsel { display: flex; flex-direction: column; align-items: center; gap: var(--a3); }
  .kopf { display: flex; gap: var(--a4); font-size: 18px; font-weight: 600; min-height: 28px; }
  .brett { display: grid; gap: 2px; width: 100%; user-select: none; -webkit-user-select: none; touch-action: manipulation; -webkit-touch-callout: none; }
  .feld { aspect-ratio: 1; border: none; border-radius: 4px; background: var(--flaeche); font-weight: 800; font-size: clamp(12px, 3.5vw, 18px); cursor: pointer; padding: 0; }
  .feld.offen { background: var(--flaeche2); cursor: default; }
  .feld.mine { background: var(--schlecht); color: #fff !important; }
  .leiste { display: flex; flex-wrap: wrap; gap: var(--a2); align-items: center; justify-content: center; }
  .schalter { display: flex; align-items: center; gap: var(--a2); min-height: var(--ziel); padding-right: var(--a2); cursor: pointer; }
  .schalter input { width: 22px; height: 22px; accent-color: var(--akzent); }
  .klein, p { margin: 0; font-size: 14px; }
</style>
