<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Rahmen für Arcade-Spiele: Leinwand mit fester Welt, Startbild, Pause (auch automatisch, wenn die Seite
     verdeckt wird), Bestwert, Spielende. Fester Zeitschritt, Zeichnen mit der Bildrate des Geräts (bis 120 Hz). -->
<script lang="ts">
  import { format, t, tn } from '../../texte';
  import { onMount } from 'svelte';
  import { leereEingabe, type Arcade, type Eingabe, type Klangart } from './motor';
  import { lesen, schreiben } from '../../kern/speicher';
  import { melde, spieleTon, tonBereit, meldeEnde, neuerRekord } from '../../ui/rueckmeldung';
  import { einst } from '../../app/einstellungen.svelte';
  import { konfetti, ruetteln } from '../../ui/effekte';
  import { Rekorder, Abspieler, type Aufnahme } from './aufnahme';
  import { standbild, VideoAufnahme } from '../../ui/medien';
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  let huelle: HTMLDivElement;
  let stoppBis = 0; // Treffer-Stopp: Welt hält wenige Millisekunden an, damit ein Treffer Gewicht bekommt

  let { id, titel, hinweis, neu, optionen = [], option = $bindable(0) }: {
    id: string; titel: string; hinweis: string; neu: (option: number, samen: number) => Arcade;
    optionen?: string[]; option?: number;
  } = $props();
  const stufenTexte = $derived(optionen); // eigener Name: im Snippet „optionen“ der Vorschaltseite wäre der Name verdeckt

  let leinwand: HTMLCanvasElement;
  let spiel: Arcade | null = null;
  let phase: 'start' | 'laeuft' | 'pause' | 'vorbei' | 'wiederholung' = $state('start');
  let rekorder: Rekorder | null = null, samen = 1;
  let aufnahmen: Aufnahme[] = $state([]);
  let abspieler: Abspieler | null = null;
  let wSchritt = $state(0), wGesamt = $state(1), wLaeuft = $state(false), wTempo = $state(1), video: VideoAufnahme | null = $state(null);
  let punkte = $state(0), leben = $state(0), stufe = $state(1), bestwert = $state(0), neuerBestwert = $state(false);
  const e: Eingabe = leereEingabe();
  let tippOffen = false, wischStart: { x: number; y: number } | null = null;
  const schluessel = () => `arcade/${id}/${option}`;

  $effect(() => { void option; void (async () => { bestwert = (await lesen<number>(schluessel())) ?? 0; aufnahmen = (await lesen<Aufnahme[]>(`wiederholung/${id}`)) ?? []; })(); });

  let groesse = () => {};
  function starten() {
    tonBereit();
    samen = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
    spiel = neu(option, samen); groesse(); rekorder = new Rekorder();
    punkte = 0; neuerBestwert = false; phase = 'laeuft';
  }
  async function ende() {
    phase = 'vorbei'; meldeEnde(!!spiel && neuerRekord(spiel.punkte, bestwert));
    if (spiel && rekorder) {
      // die letzten fünf Partien je Spiel bleiben als Wiederholung (nur Eingaben, wenige KB)
      const a: Aufnahme = { v: 1, id, option, samen, schritte: rekorder.schritt, punkte: spiel.punkte, zeit: Date.now(), aenderungen: rekorder.aenderungen };
      aufnahmen = [a, ...aufnahmen].slice(0, 5); rekorder = null;
      await schreiben(`wiederholung/${id}`, aufnahmen);
    }
    if (spiel && spiel.punkte > bestwert) { const alt = bestwert; bestwert = spiel.punkte; neuerBestwert = true; await schreiben(schluessel(), bestwert); if (alt > 0) konfetti(130); }
  }
  const TON: Record<Klangart, [number, number]> = { tick: [660, 0.05], treffer: [880, 0.08], boom: [110, 0.25], punkt: [1320, 0.07], verloren: [196, 0.4], stufe: [988, 0.25] };
  function klang(k: Klangart) {
    spieleTon(TON[k][0], TON[k][1]);
    if (k === 'boom' || k === 'verloren') { melde('setzen'); ruetteln(huelle, k === 'verloren' ? 9 : 5); }
    if (k === 'treffer' || k === 'boom') stoppBis = performance.now() + (k === 'boom' ? 70 : 35);
  }

  // Welt auf Leinwand: einpassen, mittig, Seitenverhältnis bleibt.
  let massstab = 1, versatzX = 0, versatzY = 0, dpr = 1;
  function welt(px: number, py: number) {
    const r = leinwand.getBoundingClientRect();
    return { x: (px - r.left - versatzX) / massstab, y: (py - r.top - versatzY) / massstab };
  }
  function runter(ev: PointerEvent) {
    ev.preventDefault();
    if (phase === 'wiederholung') { wLaeuft = !wLaeuft; return; }
    if (phase === 'start' || phase === 'vorbei') { starten(); return; }
    if (phase === 'pause') { phase = 'laeuft'; return; }
    leinwand.setPointerCapture(ev.pointerId);
    const w = welt(ev.clientX, ev.clientY);
    e.x = w.x; e.y = w.y; e.gedrueckt = true; tippOffen = true; wischStart = w;
  }
  function bewegen(ev: PointerEvent) {
    if (!e.gedrueckt) return;
    const w = welt(ev.clientX, ev.clientY);
    e.x = w.x; e.y = w.y;
    if (wischStart) {
      const dx = w.x - wischStart.x, dy = w.y - wischStart.y;
      if (Math.hypot(dx, dy) > 28) { e.wisch = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'u' : 'o'); wischStart = w; }
    }
  }
  function hoch() { e.gedrueckt = false; e.x = null; e.y = null; wischStart = null; }
  const TASTEN: Record<string, keyof Eingabe> = { ArrowLeft: 'links', a: 'links', ArrowRight: 'rechts', d: 'rechts', ArrowUp: 'hoch', w: 'hoch', ArrowDown: 'runter', s: 'runter', ' ': 'aktion', Enter: 'aktion' };
  const WISCH: Record<string, Eingabe['wisch']> = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'o', w: 'o', ArrowDown: 'u', s: 'u' };
  function taste(ev: KeyboardEvent, an: boolean) {
    const k = TASTEN[ev.key];
    if (ev.key === 'Escape' || ev.key === 'p') { if (an) phase = phase === 'laeuft' ? 'pause' : phase === 'pause' ? 'laeuft' : phase; return; }
    if (!k) return;
    ev.preventDefault();
    if (an && (phase === 'start' || phase === 'vorbei') && k === 'aktion') { starten(); return; }
    (e as unknown as Record<string, boolean>)[k] = an;
    if (an && !ev.repeat) { if (k === 'aktion') tippOffen = true; const w = WISCH[ev.key]; if (w) e.wisch = w; }
  }

  onMount(() => {
    groesse = () => {
      // Retro: grobes Pixelraster (etwa 3 Bildschirmpunkte je Pixel), mit harten Kanten hochskaliert; sonst volle Schärfe
      dpr = einst.retro ? 1 / 3 : Math.min(2, devicePixelRatio || 1);
      const r = leinwand.getBoundingClientRect();
      leinwand.width = Math.round(r.width * dpr); leinwand.height = Math.round(r.height * dpr);
      const W = spiel?.W ?? 360, H = spiel?.H ?? 640;
      massstab = Math.min(r.width / W, r.height / H); versatzX = (r.width - W * massstab) / 2; versatzY = (r.height - H * massstab) / 2;
    };
    const ro = new ResizeObserver(groesse); ro.observe(leinwand);
    const DT = 1 / 120;
    let rest = 0, letzt = performance.now(), rahmen = 0, zeit = 0;
    const schleife = (t: number) => {
      const dt = Math.min(0.1, (t - letzt) / 1000); letzt = t;
      if (spiel && phase === 'laeuft' && t >= stoppBis) {
        rest += dt; zeit += dt;
        while (rest >= DT) {
          e.tipp = tippOffen; tippOffen = false;
          rekorder?.merke(e);
          spiel.schritt(DT, e);
          e.wisch = null; e.tipp = false;
          rest -= DT;
          if (spiel.vorbei) break;
        }
        for (const k of spiel.klaenge.splice(0)) klang(k);
        punkte = spiel.punkte; leben = spiel.leben; stufe = spiel.stufe;
        if (spiel.vorbei) void ende();
      }
      if (abspieler && phase === 'wiederholung') {
        if (wLaeuft) {
          rest += dt * wTempo;
          while (rest >= DT && abspieler.schritt < abspieler.a.schritte) { abspieler.eins(wTempo !== 1); rest -= DT; }
          for (const k of abspieler.spiel.klaenge.splice(0)) spieleTon(TON[k][0], TON[k][1]);
          if (abspieler.schritt >= abspieler.a.schritte) { wLaeuft = false; video?.stopp(); }
        }
        spiel = abspieler.spiel; wSchritt = abspieler.schritt; zeit = abspieler.schritt / 120;
        punkte = spiel.punkte; leben = spiel.leben; stufe = spiel.stufe;
      }
      const c = leinwand.getContext('2d')!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#07080C'; c.fillRect(0, 0, leinwand.width, leinwand.height);
      c.setTransform(dpr * massstab, 0, 0, dpr * massstab, dpr * versatzX, dpr * versatzY);
      if (spiel) { c.save(); c.beginPath(); c.rect(0, 0, spiel.W, spiel.H); c.clip(); spiel.zeichne(c, zeit); c.restore(); }
      rahmen = requestAnimationFrame(schleife);
    };
    rahmen = requestAnimationFrame(schleife);
    // Vorschau im Startbild: ein ruhendes Spiel
    spiel = neu(option, 7); groesse();
    const verdeckt = () => { if (document.hidden && phase === 'laeuft') phase = 'pause'; };
    const ka = (ev: KeyboardEvent) => taste(ev, true), kb = (ev: KeyboardEvent) => taste(ev, false);
    document.addEventListener('visibilitychange', verdeckt); addEventListener('keydown', ka); addEventListener('keyup', kb);
    return () => { cancelAnimationFrame(rahmen); ro.disconnect(); document.removeEventListener('visibilitychange', verdeckt); removeEventListener('keydown', ka); removeEventListener('keyup', kb); };
  });
  $effect(() => { void einst.retro; groesse(); });
  $effect(() => { if (phase === 'start') { const o = option; spiel = neu(o, 7); groesse(); } });

  function ansehen(a: Aufnahme) {
    abspieler = new Abspieler(neu, a); spiel = abspieler.spiel; groesse();
    wGesamt = a.schritte; wSchritt = 0; wLaeuft = true; wTempo = 1; phase = 'wiederholung';
  }
  function springe(ziel: number) { if (!abspieler) return; abspieler.gehe(Math.max(0, Math.min(wGesamt, ziel))); wSchritt = abspieler.schritt; }
  async function bild() { await standbild(leinwand, `fasan-${id}-${wSchritt}`); melde('tick'); }
  function filmen() {
    if (video) { video.stopp(); return; }
    // Video ab der aktuellen Stelle bis zum Ende in Echtzeit aufnehmen
    video = new VideoAufnahme(leinwand, `fasan-${id}`, () => (video = null));
    wTempo = 1; wLaeuft = true;
  }
  const sek = (s: number) => `${Math.floor(s / 120 / 60)}:${String(Math.floor(s / 120) % 60).padStart(2, '0')}`;
