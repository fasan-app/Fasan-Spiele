<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Glücksrad: das Rad selbst. Das Zielfeld steht vor dem Drehen fest (Krypto-Zufall, siehe Ansicht); der Schwung
     der Wischgeste ändert nur, wie viele Runden es dreht. Stifte klicken hörbar und fühlbar, das Rad rollt wie mit Reibung aus. -->
<script lang="ts">
  import type { Feld } from './regeln';
  import { spieleKlang, tonBereit, tonZustand, vibriere } from '../../ui/rueckmeldung';
  import { zapfenStatistik } from '../../ui/klang';
  import { protokolliere } from '../../kern/protokoll';
  import { t, gross } from '../../texte';
  import { still } from '../../ui/effekte';
  import { bahnAsync, TAKT, ZAPFEN } from './physik';
  // Die Zunge ist ein biegsames Blatt wie beim echten Rad (weißer Kunststoff, ca. 3 : 1): Der Stift greift in der Mitte an, der Fuß
  // dreht sich mit, die Spitze bleibt zurück (Blatt biegt sich, gespannt), und beim Abrutschen schnalzt sie vor, schwingt über und
  // klingt in 2–3 Schwüngen ab. Zwei Glieder (Fuß, Spitze) als verschachtelte Ebenen: nur Transform, läuft im Compositor.
  const FUSS_GRAD = 2.3, BIEGUNG = -0.55, SPITZE_HZ = 13, SPITZE_DAEMPF = 0.16;
  function glieder(p: Float32Array): { fuss: number[]; spitze: number[] } {
    const w = 2 * Math.PI * SPITZE_HZ, dt = 1 / TAKT / 4, fuss: number[] = [], sp: number[] = [];
    let q = 0, qv = 0;
    for (let i = 0; i < p.length; i++) {
      const f = p[i]! * FUSS_GRAD, ziel = f * BIEGUNG;
      for (let k = 0; k < 4; k++) { qv += (w * w * (ziel - q) - 2 * SPITZE_DAEMPF * w * qv) * dt; q += qv * dt; }
      fuss.push(f); sp.push(q);
    }
    return { fuss, spitze: sp };
  }

  let { felder, wartet = false, onschwung }: { felder: Feld[]; wartet?: boolean; onschwung?: (schwung: number) => void } = $props();
  const FARBEN = ['#E5484D', '#F28C28', '#E9B23C', '#2BB673', '#14B8A6', '#3B82F6', '#6366F1', '#A855F7', '#EC4899'];
  // Leistung (Nutzer 05.12.: „hängt beim Drehen“): Früher zeichnete Svelte jedes Bild das ganze SVG neu, unter einem Schatten-Filter.
  // Jetzt dreht nur die Scheibe als eigene Ebene per Web Animations API im Compositor; Rahmen, Glanz, Nabe und Zeiger liegen still
  // darüber, der Schatten ist ein fester box-shadow. Klicks der Stifte rechnen den Winkel aus der Zeit, ohne das DOM anzufassen.
  let winkel = 0, zungeRest = 0, dreht = $state(false);
  let scheibe: HTMLDivElement | undefined = $state(), zeiger: HTMLDivElement | undefined = $state(), spitze: HTMLDivElement | undefined = $state();
  const seg = $derived(360 / felder.length);
  const R = 188;

  /**
   * Dreht so, dass der Zeiger oben auf Feld „ziel“ zeigt. Die Bahn kommt aus der Physik (physik.ts): Reibung, Stifte, Zunge an der Feder.
   * Sie ist vorab gerechnet und endet im Zielfeld; hier wird sie nur abgespielt (Scheibe und Zunge als Compositor-Animation),
   * Klang und Haptik folgen der echten Radgeschwindigkeit beim jeweiligen Anschlag.
   */
  export async function drehen(ziel: number, schwung = 1): Promise<void> {
    if (!scheibe) return;
    dreht = true;
    tonBereit();
    const bahn = await bahnAsync(felder.length, ziel, winkel, 650 + Math.min(1, Math.max(0, schwung) / 2) * 800, zungeRest);
    const n = bahn.winkel.length, dauerMs = (n - 1) / TAKT * 1000;
    const kw: Keyframe[] = [], kz: Keyframe[] = [], ks: Keyframe[] = [], g = glieder(bahn.zunge);
    for (let i = 0; i < n; i++) {
      const offset = i / (n - 1);
      kw.push({ offset, transform: `rotate(${bahn.winkel[i]}deg)` });
      kz.push({ offset, transform: `rotate(${-g.fuss[i]!}deg)` });
      ks.push({ offset, transform: `rotate(${-g.spitze[i]!}deg)` });
    }
    const opt = { duration: still() ? Math.min(dauerMs, 1200) : dauerMs, easing: 'linear', fill: 'forwards' as const };
    const aw = scheibe.animate(kw, opt), az = zeiger?.animate(kz, opt), as = spitze?.animate(ks, opt), t0 = performance.now();
    let k = 0, aktiv = true, letztesV = 600, vorher = performance.now(), langsamster = 0, uebersprungen = 0, vibr = 0;
    const statistik0 = { ...zapfenStatistik };
    const horch = () => {
      if (!aktiv) return;
      const jetzt = performance.now(), t = (jetzt - t0) / 1000;
      langsamster = Math.max(langsamster, jetzt - vorher); vorher = jetzt;
      // Stockt ein Bild, sind auf einmal viele Anschläge fällig: nur die letzten drei werden gespielt, sonst entsteht ein Stoß aus Dutzenden Tönen
      let faellig = 0;
      while (k + faellig < bahn.anschlaege.length && bahn.anschlaege[k + faellig]!.t <= t) faellig++;
      if (faellig > 3) { uebersprungen += faellig - 3; k += faellig - 3; }
      while (k < bahn.anschlaege.length && bahn.anschlaege[k]!.t <= t) {
        const a = bahn.anschlaege[k]!, v = Math.abs(a.v);
        if (a.art === 'schnapp') {
          // das „Klack“: Zunge schlägt zurück. Dieselbe Klangfamilie wie das Aufsetzen, nur lauter; Höhe nach Radtempo (schnell hell, langsam dumpf)
          spieleKlang('zapfen', Math.min(1, 0.35 + v / 650), Math.max(0.94, Math.min(1.08, 1.08 - letztesV / 9000)));
          if (v > 250 && jetzt - vibr > 45) { vibr = jetzt; vibriere(5); }
        } else { letztesV = v; spieleKlang('zapfen', Math.min(0.45, 0.12 + 70 / (v + 250)), 1.04); } // Stift hebt die Zunge an: leiser Verwandter
        k++;
      }
      requestAnimationFrame(horch);
    };
    requestAnimationFrame(horch);
    const ende = () => {
      aktiv = false;
      const g = zapfenStatistik.gespielt - statistik0.gespielt, v = zapfenStatistik.verworfen - statistik0.verworfen;
      protokolliere('gluecksrad', 'ton', `spin field=${ziel} hits=${bahn.anschlaege.length} played=${g} dropped=${v} skipped=${uebersprungen} longestFrameMs=${Math.round(langsamster)} audio=${tonZustand()}`);
    };
    return aw.finished.then(() => {
      ende(); winkel = bahn.ende % 360;
      zungeRest = bahn.zungeEnde;
      // Steht das Rad mit gebogener Zunge an einem Zapfen, bleibt die Zunge gebogen (Pose festschreiben, nicht zurückspringen lassen)
      try { aw.commitStyles(); az?.commitStyles(); as?.commitStyles(); aw.cancel(); az?.cancel(); as?.cancel(); } catch { /* Element weg */ }
      scheibe!.style.transform = `rotate(${winkel}deg)`; dreht = false;
    }, () => { ende(); dreht = false; });
  }

  let wisch: { x: number; y: number; t: number } | null = null;
  function runter(e: PointerEvent) { if (wartet) wisch = { x: e.clientX, y: e.clientY, t: e.timeStamp }; }
  function hoch(e: PointerEvent) {
    if (!wisch || !wartet || dreht) return;
    const d = Math.hypot(e.clientX - wisch.x, e.clientY - wisch.y), v = d / Math.max(16, e.timeStamp - wisch.t);
    wisch = null; onschwung?.(d < 10 ? 1 : v);
  }
  const pfad = (i: number) => {
    const a0 = (i * seg - 90) * Math.PI / 180, a1 = ((i + 1) * seg - 90) * Math.PI / 180;
    return `M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`;
  };
  const farbe = (f: Feld, i: number) => (f.t === 'bankrott' ? '#111111' : f.t === 'aussetzen' ? '#F4F2EE' : f.t === 'joker' ? '#E9B23C' : FARBEN[i % FARBEN.length]!);
  const schrift = (f: Feld, i: number) => (f.t === 'aussetzen' || f.t === 'joker' || (f.t === 'geld' && FARBEN[i % FARBEN.length] === '#E9B23C') ? '#1B1B1A' : '#FFFFFF');
  const text = (f: Feld) => (f.t === 'geld' ? String(f.betrag) : gross(t(`gr.feld.${f.t}`)));
