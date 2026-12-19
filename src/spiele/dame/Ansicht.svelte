<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Dame: gegen den Computer (Stufe 1–5) oder zu zweit an einem Gerät. Brett als SVG (8×8, Spieler unten). Bedienung:
     eigenen Stein tippen, dann jedes Landefeld der Reihe nach (bei Mehrfachsprung Feld für Feld); sobald der Weg eindeutig und
     vollständig ist, wird gezogen. Bei Schlagzwang leuchten nur Steine, die schlagen dürfen. Tastatur: Pfeile wählen das Feld, Eingabe tippt. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { t } from '../../texte';
  import Rahmen from '../brett/Rahmen.svelte';
  import Stein from '../brett/Stein.svelte';
  import { Partie } from '../brett/partie.svelte';
  import { melde } from '../../ui/rueckmeldung';
  import { konfetti, ruetteln } from '../../ui/effekte';
  import { herein, hereinDauer, hinaus, stueck } from '../brett/bewegung';
  import { dameRegeln as R, VARIANTEN, wertungsKlasse, besitzer, istDame, muss, reihe, spalte, schlagfelder, type DameZug } from './regeln';
  import type { Ende } from '../../kern/regeln';
  import { buchen } from '../../kern/wertung';
  import { gewertet } from '../../kern/varianten';

  let bewegt = $state(-1); // Zugzahl, deren Zug gerade gezeigt wird (nur nach echtem Ziehen, nicht nach Rückgängig/Laden)
  const partie = new Partie('dame', R, () => new Worker(new URL('./ki.worker.ts', import.meta.url), { type: 'module' }), {
    zug: () => {
      bewegt = partie.laenge; weg = [];
      // Ton beim Aufsetzen, nicht beim Anheben; der Computer zieht erst, wenn alles liegt
      const d = hereinDauer(kurve), n = partie.zustand?.genommen.length ?? 0;
      setTimeout(() => melde(n ? 'gut' : 'setzen'), Math.max(0, d - 100));
      partie.belegtBis = performance.now() + Math.max(d, n ? abhebZeit(n - 1) + 420 : 0);
    },
    ende: (sieg, info) => {
      // Wertung (A31): nur gegen den Computer und nur mit einer Vorlage; freie Regelsätze werden nie gebucht (kern/wertung.ts)
      const k = info.zustand ? wertungsKlasse(info.zustand) : '';
      if (info.modus?.art === 'computer' && k && gewertet(k)) void buchen('dame', k, sieg === null ? 'unentschieden' : sieg ? 'sieg' : 'niederlage');
      melde(sieg === false ? 'tick' : 'ende');
      if (sieg) setTimeout(() => konfetti(140), 400); else if (sieg === false) setTimeout(() => ruetteln(document.querySelector('svg.dame'), 5), 400);
    },
  });
  void partie.laden();
  onDestroy(() => partie.zerstoeren());

  let weg = $state<number[]>([]); // gewählter Stein und bisherige Landefelder
  let zeiger = $state(0);

  const z = $derived.by(() => { void partie.laenge; return partie.zustand; });
  const zuege = $derived(z && partie.menschDran ? R.zuege(z) : []);
  // Wer sitzt unten? Gegen den Computer du, zu zweit Spieler 0. Sitzt Spieler 1 unten, ist das Brett gedreht.
  const unten = $derived(partie.duPlatz ?? 0);
  const X = (f: number) => (unten === 0 ? spalte(f) : 7 - spalte(f)) * 100 + 50;
  const Y = (f: number) => (unten === 0 ? reihe(f) : 7 - reihe(f)) * 100 + 50;

  const passend = $derived(zuege.filter((x) => weg.length > 0 && weg.every((f, i) => x.pfad[i] === f)));
  const beweglich = $derived(new Set(zuege.map((x) => x.pfad[0]!)));
  const ziele = $derived(new Set(weg.length ? passend.map((x) => x.pfad[weg.length]!) : []));
  const schlagend = $derived(z ? muss(z) : false);
  const geschlagenSoWeit = $derived(z && weg.length > 1 ? schlagfelder(z.brett, weg) : []);

  function tippe(f: number) {
    if (!z || !partie.menschDran) return;
    if (weg.length && ziele.has(f)) {
      const neu = [...weg, f], voll = zuege.find((x) => x.pfad.length === neu.length && neu.every((g, i) => x.pfad[i] === g));
      if (voll) { partie.ziehen(voll); return; }
      weg = neu; melde('tick'); return;
    }
    if (beweglich.has(f)) { weg = weg.length === 1 && weg[0] === f ? [] : [f]; melde('tick'); return; }
    if (weg.length > 1 && f === weg[weg.length - 1]) { weg = weg.slice(0, -1); return; } // letztes Landefeld nochmal: einen Schritt zurück
    if (weg.length || z.brett[f]! >= 0) melde('falsch');
    weg = [];
  }

  function feldAus(e: MouseEvent): number | null {
    const svg = e.currentTarget as SVGSVGElement, m = svg.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const sp = Math.floor(p.x / 100), re = Math.floor(p.y / 100);
    if (sp < 0 || sp > 7 || re < 0 || re > 7) return null;
    return unten === 0 ? re * 8 + sp : (7 - re) * 8 + (7 - sp);
  }
  function tasten(e: KeyboardEvent) {
    const r: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (r[e.key]) {
      const [dx, dy] = r[e.key]!, flip = unten === 0 ? 1 : -1;
      const c = Math.max(0, Math.min(7, spalte(zeiger) + dx * flip)), re = Math.max(0, Math.min(7, reihe(zeiger) + dy * flip));
      zeiger = re * 8 + c; e.preventDefault();
    } else if (e.key === 'Enter' || e.key === ' ') { tippe(zeiger); e.preventDefault(); }
    else if (e.key === 'Escape') weg = [];
  }

  // Bewegung des letzten Zugs: der Stein wird über alle Landefelder gehoben, geschlagene Steine werden abgehoben, sobald er über ihnen ist.
  const zuletzt = $derived(z?.letzter ?? null);
  const frisch = $derived(bewegt === partie.laenge && !!zuletzt);
  const nachZ = $derived(zuletzt ? zuletzt.pfad[zuletzt.pfad.length - 1]! : -1);
  /** Wann der k-te geschlagene Stein abgehoben wird: wenn der springende Stein über ihm ist */
  const abhebZeit = (k: number) => Math.round(stueck(283) * (k + 0.5));
  const kurve = $derived.by(() => {
    if (!zuletzt || !frisch) return { dx: 0, dy: 0, weg: [] as [number, number][] };
    const p = zuletzt.pfad, ende = p[p.length - 1]!;
    return { dx: X(p[0]!) - X(ende), dy: Y(p[0]!) - Y(ende), weg: p.slice(1, -1).map((g): [number, number] => [X(g) - X(ende), Y(g) - Y(ende)]) };
  });

  const grund = (e: NonNullable<Ende>) => t(`dame.grund.${e.grund}` as 'dame.grund.steine');
  const hinweis = $derived.by(() => {
    if (!z || !partie.menschDran) return '';
    if (weg.length > 1) return t('dame.weiter');
    if (weg.length === 1) return t('dame.ziel');
    return schlagend ? t('dame.zwang') : t('dame.waehlen');
  });
  const dunkel = (f: number) => ((reihe(f) + spalte(f)) & 1) === 1;
  const FELDER = Array.from({ length: 64 }, (_, i) => i);
