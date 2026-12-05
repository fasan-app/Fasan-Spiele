<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Sperrsteine: 2 bis 4 Plätze, jeder Mensch am Gerät oder Computer (Stufe 1–5). Bedienung: auf den Würfel tippen, dann
     eine Figur (oder das Haus) und das markierte Ziel. Der Finger darf ungenau sein: es zählt das nächste gültige Ziel in Reichweite.
     Nach einem Sperrstein setzt du ihn auf ein freies Feld. Bewegung nur über transform/opacity (Web Animations API). -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { t } from '../../texte';
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import Glanz from '../../ui/Glanz.svelte';
  import { melde, spieleKlang } from '../../ui/rueckmeldung';
  import { konfetti } from '../../ui/effekte';
  import { herein, hinaus, wenigerBewegung } from '../brett/bewegung';
  import { SperrPartie } from './partie.svelte';
  import { BREITE, FELDER, HAUS_X, HOEHE, NACHBARN, ZIEL, freieFelder, zugListe, type S, type Z } from './regeln';

  const C = 60, CY = 78; // Abstand der Spalten und der Reihen in Brett-Einheiten (Reihen weiter, damit das Brett die Höhe des Telefons nutzt)
  let bewegt = $state(-1); // Zugzahl, deren Zug gerade gezeigt wird (nur nach echtem Ziehen, nicht nach dem Laden)
  let alt = $state.raw<S | null>(null);
  let beruhigt = $state(true); // Würfel ist ausgerollt, Eingaben gelten
  let wurfUhr: ReturnType<typeof setTimeout> | undefined;
  let wuerfelEl: SVGSVGElement | undefined = $state();

  const partie = new SperrPartie({
    zug: (zug: Z, vorher: S, nachher: S) => {
      bewegt = partie.laenge; alt = vorher; wahl = null;
      if (zug.t === 'wurf') {
        beruhigt = false; clearTimeout(wurfUhr); wurfUhr = setTimeout(() => (beruhigt = true), wenigerBewegung() ? 0 : 520);
        spieleKlang('wuerfel');
        if (nachher.letzte.art === 'aussetzen') setTimeout(() => melde('falsch'), 650);
        wuerfelEl?.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(200deg) scale(1.18)', offset: .55 }, { transform: 'rotate(360deg) scale(1)' }], { duration: 520, easing: 'cubic-bezier(.3,.7,.3,1)' });
      } else if (zug.t === 'zug') {
        const e = nachher.letzte;
        spieleKlang('holz', 0.9);
        if (e.art === 'zug' && e.geschlagen !== null) setTimeout(() => spieleKlang('aufprall', 1), 170);
        if (e.art === 'zug' && e.sperre) setTimeout(() => spieleKlang('tafel', 0.9, 0.9), 120);
      } else spieleKlang('holz', 0.7, 0.8);
    },
    ende: (_s, sieg) => {
      melde(sieg === false ? 'tick' : 'ende');
      if (sieg !== false) setTimeout(() => konfetti(140), 400);
    },
  });
  void partie.laden();
  onDestroy(() => { partie.zerstoeren(); clearTimeout(wurfUhr); });

  // Vorschaltseite
  let anzahl = $state(2), art = $state<'computer' | 'tisch'>('computer'), stufe = $state(2);
  const los = () => partie.neu(art === 'computer' ? [0, ...Array<number>(anzahl - 1).fill(stufe)] : Array<number>(anzahl).fill(0));

  // Spiel
  const z = $derived.by(() => { void partie.laenge; return partie.zustand; });
  const ende = $derived.by(() => { void partie.laenge; return partie.ende; });
  const nMenschen = $derived(partie.modus ? partie.modus.plaetze.filter((x) => x === 0).length : 0);
  /** „Du“ nur, wenn genau ein Mensch gegen Computer spielt; sonst Spielernummer. */
  const istDu = (p: number) => partie.modus?.plaetze[p] === 0 && nMenschen === 1 && partie.modus.plaetze.some((x) => x > 0);
  const name = (p: number) => (partie.modus?.plaetze[p] === 0 ? (istDu(p) ? t('brett.du') : t('brett.spieler', p + 1)) : t('sperr.computerNr', p + 1));

  let wahl = $state<number | null>(null); // gewählte Figur (Feld, -1 = Haus)
  const kann = $derived(partie.menschDran && beruhigt);
  const zuege = $derived(z && kann && z.phase === 'zug' ? zugListe(z) : []);
  const frei = $derived(z && kann && z.phase === 'sperre' ? freieFelder(z) : []);
  const vonSet = $derived(new Set(zuege.map((x) => x.von)));
  const ziele = $derived(new Set(zuege.filter((x) => x.von === wahl).map((x) => x.nach)));
  $effect(() => { if (vonSet.size === 1) wahl = [...vonSet][0]!; else if (wahl !== null && !vonSet.has(wahl)) wahl = null; });

  const fx = (f: number) => FELDER[f]!.x * C + C / 2, fy = (f: number) => (HOEHE - 1 - FELDER[f]!.y) * CY + CY / 2;
  const SLOT: [number, number][] = [[-17, -21], [17, -21], [0, 0], [-17, 21], [17, 21]];
  const hausX = (p: number) => HAUS_X[z!.haus[p]!]! * C + C / 2, hausY = (HOEHE - 2) * CY + CY / 2;
  /** Mittelpunkt einer Figur: auf dem Feld oder im Haus (Platz k). */
  const ort = (p: number, k: number, f: number): [number, number] => (f >= 0 ? [fx(f), fy(f)] : [hausX(p) + SLOT[k]![0], hausY + SLOT[k]![1]]);
  const frisch = $derived(bewegt === partie.laenge && !!alt);
  const MARKEN = ['', 'ring', 'punkt', 'raute'] as const;

  const edges = (() => { let d = ''; for (let f = 0; f < FELDER.length; f++) for (const n of NACHBARN[f]!) if (n > f) d += `M${fx(f)} ${fy(f)}L${fx(n)} ${fy(n)}`; return d; })();

  function nahe(px: number, py: number, kand: { id: number; x: number; y: number }[], radius: number): number | null {
    let best: number | null = null, d = radius * radius;
    for (const k of kand) { const dx = k.x - px, dy = k.y - py, q = dx * dx + dy * dy; if (q < d) { d = q; best = k.id; } }
    return best;
  }
  function tippe(e: MouseEvent) {
    if (!z || !kann) return;
    const svg = e.currentTarget as SVGSVGElement, m = svg.getScreenCTM();
    if (!m) return;
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const feldKand = (ids: Iterable<number>) => [...ids].map((id) => ({ id, x: id >= 0 ? fx(id) : hausX(z.aktiv), y: id >= 0 ? fy(id) : hausY }));
    if (z.phase === 'sperre') {
      const f = nahe(q.x, q.y, feldKand(frei), 70);
      if (f !== null) partie.ziehen({ t: 'sperre', feld: f }); else melde('falsch');
      return;
    }
    if (z.phase !== 'zug') return;
    if (wahl !== null) {
      const ziel = nahe(q.x, q.y, feldKand(ziele), 62);
      if (ziel !== null) { partie.ziehen({ t: 'zug', von: wahl, nach: ziel }); return; }
    }
    const von = nahe(q.x, q.y, feldKand(vonSet), 62);
    if (von !== null) { wahl = wahl === von ? null : von; melde('tick'); return; }
    melde('falsch');
  }

  const hinweis = $derived.by(() => {
    if (!z || ende) return ' ';
    if (!partie.menschDran) return z.letzte.art === 'aussetzen' ? t('sperr.aussetzt', name(z.wer), z.letzte.augen) : ' ';
    return z.phase === 'wurf' ? t('sperr.hinweis.wurf') : z.phase === 'sperre' ? t('sperr.hinweis.sperre') : wahl === null ? t('sperr.hinweis.figur') : t('sperr.hinweis.ziel');
  });
  const zeile1 = $derived.by(() => {
    if (!z) return '';
    if (ende) {
      const w = ende.sieger[0]!, m = partie.modus!;
      return m.plaetze[w] === 0 ? (istDu(w) ? t('brett.duGewinnst') : t('brett.spielerGewinnt', w + 1)) : t('sperr.computerGewinnt', w + 1);
    }
    return istDu(z.aktiv) ? t('brett.duDran') : t('brett.spielerDran', name(z.aktiv));
  });

  const PUNKTE: Record<number, [number, number][]> = {
    1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  };

  let sicher = $state(false), sicherUhr: ReturnType<typeof setTimeout> | undefined;
  function beenden() {
    if (!sicher) { sicher = true; clearTimeout(sicherUhr); sicherUhr = setTimeout(() => (sicher = false), 3000); return; }
    clearTimeout(sicherUhr); sicher = false; partie.beenden();
  }
  onDestroy(() => clearTimeout(sicherUhr));
