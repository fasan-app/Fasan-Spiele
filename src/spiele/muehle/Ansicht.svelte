<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Mühle: gegen den Computer (Stufe 1–5) oder zu zweit an einem Gerät. Brett als SVG; oben und unten liegen die
     Steine, die noch gesetzt werden. Bedienung: freien Punkt tippen (setzen) oder eigenen Stein, dann Ziel; schließt der Zug eine
     Mühle, leuchten die Steine, die geschlagen werden dürfen. Tastatur: Pfeile wählen den Punkt, Eingabe tippt. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { t } from '../../texte';
  import Rahmen from '../brett/Rahmen.svelte';
  import Stein from '../brett/Stein.svelte';
  import { Partie } from '../brett/partie.svelte';
  import { melde } from '../../ui/rueckmeldung';
  import { konfetti, ruetteln } from '../../ui/effekte';
  import { herein, hereinDauer, hinaus } from '../brett/bewegung';
  import { PUNKTE, NACHBARN, STEINE, muehleRegeln as R, springt, vorSchlag, type MuehleZug } from './regeln';
  import type { Ende } from '../../kern/regeln';

  let landeZeit = $state(0); // ms bis der gezogene Stein liegt (dann wird ein geschlagener abgehoben)
  let bewegt = $state(-1); // Zugzahl, deren Zug gerade gezeigt wird (nur nach echtem Ziehen, nicht nach Rückgängig/Laden)
  const partie = new Partie('muehle', R, () => new Worker(new URL('./ki.worker.ts', import.meta.url), { type: 'module' }), {
    zug: (zz) => {
      const z0 = partie.zustand;
      bewegt = partie.laenge; wahl = null; offen = null;
      // Ton beim Aufsetzen; der Computer zieht erst, wenn der Stein liegt und ein geschlagener abgehoben ist
      const [dx, dy] = zuletzt && z0 ? herkunft(zuletzt, mover, z0.hand[mover as 0 | 1]) : [0, 0], d = hereinDauer({ dx, dy });
      landeZeit = d;
      setTimeout(() => melde('setzen'), Math.max(0, d - 100));
      if (zz.schlag !== null) setTimeout(() => melde('gut'), d + 140);
      partie.belegtBis = performance.now() + d + (zz.schlag !== null ? 120 + 420 : 0);
    },
    ende: (sieg) => {
      melde(sieg === false ? 'tick' : 'ende');
      if (sieg) setTimeout(() => konfetti(140), 400); else if (sieg === false) setTimeout(() => ruetteln(document.querySelector('svg.muehle'), 5), 400);
    },
  });
  void partie.laden();
  onDestroy(() => partie.zerstoeren());

  const X = (i: number) => PUNKTE[i]![0] * 100 + 50, Y = (i: number) => PUNKTE[i]![1] * 100 + 50;

  let wahl = $state<number | null>(null); // gewählter eigener Stein
  let offen = $state<{ von: number | null; nach: number } | null>(null); // Zug wartet auf die Wahl des geschlagenen Steins
  let zeiger = $state(0);

  const z = $derived.by(() => { void partie.laenge; return partie.zustand; });
  const ich = $derived(z ? z.amZug : 0);
  const zuege = $derived(z && partie.menschDran ? R.zuege(z) : []);
  const feld = $derived(z ? (offen ? vorSchlag(z.brett, ich, offen.von, offen.nach).brett : z.brett) : []);
  const schlagbar = $derived(offen ? new Set(zuege.filter((x) => x.von === offen!.von && x.nach === offen!.nach).map((x) => x.schlag!)) : new Set<number>());
  const beweglich = $derived(new Set(zuege.map((x) => x.von).filter((v): v is number => v !== null)));
  const ziele = $derived(offen ? new Set<number>() : new Set(zuege.filter((x) => x.von === wahl).map((x) => x.nach)));
  const setzen = $derived(!!z && z.hand[ich as 0 | 1] > 0);
  // Wer sitzt unten? Gegen den Computer du, zu zweit Spieler 1.
  const unten = $derived(partie.duPlatz ?? 0);

  function versuche(von: number | null, nach: number) {
    const passend = zuege.filter((x) => x.von === von && x.nach === nach);
    if (!passend.length) return false;
    const schlaege = new Set(passend.map((x) => x.schlag));
    if (schlaege.size === 1) partie.ziehen(passend[0]!);
    else { offen = { von, nach }; melde('tick'); }
    return true;
  }
  function tippe(i: number) {
    if (!z || !partie.menschDran) return;
    if (offen) {
      if (schlagbar.has(i)) partie.ziehen({ ...offen, schlag: i } as MuehleZug);
      else if (i === offen.nach) offen = null; // nochmal auf den neuen Stein: Zug zurücknehmen
      else melde('falsch');
      return;
    }
    if (setzen) { if (!versuche(null, i)) melde('falsch'); return; }
    if (beweglich.has(i)) { wahl = wahl === i ? null : i; melde('tick'); return; }
    if (wahl !== null && versuche(wahl, i)) return;
    if (z.brett[i] !== -1 || wahl !== null) melde('falsch');
    wahl = null;
  }

  /** Punkt unter dem Finger (im Umkreis von 48 Brett-Einheiten), sonst null. */
  function punktAus(e: MouseEvent): number | null {
    const svg = e.currentTarget as SVGSVGElement, m = svg.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    let best: number | null = null, d = 48 * 48;
    for (let i = 0; i < 24; i++) { const dx = X(i) - p.x, dy = Y(i) - p.y; if (dx * dx + dy * dy < d) { d = dx * dx + dy * dy; best = i; } }
    return best;
  }
  /** Pfeiltasten: nächster Punkt in dieser Richtung (zuerst auf derselben Linie). */
  function tasten(e: KeyboardEvent) {
    const r: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (r[e.key]) {
      const [dx, dy] = r[e.key]!, [x0, y0] = PUNKTE[zeiger]!;
      let best = zeiger, bd = Infinity;
      for (let i = 0; i < 24; i++) {
        const [x, y] = PUNKTE[i]!, vor = (x - x0) * dx + (y - y0) * dy, quer = Math.abs((x - x0) * dy) + Math.abs((y - y0) * dx);
        if (vor > 0 && vor + quer * 3 < bd) { bd = vor + quer * 3; best = i; }
      }
      zeiger = best; e.preventDefault();
    } else if (e.key === 'Enter' || e.key === ' ') { tippe(zeiger); e.preventDefault(); }
    else if (e.key === 'Escape') { wahl = null; offen = null; }
  }

  // Bewegung des letzten Zugs: der Stein gleitet vom Ausgangspunkt (oder aus dem Vorrat) zum Ziel, ein geschlagener Stein blendet aus.
  const vorratY = (p: number) => (p === unten ? 750 : -50);
  const vorratX = (k: number) => 350 + (k - (STEINE - 1) / 2) * 56;
  function herkunft(zug: MuehleZug, p: number, rest: number): [number, number] {
    return zug.von === null ? [vorratX(rest) - X(zug.nach), vorratY(p) - Y(zug.nach)] : [X(zug.von) - X(zug.nach), Y(zug.von) - Y(zug.nach)];
  }
  const zuletzt = $derived(z?.letzter ?? null);
  const frisch = $derived(bewegt === partie.laenge && !!zuletzt);
  const mover = $derived(z ? 1 - z.amZug : 0);

  const grund = (e: NonNullable<Ende>) => t(`muehle.grund.${e.grund}` as 'muehle.grund.steine');
  const hinweis = $derived.by(() => {
    if (!z || !partie.menschDran) return '';
    if (offen) return t('muehle.schlagen');
    if (setzen) return t('muehle.setzen');
    if (springt(z, ich)) return wahl === null ? t('muehle.springen') : t('muehle.springZiel');
    return wahl === null ? t('muehle.waehlen') : t('muehle.ziel');
  });