</script>

<Rahmen {partie} {hinweis} {grund} varianten={VARIANTEN}>
  {#snippet brett()}
    {#if z}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <svg class="dame" viewBox="0 0 800 800" role="grid" tabindex="0" aria-label={t('dame.brett')}
        onclick={(e) => { const f = feldAus(e); if (f !== null) { zeiger = f; tippe(f); } }}
        onkeydown={tasten}>
        <defs><clipPath id="dame-rand"><rect width="800" height="800" rx="20" /></clipPath></defs>
        <g clip-path="url(#dame-rand)">
          <rect width="800" height="800" fill="var(--feld-hell)" />
          {#each FELDER as f (f)}
            {#if dunkel(f)}<rect x={X(f) - 50} y={Y(f) - 50} width="100" height="100" fill="var(--feld-dunkel)" />{/if}
          {/each}
        </g>
        <!-- letzter Zug: Ausgangsfeld leise markiert -->
        {#if zuletzt}<rect x={X(zuletzt.pfad[0]!) - 44} y={Y(zuletzt.pfad[0]!) - 44} width="88" height="88" rx="10" fill="none" stroke="var(--text)" stroke-opacity="0.5" stroke-width="4" stroke-dasharray="8 8" />{/if}
        {#each ziele as f (f)}<circle cx={X(f)} cy={Y(f)} r="20" fill="var(--akzent)" opacity="0.9" class="zielpunkt" />{/each}
        {#each weg.slice(1) as f (f)}<circle cx={X(f)} cy={Y(f)} r="12" fill="none" stroke="var(--akzent)" stroke-width="6" />{/each}
        {#each z.brett as v, f (`${f}:${v}:${frisch && nachZ === f ? partie.laenge : 0}`)}
          {#if v >= 0}
            <g use:herein={frisch && nachZ === f ? kurve : null} class:waehlbar={weg.length === 0 && beweglich.has(f)}>
              <Stein x={X(f)} y={Y(f)} r={38} p={besitzer(v)} dame={istDame(v)} />
            </g>
            {#if weg[0] === f}<circle cx={X(f)} cy={Y(f)} r="46" fill="none" stroke="var(--akzent)" stroke-width="7" />{/if}
            {#if weg.length === 0 && beweglich.has(f) && schlagend}<circle cx={X(f)} cy={Y(f)} r="46" fill="none" stroke="var(--akzent)" stroke-width="5" stroke-dasharray="12 8" />{/if}
            {#if geschlagenSoWeit.includes(f)}<circle cx={X(f)} cy={Y(f)} r="46" fill="none" stroke="var(--schlecht)" stroke-width="6" stroke-dasharray="10 8" />{/if}
          {/if}
        {/each}
        {#if frisch}
          {#key partie.laenge}
            {#each z.genommen as [f, v], k (f)}
              <g class="weg" use:hinaus={abhebZeit(k)}><Stein x={X(f)} y={Y(f)} r={38} p={besitzer(v)} dame={istDame(v)} /></g>
            {/each}
          {/key}
        {/if}
        <rect x={X(zeiger) - 48} y={Y(zeiger) - 48} width="96" height="96" rx="12" fill="none" stroke="var(--akzent)" stroke-width="4" class="zeiger" />
      </svg>
    {/if}
  {/snippet}
</Rahmen>

<style>
  .dame { position: absolute; inset: 0; width: 100%; height: 100%; max-width: 720px; margin: 0 auto; touch-action: manipulation; cursor: pointer; outline: none;
    -webkit-tap-highlight-color: transparent; user-select: none; }
  /* Spielfelder (dunkle Felder) sind immer die dunkleren, in Hell und Dunkel: `light-dark` folgt `color-scheme` der Seite. Vorher legte
     ein Überzug in Textfarbe die bespielten Felder im dunklen Stil heller als die leeren (Kontrastfehler, 05.12.). */
  .dame { --feld-hell: light-dark(var(--brett), color-mix(in srgb, var(--text) 22%, var(--brett)));
    --feld-dunkel: light-dark(color-mix(in srgb, var(--text) 34%, var(--brett)), var(--brett)); }
  .zeiger { opacity: 0; pointer-events: none; }
  .dame:focus-visible .zeiger { opacity: 1; }
  .zielpunkt { pointer-events: none; }
  .weg { pointer-events: none; }
</style>