</script>

{#snippet figur(p: number, x: number, y: number, r: number)}
  <Glanz cx={x} cy={y} {r} licht={false} />
  <circle cx={x} cy={y} {r} style:fill="var(--sp{p})" />
  <Glanz cx={x} cy={y} {r} schatten={false} />
  {#if MARKEN[p] === 'ring'}<circle cx={x} cy={y} r={r * 0.5} fill="none" stroke="var(--grund)" stroke-opacity="0.9" stroke-width={r * 0.16} />
  {:else if MARKEN[p] === 'punkt'}<circle cx={x} cy={y} r={r * 0.26} fill="var(--grund)" fill-opacity="0.9" />
  {:else if MARKEN[p] === 'raute'}<rect x={x - r * 0.27} y={y - r * 0.27} width={r * 0.54} height={r * 0.54} transform="rotate(45 {x} {y})" fill="var(--grund)" fill-opacity="0.9" />{/if}
{/snippet}

{#if !partie.modus || !partie.zustand}
  {#if partie.geladen}
    <Vorschalt spielen={los}>
      {#snippet optionen()}
        <Wahl titel={t('sperr.anzahl')} werte={[2, 3, 4].map((k) => ({ wert: k, text: t('sperr.zahl', k) }))} bind:wert={anzahl} merke="sperrsteine/anzahl" />
        <Wahl titel={t('vorschalt.mitspielen')} werte={[{ wert: 'computer' as const, text: t('sperr.gegenComputer') }, { wert: 'tisch' as const, text: t('sperr.alleAmGeraet') }]} bind:wert={art} merke="sperrsteine/art" />
        <div class="optionen" class:aus={art !== 'computer'} inert={art !== 'computer'}>
          <Wahl titel={t('vorschalt.staerke')} werte={[1, 2, 3, 4, 5].map((k) => ({ wert: k, text: t(`ki.stufe${k}` as 'ki.stufe1') }))} bind:wert={stufe} merke="sperrsteine/stufe" />
          <p class="leise klein">{t('brett.computerSiehtNur')}</p>
        </div>
      {/snippet}
      {#snippet stand()}
        {@const b = partie.bilanz[String(stufe)] ?? [0, 0, 0]}
        <Werte werte={[{ wert: String(b[0]), text: t('vorschalt.siege') }, { wert: String(b[2]), text: t('vorschalt.niederlagen') }]} />
        <p class="leise klein">{t('vorschalt.gegenStufe', t(`ki.stufe${stufe}` as 'ki.stufe1'))}</p>
      {/snippet}
    </Vorschalt>
  {/if}
{:else}
  <div class="spiel">
    <div class="status" aria-live="polite">
      <p class="z1">
        <svg class="punkt" viewBox="0 0 20 20" aria-hidden="true" style:opacity={ende ? 0 : 1}><circle cx="10" cy="10" r="9" style:fill="var(--sp{z!.aktiv})" /></svg>
        <span>{zeile1}</span>
      </p>
      <p class="z2 leise">{hinweis}</p>
    </div>
    <div class="flaeche">
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <svg class="sperr" viewBox="0 0 {BREITE * C} {HOEHE * CY}" role="img" aria-label={t('sperr.brett')} onclick={tippe}>
        {#each HAUS_X as _, h (h)}
          {@const besitzer = z!.haus.indexOf(h)}
          <rect x={(HAUS_X[h]! - 1) * C + 3} y={(HOEHE - 3) * CY + 3} width={3 * C - 6} height={3 * CY - 6} rx="22"
            style:fill={besitzer >= 0 ? `color-mix(in srgb, var(--sp${besitzer}) 20%, transparent)` : 'var(--flaeche2)'} opacity={besitzer >= 0 ? 1 : 0.5} />
        {/each}
        <path d={edges} fill="none" stroke="var(--text)" stroke-opacity="0.32" stroke-width="7" stroke-linecap="round" />
        {#each FELDER as _, f (f)}<circle cx={fx(f)} cy={fy(f)} r="14" fill="var(--loch)" stroke="var(--text)" stroke-opacity="0.32" stroke-width="3" />{/each}
        <!-- Ziel oben: goldener Stern -->
        <circle cx={fx(ZIEL)} cy={fy(ZIEL)} r="30" fill="#E9B23C" />
        <path transform="translate({fx(ZIEL)} {fy(ZIEL)}) scale(1.15)" d="M0 -17L5 -6 17 -5 8 3 11 15 0 9 -11 15 -8 3 -17 -5 -5 -6Z" fill="#fff" fill-opacity="0.95" />

        <!-- mögliche Ziele und freie Felder für einen Sperrstein -->
        {#each frei as f (f)}<circle cx={fx(f)} cy={fy(f)} r="11" fill="var(--akzent)" opacity="0.75" />{/each}
        {#each [...ziele] as f (f)}
          <circle cx={fx(f)} cy={fy(f)} r="30" fill="none" stroke="var(--akzent)" stroke-width="6" class="ziel" />
          <circle cx={fx(f)} cy={fy(f)} r="14" fill="var(--akzent)" opacity="0.9" class="ziel" />
        {/each}

        <!-- Sperrsteine -->
        {#each z!.sperren as f (f)}
          <g class="sperre">
            <rect x={fx(f) - 22} y={fy(f) - 22} width="44" height="44" rx="10" fill="#1F1F1F" />
            <rect x={fx(f) - 22} y={fy(f) - 22} width="44" height="44" rx="10" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="3" />
            <path d="M{fx(f) - 12} {fy(f) - 12}L{fx(f) + 12} {fy(f) + 12}M{fx(f) + 12} {fy(f) - 12}L{fx(f) - 12} {fy(f) + 12}" stroke="#fff" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round" />
          </g>
        {/each}

        <!-- Figuren (alle gleich groß; Marke je Platz: kein Zeichen, Ring, Punkt, Raute) -->
        {#each z!.fig as figs, p (p)}
          {#each figs as f, k (`${p}-${k}-${frisch && alt && alt.fig[p]![k] !== f ? partie.laenge : 0}`)}
            {@const [x, y] = ort(p, k, f)}
            {@const von = frisch && alt && alt.fig[p]![k] !== f ? ort(p, k, alt.fig[p]![k]!) : null}
            <g use:herein={von ? { dx: von[0] - x, dy: von[1] - y } : null} class:waehlbar={kann && z!.phase === 'zug' && vonSet.has(f) && f >= 0}>
              {@render figur(p, x, y, f >= 0 ? 24 : 14)}
              {#if f >= 0 && wahl === f && p === z!.aktiv && kann}<circle cx={x} cy={y} r="33" fill="none" stroke="var(--akzent)" stroke-width="6" />{/if}
            </g>
          {/each}
        {/each}
        {#if kann && z!.phase === 'zug' && vonSet.has(-1)}
          <circle cx={hausX(z!.aktiv)} cy={hausY} r="40" fill="none" stroke={wahl === -1 ? 'var(--akzent)' : 'var(--text)'} stroke-opacity={wahl === -1 ? 1 : 0.35} stroke-width="5" stroke-dasharray={wahl === -1 ? '0' : '9 8'} />
        {/if}
      </svg>
    </div>
    <div class="leiste">
      {#if ende}
        <button class="knopf leise" onclick={() => partie.beenden()}>{t('brett.anderePartie')}</button>
        <button class="knopf" onclick={() => partie.nochmal()}>{t('brett.nochEinmal')}</button>
      {:else}
        <button class="knopf wurf" disabled={!(kann && z!.phase === 'wurf')} onclick={() => partie.wuerfeln()} aria-label={z!.augen ? `${t('sperr.wuerfeln')}. ${t('sperr.augen', z!.augen)}` : t('sperr.wuerfeln')}>
          <svg bind:this={wuerfelEl} viewBox="0 0 48 48" class="wuerfel" aria-hidden="true">
            <rect x="3" y="3" width="42" height="42" rx="10" fill="#fff" stroke="#1B1B1A" stroke-opacity="0.8" stroke-width="3" />
            <rect class="wglanz" x="4.5" y="4.5" width="39" height="39" rx="8.5" />
            {#each PUNKTE[z!.augen] ?? [] as [dx, dy], i (i)}<circle class="auge" cx={24 + dx * 11} cy={24 + dy * 11} r="4.2" fill="#1B1B1A" />{/each}
          </svg>
          <span>{t('sperr.wuerfeln')}</span>
        </button>
        <button class="knopf leise" onclick={beenden}>{t(sicher ? 'brett.wirklich' : 'brett.beenden')}</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .optionen { display: grid; gap: var(--a4); transition: opacity var(--dauer); }
  .optionen.aus { opacity: .35; }
  .klein { font-size: 14px; margin: var(--a2) 0 0; }
  .spiel { display: flex; flex-direction: column; align-items: stretch; gap: var(--a2); flex: 1; min-height: 0; }
  /* Zwei Zeilen fester Höhe: wechselnde Texte verschieben nie das Brett. */
  .status { display: grid; gap: 2px; }
  .status p { margin: 0; text-align: center; text-wrap: balance; hyphens: manual; overflow-wrap: normal; }
  .z1 { height: 24px; font-size: 17px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: var(--a2); }
  .z2 { height: 40px; font-size: 14px; line-height: 20px; }
  .punkt { width: 16px; height: 16px; flex: none; transition: opacity var(--dauer); }
  .flaeche { flex: 1; min-height: 300px; position: relative; }
  .sperr { position: absolute; inset: 0; width: 100%; height: 100%; max-width: 720px; margin: 0 auto; touch-action: manipulation; cursor: pointer; -webkit-tap-highlight-color: transparent; user-select: none; }
  .leiste { display: grid; grid-template-columns: 1fr 1fr; gap: var(--a2); align-items: center; }
  .leiste .knopf { padding: 0 var(--a2); min-width: 0; }
  .wurf { gap: var(--a2); }
  .wuerfel { width: 32px; height: 32px; flex: none; }
  .wurf:disabled { opacity: 1; }
  .wurf:disabled span { opacity: .55; }
  .ziel { pointer-events: none; animation: puls 1.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
  @keyframes puls { 50% { opacity: .55; } }
  .sperre { animation: erscheinen 260ms ease-out; transform-box: fill-box; transform-origin: center; }
  @keyframes erscheinen { from { opacity: 0; transform: scale(.5); } }
  @media (prefers-reduced-motion: reduce) { .ziel, .sperre { animation: none; } }
</style>
