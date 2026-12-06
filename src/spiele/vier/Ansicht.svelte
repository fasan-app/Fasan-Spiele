<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Vier in einer Reihe: gegen den Computer (Stufe 1–5), zu zweit an einem Gerät oder online in einem Raum (Muster von
     Mühle und Dame: Raumliste, Einladungslink, Lobby, Partie, Noch eine Runde). Jeder Zug läuft durch die Zugkette und wird sofort
     gespeichert; beim Wiederöffnen geht es an derselben Stelle weiter. Tippen, Klicken, Ziehen über die Spalten und Tastatur
     (Pfeile, Eingabe) gehen alle. Online kommt der Stand nur aus dem Raum: ein Stein fällt, wenn sein Zug angekommen ist. -->
<script lang="ts">
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import { t, type Schluessel } from '../../texte';
  import { onDestroy } from 'svelte';
  import { fallDauer, fallWeg, bedenkzeit } from './bewegung';
  import { Strom } from '../../kern/zufall';
  import { Zugkette, type Kopf } from '../../kern/zugkette';
  import { lesen, schreiben } from '../../kern/speicher';
  import { melde } from '../../ui/rueckmeldung';
  import Glanz from '../../ui/Glanz.svelte';
  import { konfetti, ruetteln } from '../../ui/effekte';
  import { zeichneVier, farben as stilFarben } from './bild';
  import { tipp, type Tipp } from './tipps';
  import { VideoAufnahme, standbild } from '../../ui/medien';
  import { einst } from '../../app/einstellungen.svelte';
  import { REIHEN, SPALTEN, vierRegeln, type VierZustand } from './regeln';
  import { onMount } from 'svelte';
  import OnlineWahl, { vorwaermen } from '../../app/netz/OnlineWahl.svelte';
  import OnlineSpiel from '../../app/netz/OnlineSpiel.svelte';
  import { onlineRaum } from '../../app/netz/kontext';
  import { OnlineRaum } from '../../app/netz/raum.svelte';
  import { sperreText } from '../../netz/texte';

  type Modus = { art: 'computer'; stufe: number; du: number } | { art: 'zuzweit' };
  const SPEICHER = 'partie/vier/lokal';
  const stufeName = (s: number) => t(`ki.stufe${s}` as Schluessel);

  let kette = $state<Zugkette<VierZustand, number> | null>(null);
  let modus = $state<Modus | null>(null);
  let zustand = $state<VierZustand | null>(null);
  let denkt = $state(false);
  let zeiger = $state(3);
  let schweben = $state<number | null>(null);
  let haelt = false;
  let gewaehlt = $state(2);
  let wackeln = $state(-1);
  let bilanz: Record<string, [number, number, number]> = $state({});
  let letzteStufe = $state(2);
  let beginn = $state<'ich' | 'computer' | 'zufall'>('ich');
  let gegen = $state<'computer' | 'zuzweit' | 'online'>('computer');

  // ---- Online: Raum aus dem Weg (#/online/<Raum>) ----
  const raumTag = onlineRaum();
  let onlineWahl: OnlineWahl | undefined = $state();
  let onlineKnopf = $state(''), onlineArbeitet = $state(false);
  const raum = new OnlineRaum<VierZustand, number>('vier', vierRegeln, { min: 2, max: 2 }, {
    zug: (spalte, _alt, neu) => { wartet.push(setTimeout(() => melde('setzen'), weniger() ? 0 : fallDauer(oberste(neu, spalte)))); },
    ende: (sieg) => {
      melde(sieg ? 'ende' : 'tick');
      if (sieg) setTimeout(() => konfetti(140), 500); else if (sieg === false) setTimeout(() => ruetteln(document.querySelector('svg.brett'), 5), 500);
    },
  });
  onMount(() => { if (raumTag) void raum.oeffnen(raumTag); else void vorwaermen('vier'); });
  onDestroy(() => raum.zerstoeren());

  const worker = new Worker(new URL('./ki.worker.ts', import.meta.url), { type: 'module' });
  let anfrage = 0;
  // Der Computer zieht nie sofort: Er wartet, bis der Stein des Menschen gelandet ist, und „überlegt“ dann eine menschlich
  // wirkende, zufällig schwankende Zeit (kürzer bei erzwungenen Zügen, länger im Mittelspiel). Rechnet er länger, wartet er nicht
  // zusätzlich. Danach gleitet sein Stein über die Spalte und fällt. Er sieht dabei nur das Brett (keine Tricks).
  const strom = Strom.frisch();
  let computerSpalte = $state<number | null>(null);
  let wartet: ReturnType<typeof setTimeout>[] = [];
  let anfrageZeit = 0, mindest = 0, wandern: ReturnType<typeof setTimeout> | undefined;
  /// Während der Computer überlegt, wandert sein Stein ruhig über benachbarte Spalten – wie eine Hand, die abwägt.
  function wandere(id: number) {
    wandern = setTimeout(() => {
      if (id !== anfrage || computerSpalte === null) return;
      const r = strom.bruch(), schritt = r < 0.4 ? -1 : r < 0.8 ? 1 : 0;
      computerSpalte = Math.max(0, Math.min(SPALTEN - 1, computerSpalte + schritt));
      wandere(id);
    }, 450 + strom.bruch() * 500);
  }
  worker.onmessage = (e: MessageEvent<{ id: number; zug: number }>) => {
    if (e.data.id !== anfrage || !kette) return;
    const id = e.data.id, zug = e.data.zug;
    const rest = Math.max(0, mindest - (performance.now() - anfrageZeit));
    wartet.push(setTimeout(() => {
      if (id !== anfrage) return;
      clearTimeout(wandern);
      const weg = Math.abs((computerSpalte ?? zug) - zug);
      computerSpalte = zug; // Stein gleitet über die gewählte Spalte, verharrt kurz, fällt
      wartet.push(setTimeout(() => { if (id !== anfrage) return; denkt = false; computerSpalte = null; ziehen(zug, true); }, 220 + weg * 90 + 180));
    }, rest));
  };
  onDestroy(() => { wartet.forEach(clearTimeout); clearTimeout(wandern); });
  onDestroy(() => worker.terminate());

  const ids = (m: Modus) => (m.art === 'computer' ? (m.du === 0 ? ['du', 'computer'] : ['computer', 'du']) : ['rot', 'blau']);

  void (async () => {
    bilanz = (await lesen<typeof bilanz>('bilanz/vier')) ?? {};
    letzteStufe = (await lesen<number>('vier/stufe')) ?? 2; gewaehlt = letzteStufe;
    const g = await lesen<{ modus: Modus; daten: ReturnType<Zugkette<VierZustand, number>['export']> }>(SPEICHER);
    if (g) {
      try {
        modus = g.modus;
        kette = Zugkette.laden(g.daten, vierRegeln);
        zustand = kette.zustand;
        computerDran();
      } catch { kette = null; modus = null; }
    }
  })();

  function neu(m: Modus) {
    const kopf: Kopf = { partie: crypto.randomUUID(), spiel: 'vier', regelVersion: 1, spieler: ids(m), optionen: {}, mindestApp: 1 };
    modus = m;
    kette = new Zugkette(kopf, vierRegeln);
    zustand = kette.zustand;
    if (m.art === 'computer') { letzteStufe = m.stufe; void schreiben('vier/stufe', m.stufe); }
    void sichern();
    computerDran();
  }

  async function sichern() {
    if (!kette || !modus) return;
    await schreiben(SPEICHER, { modus: $state.snapshot(modus), daten: kette.export() });
  }

  function computerDran() {
    if (!kette || !modus || modus.art !== 'computer' || kette.amZug !== 'computer') return;
    denkt = true;
    const z = kette.zustand, letzte = kette.alle[kette.laenge - 1];
    const gelandet = letzte ? fallDauer(oberste(z, letzte.zug)) : 0;
    mindest = gelandet + bedenkzeit(vierRegeln.zuege(z).length, z.zuege, strom.bruch());
    anfrageZeit = performance.now();
    computerSpalte = null;
    const id = ++anfrage;
    // erst wenn dein Stein liegt, nimmt der Computer seinen Stein auf – über der Spalte, in die du gespielt hast
    wartet.push(setTimeout(() => { if (id !== anfrage) return; computerSpalte = letzte?.zug ?? 3; wandere(id); }, gelandet + 120));
    worker.postMessage({ zustand: $state.snapshot(kette.zustand), stufe: modus.stufe, id });
  }

  function ziehen(spalte: number, vomComputer = false) {
    if (!kette || !zustand || (wieder !== null && !vomComputer)) return;
    const wer = kette.amZug;
    if (!wer || (wer === 'computer') !== vomComputer) return;
    const r = kette.anhaengen(kette.naechstes(wer, spalte));
    if (!r.ok) { melde('falsch'); wackeln = spalte; setTimeout(() => (wackeln = -1), 300); return; }
    zustand = kette.zustand;
    const reihe = oberste(zustand, spalte);
    wartet.push(setTimeout(() => melde('setzen'), weniger() ? 0 : fallDauer(reihe))); // Ton beim Aufprall, nicht beim Loslassen
    void sichern();
    const e = vierRegeln.ende(zustand);
    if (e) { void abschliessen(e.sieger); return; }
    computerDran();
  }

  async function abschliessen(sieger: number[]) {
    if (!modus || !kette) return;
    if (modus.art === 'computer') {
      const k = String(modus.stufe);
      const [s, u, n] = bilanz[k] ?? [0, 0, 0];
      const duGewinnst = sieger.length === 1 && kette.kopf.spieler[sieger[0]!] === 'du';
      bilanz[k] = sieger.length === 0 ? [s, u + 1, n] : duGewinnst ? [s + 1, u, n] : [s, u, n + 1];
      await schreiben('bilanz/vier', $state.snapshot(bilanz));
      melde(duGewinnst ? 'ende' : 'tick');
      if (duGewinnst) setTimeout(() => konfetti(140), 500); else if (sieger.length) setTimeout(() => ruetteln(document.querySelector('svg.brett'), 5), 500);
    } else { melde('ende'); if (sieger.length) setTimeout(() => konfetti(140), 500); }
  }

  function beenden() { modus = null; kette = null; zustand = null; denkt = false; anfrage++; void schreiben(SPEICHER, null); }

  // Wiederholung: Stand nach `wieder` Zügen, aus der Zugkette nachgerechnet (nie gespeichert, immer abgeleitet)
  let wieder = $state<number | null>(null), wiederLaeuft = $state(false), video: VideoAufnahme | null = $state(null);
  const wZuege = $derived.by(() => { void zustand; return kette ? kette.alle.map((g) => g.zug as number) : []; });
  const stand = (n: number) => wZuege.slice(0, n).reduce((z, zug) => vierRegeln.ziehe(z, zug), vierRegeln.start(2));
  const bild = $derived(wieder !== null && kette ? stand(wieder) : zustand);
  let wTakt: ReturnType<typeof setInterval> | undefined;
  $effect(() => {
    clearInterval(wTakt);
    if (wiederLaeuft) wTakt = setInterval(() => { if (wieder !== null && wieder < wZuege.length) wieder++; else wiederLaeuft = false; }, 900);
    return () => clearInterval(wTakt);
  });
  function wiederholung() { wieder = 0; wiederLaeuft = true; schweben = null; }
  async function vierStandbild() {
    if (!bild) return;
    const cv = document.createElement('canvas'); cv.width = 700; cv.height = 700;
    zeichneVier(cv.getContext('2d')!, bild, stilFarben(), undefined, wieder !== null ? t('vier.zugVon', wieder, wZuege.length) : '');
    await standbild(cv, `fasan-vier-zug-${wieder ?? wZuege.length}`);
  }
  /// Video der ganzen Partie: jeder Stein fällt wie im Spiel, eine Leinwand außerhalb des Bildschirms wird aufgenommen.
  function vierVideo() {
    if (video) { video.stopp(); return; }
    const cv = document.createElement('canvas'); cv.width = 700; cv.height = 700;
    const c = cv.getContext('2d')!, f = stilFarben();
    zeichneVier(c, vierRegeln.start(2), f);
    video = new VideoAufnahme(cv, 'fasan-vier-partie', () => (video = null));
    let n = 0, t0 = performance.now();
    const schritt = (jetzt: number) => {
      if (!video) return;
      const vorher = stand(n), zug = wZuege[n];
      if (zug === undefined) { zeichneVier(c, vorher, f, undefined, t('vier.ende')); setTimeout(() => video?.stopp(), 1200); return; }
      const nachher = vierRegeln.ziehe(vorher, zug), r = oberste(nachher, zug), d = fallDauer(r) * 1.55, u = Math.min(1, (jetzt - t0) / d);
      zeichneVier(c, nachher, f, { c: zug, r, dy: fallWeg(u, r), p: vorher.amZug }, t('vier.zugVon', n + 1, wZuege.length));
      if (jetzt - t0 > d + 450) { n++; t0 = jetzt; }
      requestAnimationFrame(schritt);
    };
    requestAnimationFrame(schritt);
  }
  // Trainer: auf Wunsch ein Hinweis; eingeschaltet meldet er sich von selbst, wenn es wirklich zählt (Sieg, Abwehr, Falle, Doppeldrohung)
  let trainer = $state(false), gezeigt: Tipp | null = $state(null);
  $effect(() => { void lesen<boolean>('vier/trainer').then((t) => (trainer = !!t)); });
  const menschDran = $derived(!!kette && !!zustand && wieder === null && !denkt && (kette.amZug === 'du' || modus?.art === 'zuzweit'));
  $effect(() => {
    void zustand;
    gezeigt = null;
    if (trainer && menschDran && zustand && !vierRegeln.ende(zustand)) { const t = tipp(zustand); if (t.art !== 'regel') gezeigt = t; }
  });
  const ende = $derived(zustand ? vierRegeln.ende(zustand) : null);
  const linie = $derived(new Set((bild?.linie ?? []).map(([c, r]) => `${c},${r}`)));
  const text = $derived.by(() => {
    if (!zustand || !kette || !modus) return '';
    if (wieder !== null) return `${t('vier.wiederholung')} · ${t('vier.zugVon', wieder, wZuege.length)}`;
    if (ende) {
      if (!ende.sieger.length) return t('vier.unentschieden');
      const w = kette.kopf.spieler[ende.sieger[0]!];
      return w === 'du' ? t('vier.duGewinnst') : w === 'computer' ? t('vier.computerGewinnt') : t('vier.spielerGewinnt', w === 'rot' ? 1 : 2);
    }
    if (denkt) return t('vier.ueberlegt');
    const w = kette.amZug;
    return w === 'du' ? t('vier.duDran') : t('vier.spielerDran', w === 'rot' ? 1 : 2);
  });

  /// Reihe des zuletzt in diese Spalte gefallenen Steins
  const oberste = (z: VierZustand, c: number) => { const i = z.felder[c]!.indexOf(-1); return (i < 0 ? REIHEN : i) - 1; };
  const weniger = () => einst.weniger || matchMedia('(prefers-reduced-motion: reduce)').matches;
  /// Fallen wie mit Schwerkraft (schneller werdend), kurzer gedämpfter Rückprall, Stillstand. Weg in Brett-Einheiten.
  function fall(_n: Element, { reihe }: { reihe: number }) {
    const d = fallDauer(reihe), gesamt = d * 1.55;
    return { duration: weniger() ? 0 : gesamt, css: (t: number) => `transform: translateY(${fallWeg(t, reihe)}px)` };
  }
  const tasten = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { zeiger = (zeiger + SPALTEN - 1) % SPALTEN; e.preventDefault(); }
    else if (e.key === 'ArrowRight') { zeiger = (zeiger + 1) % SPALTEN; e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { setze(zeiger); e.preventDefault(); }
    else if (/^[1-7]$/.test(e.key)) setze(Number(e.key) - 1);
  };
  const spalteAus = (e: PointerEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    return Math.max(0, Math.min(SPALTEN - 1, Math.floor(((e.clientX - r.left) / r.width) * SPALTEN)));
  };
  const farbe = (p: number) => (p === 0 ? 'var(--stein1)' : 'var(--stein2)');

  // ---- was das Brett zeigt: online der Stand des Raums, sonst die eigene Partie (oder die Wiederholung) ----
  const ol = $derived(raum.lage);
  const anzeige = $derived(raumTag ? (ol?.stand.zustand ?? null) : (bild ?? zustand));
  const anzEnde = $derived(raumTag ? (ol?.stand.ende ?? null) : ende);
  /** Darf jetzt jemand an diesem Gerät eine Spalte wählen? */
  const kannTippen = $derived(raumTag ? !!ol?.ziehenDarf : !ende && !denkt && wieder === null);
  /** Spalte gewählt: online über den Raum, sonst in die eigene Partie */
  function setze(spalte: number) {
    if (!raumTag) { ziehen(spalte); return; }
    if (!kannTippen) return;
    if (!raum.zug(spalte)) { melde('falsch'); wackeln = spalte; setTimeout(() => (wackeln = -1), 300); }
  }
  const onlineName = (p: number) => raum.name(p, t('brett.du'), (n) => t('brett.spieler', n));
  const onlineZeile1 = $derived.by(() => {
    if (!ol?.stand.zustand) return '';
    const e = ol.stand.ende;
    if (e) return !e.sieger.length ? t('vier.unentschieden') : e.sieger[0] === ol.meinPlatz ? t('vier.duGewinnst') : t('online.gewonnen', onlineName(e.sieger[0]!));
    return ol.amZugPlatz === ol.meinPlatz ? t('vier.duDran') : t('brett.spielerDran', onlineName(ol.amZugPlatz ?? 0));
  });
  const onlineZeile2 = $derived.by(() => {
    if (!ol || ol.stand.ende) return ' ';
    if (raum.zugFehler) return t('online.zugFehler', sperreText(raum.zugFehler as never));
    return ol.sperre && ol.sperre !== 'nicht-am-zug' ? sperreText(ol.sperre) : ' ';
  });