</script>

<Rahmen {partie} {hinweis} {grund}>
  {#snippet brett()}
    {#if z}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <svg class="muehle" viewBox="0 -84 700 868" role="grid" tabindex="0" aria-label={t('muehle.brett')}
        onclick={(e) => { const i = punktAus(e); if (i !== null) { zeiger = i; tippe(i); } }}
        onkeydown={tasten}>
        <!-- Vorrat: Steine, die noch gesetzt werden (oben Gegner, unten du) -->
        {#each [0, 1] as p (p)}
          {#each Array(STEINE) as _, k (k)}
            <g opacity={k < z.hand[p as 0 | 1] - (offen && offen.von === null && p === ich && k === z.hand[p as 0 | 1] - 1 ? 1 : 0) ? 1 : 0.12} class="vorrat">
              <Stein x={vorratX(k)} y={vorratY(p)} r={22} {p} />
            </g>
          {/each}
        {/each}
        <rect x="0" y="0" width="700" height="700" rx="28" fill="var(--brett)" />
        <g class="linien" fill="none" stroke="var(--text)" stroke-opacity="0.5" stroke-width="5" stroke-linecap="round">
          {#each [0, 1, 2] as k (k)}<rect x={50 + k * 100} y={50 + k * 100} width={600 - k * 200} height={600 - k * 200} />{/each}
          <path d="M350 50V250M350 450V650M50 350H250M450 350H650" />
        </g>
        {#each PUNKTE as _, i (i)}
          <circle cx={X(i)} cy={Y(i)} r="8" fill="var(--text)" opacity="0.5" class="punkt" />
          <circle cx={X(i)} cy={Y(i)} r="15" fill="var(--akzent)" opacity={ziele.has(i) ? 0.9 : 0} class="zielpunkt" />
        {/each}
        <!-- letzter Zug: Ausgangspunkt leise markiert -->
        {#if zuletzt && zuletzt.von !== null}<circle cx={X(zuletzt.von)} cy={Y(zuletzt.von)} r="24" fill="none" stroke="var(--text)" stroke-opacity="0.35" stroke-width="3" stroke-dasharray="6 6" />{/if}
        {#each feld as v, i (`${i}:${v}:${frisch && zuletzt?.nach === i ? partie.laenge : 0}:${offen?.nach === i ? 'o' : ''}`)}
          {#if v >= 0}
            {@const [dx, dy] = frisch && zuletzt?.nach === i ? herkunft(zuletzt!, mover, z.hand[mover as 0 | 1]) : offen?.nach === i && offen.von !== null ? [X(offen.von) - X(i), Y(offen.von) - Y(i)] : [0, 0]}
            <g use:herein={{ dx, dy }} class:waehlbar={beweglich.has(i) && wahl === null && !offen && !setzen}>
              <Stein x={X(i)} y={Y(i)} p={v} />
            </g>
            {#if wahl === i}<circle cx={X(i)} cy={Y(i)} r="42" fill="none" stroke="var(--akzent)" stroke-width="6" />{/if}
            {#if schlagbar.has(i)}<circle cx={X(i)} cy={Y(i)} r="44" fill="none" stroke="var(--schlecht)" stroke-width="6" stroke-dasharray="10 8" class="ziel" />{/if}
          {/if}
        {/each}
        {#if frisch && zuletzt?.schlag != null}
          {#key partie.laenge}<g class="weg" use:hinaus={landeZeit + 120}><Stein x={X(zuletzt.schlag)} y={Y(zuletzt.schlag)} p={z.amZug} /></g>{/key}
        {/if}
        <circle cx={X(zeiger)} cy={Y(zeiger)} r="48" fill="none" stroke="var(--akzent)" stroke-width="4" class="zeiger" />
      </svg>
    {/if}
  {/snippet}
</Rahmen>

<style>
  .muehle { position: absolute; inset: 0; width: 100%; height: 100%; max-width: 720px; margin: 0 auto; touch-action: manipulation; cursor: pointer; outline: none;
    -webkit-tap-highlight-color: transparent; user-select: none; }
  /* Tastatur-Zeiger nur bei Bedienung mit der Tastatur sichtbar */
  .zeiger { opacity: 0; pointer-events: none; }
  .muehle:focus-visible .zeiger { opacity: 1; }
  .zielpunkt { transition: opacity 160ms; pointer-events: none; }
  .vorrat { transition: opacity 200ms; }
  .ziel { animation: ziel 1.6s ease-in-out 1; }
  @keyframes ziel { 30% { opacity: .45; } }
  .weg { pointer-events: none; }
</style>
