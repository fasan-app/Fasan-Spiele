<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Schlange. Die Spiellogik läuft im Takt, die Darstellung gleitet dazwischen (jedes Bild wird zwischen altem und
     neuem Stand gemischt), darum bewegt sich die Schlange flüssig statt Feld für Feld zu springen. Wischen wirkt sofort beim Wischen
     (nicht erst beim Loslassen), mehrere Richtungen hintereinander werden gemerkt. Pfeile/WASD, Steuerkreuz auf Touch-Geräten.
     Pausiert im Hintergrund. Einstellungen: Tempo, offener Rand, Größe. -->
<script lang="ts">
  import { t, type Schluessel } from '../../texte';
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import { onDestroy } from 'svelte';
  import { bytesToHex } from '@noble/hashes/utils.js';
  import { zufallsBytes } from '../../kern/zufall';
  import { lesen, schreiben } from '../../kern/speicher';
  import { melde, spieleKlang, meldeEnde, neuerRekord } from '../../ui/rueckmeldung';
  import { einst } from '../../app/einstellungen.svelte';
  import { schritt, start, takt, type Richtung, type Schlange } from './regeln';

  type Wahl = { tempo: number; durch: boolean; groesse: number };
  let wahl: Wahl = $state({ tempo: 1, durch: false, groesse: 17 });
  const neu = () => start(bytesToHex(zufallsBytes(16)), wahl.groesse, wahl.groesse, wahl.durch, wahl.tempo);
  let s: Schlange = $state(neu());
  let vorher: [number, number][] = [], letzterTakt = 0; // Stand vor dem letzten Takt (für das Gleiten)
  let laeuft = $state(false), beste = $state(0), canvas: HTMLCanvasElement | undefined = $state(), gestartet = $state(false);
  // Leinwand erscheint erst nach „Spielen“: dann einmal zeichnen
  $effect(() => { if (canvas) { vorher = s.koerper; zeichne(1); } });
  const schlange: Richtung[] = [];
  let bild = 0, zeitgeber: ReturnType<typeof setTimeout> | undefined;
  const rekordSchluessel = $derived(`rekord/schlange-${wahl.tempo}-${wahl.durch ? 'offen' : 'wand'}`);
  void lesen<Wahl>('schlange/wahl').then((w) => { if (w) { wahl = w; s = neu(); vorher = s.koerper; zeichne(0); } void ladeBeste(); });
  async function ladeBeste() { beste = (await lesen<number>(rekordSchluessel)) ?? 0; }

  function tick() {
    const alt = s.punkte;
    vorher = s.koerper;
    s = schritt(s, schlange.shift());
    letzterTakt = performance.now();
    if (s.punkte > alt) spieleKlang('stift', 0.9, 1.2 + Math.min(0.8, s.punkte / 60));
    if (s.ende) {
      laeuft = false; spieleKlang('aufprall', 1); if (neuerRekord(s.punkte, beste)) meldeEnde(true); else melde('falsch'); cancelAnimationFrame(bild); zeichne(1);
      if (s.punkte > beste) { beste = s.punkte; void schreiben(rekordSchluessel, beste); }
      return;
    }
    zeitgeber = setTimeout(tick, takt(s));
  }
  function los() {
    if (s.ende) { s = neu(); vorher = s.koerper; }
    laeuft = true; schlange.length = 0; letzterTakt = performance.now();
    clearTimeout(zeitgeber); zeitgeber = setTimeout(tick, takt(s));
    cancelAnimationFrame(bild); bild = requestAnimationFrame(schleife);
  }
  function pause() { laeuft = false; clearTimeout(zeitgeber); cancelAnimationFrame(bild); }
  function richtung(r: Richtung) {
    if (!laeuft && !s.ende) los();
    const letzte = schlange[schlange.length - 1] ?? s.richtung;
    if (r === letzte || (r + 2) % 4 === letzte || schlange.length >= 2) return;
    schlange.push(r);
  }
  const sichtbar = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', sichtbar);
  onDestroy(() => { pause(); document.removeEventListener('visibilitychange', sichtbar); });

  function schleife(t: number) { zeichne(Math.min(1, (t - letzterTakt) / takt(s))); if (laeuft) bild = requestAnimationFrame(schleife); }

  function zeichne(p: number) {
    if (!canvas) return;
    if (einst.weniger) p = 1;
    const dpr = devicePixelRatio || 1, w = canvas.clientWidth;
    if (!w) return;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr); }
    const c = canvas.getContext('2d')!, z = canvas.width / s.b, css = getComputedStyle(canvas);
    c.fillStyle = css.getPropertyValue('--flaeche2'); c.fillRect(0, 0, canvas.width, canvas.height);
    // feines Raster
    c.fillStyle = css.getPropertyValue('--linie');
    for (let x = 0; x < s.b; x++) for (let y = 0; y < s.h; y++) if ((x + y) % 2) c.fillRect(x * z, y * z, z, z);
    // Apfel mit leichtem Puls
    const puls = 0.36 + 0.03 * Math.sin(performance.now() / 180);
    c.fillStyle = '#D55E00'; c.beginPath(); c.arc((s.apfel[0] + 0.5) * z, (s.apfel[1] + 0.5) * z, z * puls, 0, 7); c.fill();
    // Körper: Punkte zwischen altem und neuem Stand mischen (bei offenem Rand keine Linie quer übers Feld)
    const pkt = s.koerper.map(([x, y], i) => {
      const [ax, ay] = vorher[i] ?? vorher[vorher.length - 1] ?? [x, y];
      const sprung = Math.abs(ax - x) > 1 || Math.abs(ay - y) > 1;
      return sprung ? [x, y] : [ax + (x - ax) * p, ay + (y - ay) * p];
    });
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = css.getPropertyValue('--akzent'); c.lineWidth = z * 0.72;
    c.beginPath();
    pkt.forEach(([x, y], i) => {
      const X = (x! + 0.5) * z, Y = (y! + 0.5) * z, prev = pkt[i - 1];
      if (i === 0 || (prev && (Math.abs(prev[0]! - x!) > 1.5 || Math.abs(prev[1]! - y!) > 1.5))) c.moveTo(X, Y); else c.lineTo(X, Y);
    });
    c.stroke();
    // Kopf mit Augen in Blickrichtung
    const [hx, hy] = pkt[0]!, X = (hx! + 0.5) * z, Y = (hy! + 0.5) * z;
    c.fillStyle = css.getPropertyValue('--text'); c.beginPath(); c.arc(X, Y, z * 0.42, 0, 7); c.fill();
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][s.richtung]!;
    c.fillStyle = css.getPropertyValue('--grund');
    for (const sgn of [-1, 1]) { c.beginPath(); c.arc(X + dx! * z * 0.16 + dy! * sgn * z * 0.17, Y + dy! * z * 0.16 + dx! * sgn * z * 0.17, z * 0.09, 0, 7); c.fill(); }
  }
  $effect(() => { void canvas; zeichne(1); });

  const TASTEN: Record<string, Richtung> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 };
  let x0 = 0, y0 = 0, aktiv = false;
  function wischen(e: PointerEvent) {
    if (!aktiv) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    richtung(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    x0 = e.clientX; y0 = e.clientY; // weiterwischen in derselben Geste geht
  }
  async function setze(t: Partial<Wahl>) { pause(); wahl = { ...wahl, ...t }; s = neu(); vorher = s.koerper; zeichne(1); await schreiben('schlange/wahl', wahl); await ladeBeste(); }
</script>

<svelte:window onkeydown={(e) => { if (!gestartet) return; const r = TASTEN[e.key]; if (r !== undefined) { e.preventDefault(); richtung(r); } else if (e.key === ' ') { e.preventDefault(); if (laeuft) pause(); else los(); } }}
  onresize={() => zeichne(1)} />
{#if !gestartet}
  <Vorschalt spielen={() => { gestartet = true; }}>
    {#snippet optionen()}
      <Wahl titel={t('buehne.tempo')} werte={(['arcade.opt.gemuetlich', 'arcade.opt.normal', 'schlange.flott'] as const).map((k, i) => ({ wert: i, text: t(k) }))} wert={wahl.tempo} onwahl={(x) => setze({ tempo: x })} />
      <Wahl titel={t('schlange.rand')} werte={[{ wert: false, text: t('schlange.wand') }, { wert: true, text: t('schlange.offenerRand') }]} wert={wahl.durch} onwahl={(x) => setze({ durch: x })} />
      <Wahl titel={t('bloecke.groesse')} werte={([[13, 'bloecke.klein'], [17, 'buehne.mittel'], [23, 'bloecke.gross']] as const).map(([g, k]) => ({ wert: g as number, text: t(k) }))} wert={wahl.groesse} onwahl={(x) => setze({ groesse: x })} />
    {/snippet}
    {#snippet stand()}<Werte werte={[{ wert: beste ? String(beste) : '–', text: t('vorschalt.bestwert') }]} />{/snippet}
  </Vorschalt>
{:else}
<div class="spiel">
  <div class="kopf zahl"><span>{t('schlange.aepfel')} <strong>{s.punkte}</strong></span><span class="leise">{t('bloecke.bestes', beste)}</span></div>
  <div class="buehne">
    <canvas bind:this={canvas} class="feld" aria-label={t('schlange.spielfeldDerSchlange')}
      onpointerdown={(e) => { aktiv = true; x0 = e.clientX; y0 = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
      onpointermove={wischen}
      onpointerup={() => { aktiv = false; if (!laeuft) los(); }}
      onpointercancel={() => (aktiv = false)}></canvas>
    {#if !laeuft}
      <div class="decke">
        <p>{s.ende ? t('schlange.vorbei', s.punkte) : s.punkte ? t('allg.pause') : t('schlange.start')}</p>
        <button class="knopf" onclick={los}>{t(s.ende ? 'vier.nochEinmal' : 'schlange.los')}</button>
        <button class="knopf leise" onclick={() => (gestartet = false)}>{t('vorschalt.einstellungen')}</button>
      </div>
    {/if}
  </div>
  <div class="kreuz" aria-label={t('schlange.steuerkreuz')}>
    <button class="t hoch" aria-label={t('schlange.hoch')} onpointerdown={() => richtung(0)}>▲</button>
    <button class="t links" aria-label={t('schlange.links')} onpointerdown={() => richtung(3)}>◀</button>
    <button class="t pause" aria-label={t(laeuft ? 'allg.pause' : 'schlange.los')} onpointerdown={() => (laeuft ? pause() : los())}>{laeuft ? 'Ⅱ' : '▶'}</button>
    <button class="t rechts" aria-label={t('schlange.rechts')} onpointerdown={() => richtung(1)}>▶</button>
    <button class="t runter" aria-label={t('schlange.runter')} onpointerdown={() => richtung(2)}>▼</button>
  </div>
</div>
{/if}

<style>
  .spiel { display: flex; flex-direction: column; align-items: center; gap: var(--a3); }
  .kopf { display: flex; gap: var(--a5); font-size: 18px; }
  .buehne { position: relative; width: min(100%, 480px, calc(100dvh - 360px)); min-width: 240px; aspect-ratio: 1; }
  .feld { width: 100%; height: 100%; border-radius: var(--r2); touch-action: none; display: block; }
  .decke { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--a2);
    background: color-mix(in srgb, var(--grund) 78%, transparent); border-radius: var(--r2); padding: var(--a3); }
  .decke p { margin: 0; font-weight: 700; font-size: 18px; text-align: center; }
  .kreuz { display: grid; grid-template-areas: '. h .' 'l p r' '. u .'; grid-template-columns: repeat(3, 64px); grid-template-rows: repeat(3, 56px); gap: 6px; }
  .t { border: none; border-radius: var(--r2); background: var(--flaeche); font-size: 20px; cursor: pointer; touch-action: manipulation; }
  .hoch { grid-area: h; } .links { grid-area: l; } .rechts { grid-area: r; } .runter { grid-area: u; } .pause { grid-area: p; background: var(--flaeche2); }
  @media (pointer: fine) { .kreuz { display: none; } }
</style>