</script>

{#snippet brettBild(z: VierZustand)}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <svg viewBox="0 -40 700 680" class="brett" class:imRaum={!!raumTag} role="grid" aria-label={t('vier.spielbrettPfeiltastenWaehlenDie')} tabindex="0"
    onkeydown={tasten}
    onpointerdown={(e) => { if (!kannTippen) return; haelt = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); schweben = spalteAus(e); }}
    onpointermove={(e) => { if (haelt || e.pointerType === 'mouse') { const c = spalteAus(e); if (c !== schweben && haelt) melde('tick'); schweben = c; } }}
    onpointerleave={() => { if (!haelt) schweben = null; }}
    onpointercancel={() => { haelt = false; schweben = null; }}
    onpointerup={(e) => { if (!haelt) return; haelt = false; const c = spalteAus(e); zeiger = c; if (e.pointerType !== 'mouse') schweben = null; setze(c); }}>
    <!-- schwebender Stein: bleibt als Element bestehen, damit er gleitet statt zu springen -->
    <g class="gleiten"
      style:transform="translateX({(denkt ? (computerSpalte ?? 3) : (schweben ?? zeiger)) * 100}px)"
      style:opacity={(denkt && computerSpalte !== null) || (kannTippen && schweben !== null) ? 1 : 0}>
      <circle cx="50" cy="0" r="34" fill={farbe(z.amZug)} /><Glanz cx={50} cy={0} r={34} schatten={false} />
    </g>
    <g transform="translate(0 40)">
      <defs>
        <mask id="loecher">
          <rect width="700" height="600" fill="white" />
          {#each Array(SPALTEN) as _, c (c)}{#each Array(REIHEN) as _, r (r)}<circle cx={c * 100 + 50} cy={(REIHEN - 1 - r) * 100 + 50} r="40" fill="black" />{/each}{/each}
        </mask>
      </defs>
      <rect width="700" height="600" rx="28" fill="var(--loch)" />
      {#each z.felder as spalte, c (c)}
        <g class:wackeln={wackeln === c}>
          {#each spalte as p, r (r)}
            {#if p >= 0}
              <g in:fall={{ reihe: r }}><circle cx={c * 100 + 50} cy={(REIHEN - 1 - r) * 100 + 50} r="40" fill={farbe(p)} /><Glanz cx={c * 100 + 50} cy={(REIHEN - 1 - r) * 100 + 50} r={40} schatten={false} /></g>
              {#if linie.has(`${c},${r}`)}<circle cx={c * 100 + 50} cy={(REIHEN - 1 - r) * 100 + 50} r="22" fill="none" stroke="var(--grund)" stroke-width="8" />{/if}
            {/if}
          {/each}
        </g>
      {/each}
      <rect width="700" height="600" rx="28" fill="var(--brett)" mask="url(#loecher)" />
      {#if gezeigt?.spalte != null && wieder === null && !raumTag}
        <rect x={gezeigt.spalte * 100 + 6} y="6" width="88" height="588" rx="18" fill="none" stroke="#E9B23C" stroke-width="6" stroke-dasharray="14 10" class="tippspalte" />
      {/if}
      {#if (denkt && computerSpalte !== null) || (kannTippen && schweben !== null)}
        <rect class="spalte" x={(denkt ? computerSpalte! : schweben!) * 100 + 4} y="4" width="92" height="592" rx="20" fill={farbe(z.amZug)} opacity="0.16" />
      {/if}
      <rect x={zeiger * 100 + 4} y="4" width="92" height="592" rx="20" fill="none" stroke="var(--akzent)" stroke-width="4" class="zeiger" />
    </g>
  </svg>
{/snippet}

{#if raumTag}
  <OnlineSpiel lage={ol} link={raum.link} fehlt={raum.fehlt} spielId="vier" zeile1={onlineZeile1} zeile2={onlineZeile2}
    bereit={(b) => raum.bereit(b)} starten={() => raum.starten()} verlassen={() => void raum.verlassen(raumTag)} erneut={() => raum.wecken()}>
    {#snippet punkt()}<span class="punkt" style:background={farbe(ol?.amZugPlatz ?? 0)} style:opacity={ol?.amZugPlatz != null && !anzEnde ? 1 : 0}></span>{/snippet}
    {#snippet flaeche()}{#if anzeige}{@render brettBild(anzeige)}{/if}{/snippet}
  </OnlineSpiel>
{:else if !modus || !kette || !zustand}
  <Vorschalt spielen={() => { if (gegen === 'online') { void onlineWahl?.weiter(); return; } neu(gegen === 'zuzweit' ? { art: 'zuzweit' } : { art: 'computer', stufe: gewaehlt, du: beginn === 'ich' ? 0 : beginn === 'computer' ? 1 : (strom.bruch() < 0.5 ? 0 : 1) }); }}
    spielenText={gegen === 'online' ? onlineKnopf || undefined : undefined}>
    {#snippet optionen()}
      <Wahl titel={t('vorschalt.mitspielen')} werte={[{ wert: 'computer' as const, text: t('vorschalt.computer') }, { wert: 'zuzweit' as const, text: t('vorschalt.einGeraet') }, { wert: 'online' as const, text: t('vorschalt.online') }]} bind:wert={gegen} merke="wahl/vier-gegen" />
      {#if gegen === 'online'}
        <OnlineWahl bind:this={onlineWahl} spielId="vier" bind:knopfText={onlineKnopf} bind:arbeitet={onlineArbeitet} />
      {/if}
      <!-- Stärke und „Wer beginnt“ gelten nur gegen den Computer; beim Umschalten bleibt ihr Platz (nichts springt). -->
      <div class="optionen" class:aus={gegen !== 'computer'} class:weg={gegen === 'online'} inert={gegen !== 'computer'}>
        <Wahl titel={t('vorschalt.staerke')} werte={[1, 2, 3, 4, 5].map((k) => ({ wert: k, text: stufeName(k) }))} bind:wert={gewaehlt} />
        <Wahl titel={t('vier.werBeginnt')} werte={([['ich', 'vier.beginnIch'], ['computer', 'vier.beginnComputer'], ['zufall', 'vier.beginnZufall']] as const).map(([b, k]) => ({ wert: b, text: t(k) }))} bind:wert={beginn} merke="wahl/vier-beginn" />
        <p class="leise klein">{t('vier.derComputerSiehtNur')}</p>
      </div>
    {/snippet}
    {#snippet stand()}
      {@const b = bilanz[String(gewaehlt)] ?? [0, 0, 0]}
      <Werte werte={[{ wert: String(b[0]), text: t('vorschalt.siege') }, { wert: String(b[1]), text: t('vorschalt.remis') }, { wert: String(b[2]), text: t('vorschalt.niederlagen') }]} />
      <p class="leise klein">{t('vorschalt.gegenStufe', stufeName(gewaehlt))}</p>
    {/snippet}
  </Vorschalt>
{:else}
  <div class="spiel">
    <p class="status" aria-live="polite">
      {#if !ende && !denkt}<span class="punkt" style:background={farbe(zustand.amZug)}></span>{/if}{text}
    </p>
    {@render brettBild(anzeige!)}
    {#if gezeigt}<p class="karte hinweis" role="status"><strong>{t('vier.trainer')}</strong> {gezeigt.text}</p>{/if}
    {#if wieder !== null}
      <div class="wsteuer" role="toolbar" aria-label={t('vier.wiederholung')}>
        <span class="leise zahl">{t('vier.zugVon', wieder, wZuege.length)}</span>
        <input type="range" min="0" max={wZuege.length} value={wieder} aria-label={t('vier.zugWaehlen')} oninput={(e) => { wiederLaeuft = false; wieder = Number((e.currentTarget as HTMLInputElement).value); }} />
        <div class="wknoepfe">
          <button onclick={() => { wiederLaeuft = false; wieder = 0; }} aria-label={t('vier.zumAnfang')}>⏮</button>
          <button onclick={() => { wiederLaeuft = false; wieder = Math.max(0, wieder! - 1); }} aria-label={t('vier.einZugZurueck')}>◀︎</button>
          <button class="haupt" onclick={() => { if (wieder! >= wZuege.length) wieder = 0; wiederLaeuft = !wiederLaeuft; }} aria-label={t(wiederLaeuft ? 'vier.anhalten' : 'vier.abspielen')}>{wiederLaeuft ? 'Ⅱ' : '▶'}</button>
          <button onclick={() => { wiederLaeuft = false; wieder = Math.min(wZuege.length, wieder! + 1); }} aria-label={t('vier.einZugVor')}>▶︎</button>
          <button onclick={() => { wiederLaeuft = false; wieder = wZuege.length; }} aria-label={t('vier.zumEnde')}>⏭</button>
          <button onclick={vierStandbild} aria-label={t('arcade.standbildSpeichern')}>📷</button>
          <button onclick={vierVideo} aria-label={t(video ? 'vier.videoAus' : 'vier.videoAn')}>{video ? '■' : '🎬'}</button>
          <button onclick={() => { wiederLaeuft = false; wieder = null; }} aria-label={t('arcade.wiederholungSchliessen')}>✕</button>
        </div>
      </div>
    {/if}
    <div class="leiste">
      {#if menschDran && !ende}<button class="knopf leise" onclick={() => zustand && (gezeigt = tipp(zustand))}>{t('vier.tipp')}</button>{/if}
      <label class="trainer"><input type="checkbox" bind:checked={trainer} onchange={() => schreiben('vier/trainer', trainer)} /> {t('vier.trainer2')}</label>
      {#if wieder === null && !denkt && wZuege.length}<button class="knopf leise" onclick={wiederholung}>{t('vier.wiederholung')}</button>{/if}
      {#if ende}
        <button class="knopf" onclick={() => modus && neu(modus.art === 'computer' ? { ...modus, du: 1 - modus.du } : modus)}>{t('vier.nochEinmal')}</button>
      {/if}
      <button class="knopf leise" onclick={beenden}>{t(ende ? 'vier.anderePartie' : 'vier.aufgeben')}</button>
      {#if modus.art === 'computer'}<span class="leise">{t('allg.stufe', modus.stufe)} · {stufeName(modus.stufe)}</span>{/if}
    </div>
  </div>
{/if}

<style>
  .optionen p, p.klein { margin: 0; }
  .optionen { display: grid; gap: var(--a4); transition: opacity var(--dauer); }
  .optionen.aus { opacity: .35; }
  .optionen.weg { display: none; }
  .klein { font-size: 14px; margin: var(--a3) 0 0; }
  .spiel { display: flex; flex-direction: column; align-items: center; gap: var(--a3); flex: 1; }
  .status { font-size: 18px; font-weight: 600; margin: 0; min-height: 28px; display: flex; align-items: center; gap: var(--a2); }
  .punkt { width: 16px; height: 16px; border-radius: 50%; display: inline-block; }
  .brett { width: min(100%, calc((100dvh - 220px) * 700 / 680), 720px); height: auto; touch-action: manipulation; cursor: pointer; outline: none; }
  /* online: das Brett füllt die Fläche des Online-Rahmens (im Seitenverhältnis, mittig) */
  .brett.imRaum { position: absolute; inset: 0; width: 100%; height: 100%; }
  .brett:focus-visible .zeiger { stroke-width: 6; }
  .zeiger { opacity: 0; }
  .brett:focus-visible .zeiger { opacity: 1; }
  .hinweis { margin: var(--a2) auto 0; max-width: 720px; border-left: 4px solid #E9B23C; }
  .trainer { display: inline-flex; align-items: center; gap: var(--a1); min-height: var(--ziel); padding: 0 var(--a2); cursor: pointer; }
  .trainer input { width: 22px; height: 22px; accent-color: var(--akzent); }
  .tippspalte { animation: puls 1.4s ease-in-out infinite; pointer-events: none; }
  @keyframes puls { 50% { opacity: .35; } }
  .wsteuer { display: grid; gap: var(--a1); width: min(100%, 720px); margin: var(--a2) auto 0; }
  .wsteuer input { width: 100%; accent-color: var(--akzent); }
  .wknoepfe { display: flex; gap: 4px; }
  .wknoepfe button { flex: 1; min-width: 0; height: var(--ziel); border: 0; border-radius: var(--r1); background: var(--flaeche2); color: var(--text); font-size: 16px; cursor: pointer; }
  .wknoepfe .haupt { background: var(--akzent); color: var(--auf-akzent); }
  .gleiten { transition: transform 220ms cubic-bezier(.3,.7,.3,1), opacity 160ms; filter: drop-shadow(0 6px 6px rgb(0 0 0 / .25)); }
  .spalte { transition: x 160ms; pointer-events: none; }
  .wackeln { animation: wackeln 0.3s; }
  @keyframes wackeln { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
  .leiste { display: flex; flex-wrap: wrap; gap: var(--a2); align-items: center; justify-content: center; }
</style>