</script>

{#if phase === 'start'}
  <Vorschalt spielen={starten}>
    {#snippet optionen()}
      {#if stufenTexte.length}<Wahl titel={t('arcade.schwierigkeit')} werte={stufenTexte.map((text, k) => ({ wert: k, text }))} bind:wert={option} merke={`wahl/${id}`} />{/if}
      <p class="steuerhinweis">{hinweis}</p>
    {/snippet}
    {#snippet stand()}
      <Werte werte={[{ wert: bestwert ? format(bestwert) : '–', text: t('vorschalt.bestwert') }, { wert: aufnahmen[0] ? format(aufnahmen[0].punkte) : '–', text: t('vorschalt.letztePartie') }]} />
    {/snippet}
    {#snippet zusatz()}
      {#if aufnahmen.length}<button class="knopf leise ansehen" onclick={() => ansehen(aufnahmen[0]!)}>{t('arcade.letztePartie', format(aufnahmen[0]!.punkte))}</button>{/if}
    {/snippet}
  </Vorschalt>
{/if}
<div class="arcade spielflaeche" class:verborgen={phase === 'start'} class:retro={einst.retro} bind:this={huelle}>
  <canvas bind:this={leinwand} onpointerdown={runter} onpointermove={bewegen} onpointerup={hoch} onpointercancel={hoch}
    aria-label={t('arcade.flaeche', titel)}></canvas>
  {#if phase === 'laeuft' || phase === 'pause'}
    <div class="hud">
      <span class="punkte">{format(punkte)}</span>
      {#if leben > 0}<span class="leben" aria-label={t('arcade.lebenAnzahl', leben)}>{'♥'.repeat(Math.min(leben, 6))}</span>{/if}
      <span class="stufe">{t('allg.stufe', stufe)}</span>
      <button class="pause" onclick={() => (phase = phase === 'pause' ? 'laeuft' : 'pause')} aria-label={t(phase === 'pause' ? 'allg.weiter' : 'allg.pause')}>{phase === 'pause' ? '▶' : 'Ⅱ'}</button>
    </div>
  {/if}
  {#if phase === 'wiederholung'}
    <div class="hud"><span class="punkte">{format(punkte)}</span><span class="stufe">{t('vier.wiederholung')} · {sek(wSchritt)} / {sek(wGesamt)}</span>
      {#if video}<span class="rec">{t('arcade.aufnahme')}</span>{/if}</div>
    <div class="steuerung" role="toolbar" aria-label={t('arcade.wiederholungSteuern')}>
      <input type="range" min="0" max={wGesamt} step="2" value={wSchritt} aria-label={t('arcade.stelleInDerPartie')} oninput={(ev) => { wLaeuft = false; springe(Number((ev.currentTarget as HTMLInputElement).value)); }} />
      <div class="knoepfe">
        <button onclick={() => { wLaeuft = false; springe(wSchritt - 120); }} aria-label={t('arcade.eineSekundeZurueck')}>⏪</button>
        <button onclick={() => { wLaeuft = false; springe(wSchritt - 4); }} aria-label={t('arcade.einBildZurueck')}>◀︎</button>
        <button class="haupt" onclick={() => { if (wSchritt >= wGesamt) springe(0); wLaeuft = !wLaeuft; }} aria-label={t(wLaeuft ? 'vier.anhalten' : 'vier.abspielen')}>{wLaeuft ? 'Ⅱ' : '▶'}</button>
        <button onclick={() => { wLaeuft = false; springe(wSchritt + 4); }} aria-label={t('arcade.einBildVor')}>▶︎</button>
        <button onclick={() => { wLaeuft = false; springe(wSchritt + 120); }} aria-label={t('arcade.eineSekundeVor')}>⏩</button>
        <button onclick={() => (wTempo = wTempo === 1 ? 2 : wTempo === 2 ? 0.25 : wTempo === 0.25 ? 0.5 : 1)} aria-label={t('arcade.tempo', wTempo)}>{wTempo}×</button>
        <button onclick={bild} aria-label={t('arcade.standbildSpeichern')}>📷</button>
        <button onclick={filmen} aria-label={t(video ? 'arcade.videoAus' : 'arcade.videoAn')}>{video ? '■' : '🎬'}</button>
        <button onclick={() => { wLaeuft = false; video?.stopp(); abspieler = null; phase = 'vorbei'; }} aria-label={t('arcade.wiederholungSchliessen')}>✕</button>
      </div>
    </div>
  {/if}
  {#if phase === 'pause' || phase === 'vorbei'}
    <div class="schicht" class:durchsichtig={phase === 'pause'}>
      {#if phase === 'pause'}
        <h2>{t('arcade.pause')}</h2>
        <button class="knopf gross" onclick={() => (phase = 'laeuft')}>{t('allg.weiter')}</button>
      {:else}
        <h2>{t('arcade.vorbei')}</h2>
        <p class="ergebnis">{tn('allg.punkte', punkte)}</p>
        <p class="best">{neuerBestwert ? t('arcade.neuerBestwert') : t('allg.bestwert', format(bestwert))}</p>
        <button class="knopf gross" onclick={starten}>{t('arcade.nochmal')}</button>
        <button class="knopf leise hell" onclick={() => (phase = 'start')}>{t('vorschalt.einstellungen')}</button>
        {#if aufnahmen.length}<button class="knopf leise hell" onclick={() => ansehen(aufnahmen[0]!)}>{t('arcade.wiederholungAnsehen')}</button>{/if}
      {/if}
    </div>
  {/if}
</div>

<style>
  .verborgen { display: none; }
  .steuerhinweis { margin: 0; color: var(--leise); font-size: 16px; line-height: 1.45; }
  .ansehen { justify-self: start; align-self: flex-start; }
  .arcade { position: relative; flex: 1; min-height: 440px; border-radius: var(--r3); overflow: hidden; background: #07080C; color: #fff; }
  /* Retro: harte Pixel, feste Zeilenstreifen (statische Ebene, kostet pro Bild nichts), Monospace-Anzeige */
  .retro canvas { image-rendering: pixelated; }
  .retro::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(to bottom, transparent 0 2px, rgb(0 0 0 / .22) 2px 3px); }
  .retro .hud { font-family: ui-monospace, 'Courier New', monospace; text-transform: uppercase; letter-spacing: .08em; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .hud { position: absolute; top: 8px; left: 12px; right: 8px; display: flex; align-items: center; gap: 12px; pointer-events: none; }
  .punkte { font-size: 22px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .leben { color: #FF5A6A; letter-spacing: 2px; }
  .stufe { flex: 1; opacity: .7; font-size: 14px; }
  .pause { pointer-events: auto; width: 48px; height: 48px; border-radius: 50%; border: 0; background: rgb(255 255 255 / .14); color: #fff; font-size: 18px; cursor: pointer; }
  .schicht { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px;
    background: linear-gradient(rgb(7 8 12 / .55), rgb(7 8 12 / .85)); text-align: center; padding: 24px; }
  .schicht.durchsichtig { background: rgb(7 8 12 / .6); }
  h2 { margin: 0; font-size: 34px; letter-spacing: -.01em; }
  .schicht p { margin: 0; max-width: 34ch; opacity: .85; line-height: 1.45; }
  .best { font-weight: 700; color: #FFD166; }
  .ergebnis { font-size: 26px; font-weight: 800; }
  .gross { min-width: 160px; min-height: 56px; font-size: 18px; }
  .steuerung { position: absolute; left: 8px; right: 8px; bottom: 8px; display: grid; gap: 6px; padding: 10px; border-radius: 16px; background: rgb(7 8 12 / .86); }
  .steuerung input { width: 100%; accent-color: #FFD166; }
  .knoepfe { display: flex; justify-content: space-between; gap: 2px; }
  .knoepfe button { flex: 1; min-width: 0; height: 44px; border: 0; border-radius: 10px; background: rgb(255 255 255 / .1); color: #fff; font-size: 16px; cursor: pointer; }
  .knoepfe .haupt { background: #FFD166; color: #07080C; font-weight: 800; }
  .rec { color: #FF5A6A; font-weight: 700; font-size: 14px; }
  .hell { color: #fff; border-color: rgb(255 255 255 / .5); }
</style>