</script>

<div class="rad spielflaeche" class:wartet role="button" tabindex={wartet ? 0 : -1} aria-label={t('gr.drehen')} aria-disabled={!wartet}
  onpointerdown={runter} onpointerup={hoch} onkeydown={(e) => { if (wartet && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); onschwung?.(1); } }}>
  <svg class="lage" viewBox="-205 -218 410 428" aria-hidden="true"><circle r="202" fill="#2A2118" /><circle r="196" fill="#E9B23C" /></svg>
  <div class="scheibe" bind:this={scheibe}>
    <svg viewBox="-205 -218 410 428" aria-hidden="true">
      {#each felder as f, i (i)}
        <path d={pfad(i)} fill={farbe(f, i)} stroke="#2A2118" stroke-width="1.5" />
        <text transform="rotate({i * seg + seg / 2}) translate(0 -{R - 10}) rotate(90)" text-anchor="start" dominant-baseline="central"
          font-size={f.t === 'geld' ? 19 : 11.5} font-weight="900" letter-spacing={f.t === 'geld' ? 0 : 0.5} fill={schrift(f, i)}>{text(f)}</text>
      {/each}
      <!-- Zapfen: an den Feldgrenzen und dazwischen (ZAPFEN je Feld), wie am echten Rad -->
      {#each { length: felder.length * ZAPFEN } as _, i (i)}<circle cx={(R + 2) * Math.cos((i * seg / ZAPFEN - 90) * Math.PI / 180)} cy={(R + 2) * Math.sin((i * seg / ZAPFEN - 90) * Math.PI / 180)} r={i % ZAPFEN === 0 ? 3.4 : 2.8} fill="#FFF6D8" stroke="#2A2118" stroke-width="1" />{/each}
    </svg>
  </div>
  <svg class="lage" viewBox="-205 -218 410 428" aria-hidden="true">
    <defs><radialGradient id="radglanz"><stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset=".55" stop-color="#fff" stop-opacity="0" /></radialGradient></defs>
    <circle class="radglanz" r={R} fill="url(#radglanz)" />
    <circle r="34" fill="#2A2118" /><circle r="28" fill="#E9B23C" /><circle r="10" fill="#2A2118" />
  </svg>
  <!-- Zunge als biegsames Blatt: Fuß (Drehpunkt oben am Halter) und Spitze (Gelenk in der Mitte) als verschachtelte Ebenen -->
  <div class="zeiger" bind:this={zeiger}>
    <svg viewBox="-205 -218 410 428" aria-hidden="true">
      <path d="M-7 -213 L7 -213 L8.2 -194 L-8.2 -194 Z" fill="#F4F2EE" />
      <path d="M-7 -213 L-8.2 -194 M7 -213 L8.2 -194" stroke="#2A2118" stroke-width="3" fill="none" stroke-linecap="round" />
    </svg>
    <div class="spitze" bind:this={spitze}>
      <svg viewBox="-205 -218 410 428" aria-hidden="true">
        <path d="M-8.2 -198 L8.2 -198 L8.2 -186 Q8.2 -172 0 -168 Q-8.2 -172 -8.2 -186 Z" fill="#F4F2EE" />
        <path d="M-8.2 -198 L-8.2 -186 Q-8.2 -172 0 -168 Q8.2 -172 8.2 -186 L8.2 -198" stroke="#2A2118" stroke-width="3" fill="none" stroke-linejoin="round" stroke-linecap="round" />
      </svg>
    </div>
    <svg viewBox="-205 -218 410 428" aria-hidden="true" class="halter"><circle cx="0" cy="-213" r="8" fill="#2A2118" /><circle cx="0" cy="-213" r="3" fill="#C9C2B4" /></svg>
  </div>
</div>

<style>
  .rad { position: relative; width: min(86vw, 58dvh, 440px); aspect-ratio: 410 / 428; touch-action: none; }
  .rad.wartet { cursor: grab; }
  .rad svg { width: 100%; height: 100%; display: block; }
  .lage, .scheibe, .zeiger { position: absolute; inset: 0; }
  /* fester Schatten unter dem Rad (wird nie neu gezeichnet): Kreis an der Lage des Rahmens */
  .rad::before { content: ''; position: absolute; left: 1.5%; right: 1.5%; top: 2.3%; aspect-ratio: 1; border-radius: 50%;
    box-shadow: 0 16px 28px rgb(0 0 0 / .35); }
  /* Drehpunkt der Scheibe = Radmitte: im viewBox (-205 -218 410 428) liegt (0,0) bei 50 % / 50,9 % */
  .scheibe { transform-origin: 50% 50.93%; will-change: transform; }
  .zeiger { transform-origin: 50% 1.17%; pointer-events: none; }
  .zeiger svg { position: absolute; inset: 0; }
  .spitze { position: absolute; inset: 0; transform-origin: 50% 4.2%; }
</style>
