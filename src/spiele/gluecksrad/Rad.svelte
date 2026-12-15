<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Glücksrad: das Rad selbst. Das Rad folgt dem Finger 1:1; beim Loslassen bestimmt die Wischgeschwindigkeit, wie
     weit und wie lange es dreht (das Feld ergibt sich aus der Physik, siehe physik.ts). Die Stifte drücken die dünne rote Zunge zur
     Seite, sie rutscht ab, schnalzt und schwingt nach: oben im Gesamtbild, darunter in einer Nahsicht (Zeichenfläche). -->
<script lang="ts">
  import type { Feld } from './regeln';
  import { spieleKlang, tonBereit, tonZustand, vibriere } from '../../ui/rueckmeldung';
  import { zapfenStatistik } from '../../ui/klang';
  import { protokolliere } from '../../kern/protokoll';
  import { t, gross } from '../../texte';
  import { still } from '../../ui/effekte';
  import { bahnAsync, TAKT, ZAPFEN } from './physik';

  // Zunge als dünnes Blatt (Freiträger): Fuß (Halter bis Mitte) und Spitze als verschachtelte Ebenen, nur Transform, läuft im Compositor.
  // Auslenkung p (Grad Radweg) → Spitze in Einheiten δ = p·R·π/180; Sehnenwinkel eines Freiträgers mit Spitzenlast:
  // Fuß 0,625·δ/L, Spitze relativ dazu 0,75·δ/L (aus der Biegelinie (3s² − s³)/2).
  const R = 188, ZUNGE_L = 31, GRAD = Math.PI / 180;
  const K_FUSS = 0.625 * R / ZUNGE_L, K_SPITZE = 0.75 * R / ZUNGE_L;
  const TIPP_OMEGA = 1200; // Tippen oder Knopf: mittlerer Schwung
  let { felder, wartet = false, onschwung }: { felder: Feld[]; wartet?: boolean; onschwung?: (omega: number) => void } = $props();
  const FARBEN = ['#E5484D', '#F28C28', '#E9B23C', '#2BB673', '#14B8A6', '#3B82F6', '#6366F1', '#A855F7', '#EC4899'];
  // Leistung (Nutzer 05.12.: „hängt beim Drehen“): Die Scheibe dreht als eigene Ebene per Web Animations API im Compositor; Rahmen,
  // Glanz, Nabe und Zunge liegen still darüber, der Schatten ist ein fester box-shadow. Die Nahsicht ist eine kleine Zeichenfläche.
  let winkel = 0, zungeRest = 0, dreht = $state(false);
  let wurzel: HTMLDivElement | undefined = $state(), scheibe: HTMLDivElement | undefined = $state(), zeiger: HTMLDivElement | undefined = $state();
  let spitze: HTMLDivElement | undefined = $state(), nah: HTMLCanvasElement | undefined = $state();
  const seg = $derived(360 / felder.length);
  const abstand = $derived(seg / ZAPFEN);

  /** Zunge im Gesamtbild stellen (Auslenkung p in Grad Radweg), für den Finger-Dreh ohne Compositor-Bahn. */
  function zungeStellen(p: number) {
    if (zeiger) zeiger.style.transform = `rotate(${-p * K_FUSS}deg)`;
    if (spitze) spitze.style.transform = `rotate(${-p * K_SPITZE}deg)`;
  }

  // ---- Nahsicht: Ausschnitt um die Zungenspitze, 100 × 42 Einheiten des Rades, Radmitte bei (0, 0) ----
  const NAH_B = 100, NAH_H = 42, NAH_Y0 = -218, PEG_R = 3.4;
  function zeichneNah(a: number, p: number) {
    const c = nah?.getContext('2d');
    if (!c || !nah || nah.width < 8) return;
    const bw = nah.width, k = bw / NAH_B, rad = (g: number) => g * GRAD;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#2A2118'; c.fillRect(0, 0, bw, nah.height);
    c.setTransform(k, 0, 0, k, bw / 2, -NAH_Y0 * k);
    c.fillStyle = '#2A2118'; c.beginPath(); c.arc(0, 0, 202, 0, 7); c.fill();
    c.fillStyle = '#E9B23C'; c.beginPath(); c.arc(0, 0, 196, 0, 7); c.fill();
    // Felder und Stifte drehen mit dem Rad; nur der Teil nahe am Zeiger wird gezeichnet
    c.save(); c.rotate(rad(a));
    c.lineJoin = 'round'; c.textBaseline = 'middle'; c.textAlign = 'left';
    for (let i = 0; i < felder.length; i++) {
      const mitte = ((i * seg + seg / 2 + a + 180) % 360 + 360) % 360 - 180;
      if (Math.abs(mitte) > seg / 2 + 22) continue;
      const f = felder[i]!;
      c.fillStyle = farbe(f, i); c.strokeStyle = '#2A2118'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, rad(i * seg - 90), rad((i + 1) * seg - 90)); c.closePath(); c.fill(); c.stroke();
      c.save(); c.rotate(rad(i * seg + seg / 2)); c.translate(0, -(R - 10)); c.rotate(Math.PI / 2);
      c.fillStyle = schrift(f, i); c.font = `900 ${f.t === 'geld' ? 19 : 11.5}px system-ui, sans-serif`; c.fillText(text(f), 0, 0); c.restore();
    }
    for (let i = 0; i < felder.length * ZAPFEN; i++) {
      const g = i * abstand, d = ((g + a + 180) % 360 + 360) % 360 - 180;
      if (Math.abs(d) > 24) continue;
      const x = (R + 2) * Math.sin(rad(g)), y = -(R + 2) * Math.cos(rad(g));
      c.fillStyle = '#FFF6D8'; c.strokeStyle = '#2A2118'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, i % ZAPFEN === 0 ? PEG_R : 2.8, 0, 7); c.fill(); c.stroke();
    }
    c.restore();
    // Zunge: dünnes rotes Blatt, am Halter eingespannt, Spitze liegt links am Stift; Biegelinie (3s² − s³)/2
    const dx = p * GRAD * R - PEG_R, N = 12, links: number[] = [], rechts: number[] = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N, x = dx * (3 * s * s - s * s * s) / 2, y = -213 + s * ZUNGE_L, h = (2.3 - 0.9 * s) / 2;
      links.push(x - h, y); rechts.push(x + h, y);
    }
    const bahn = (v: number[], dx0: number, dy0: number) => { for (let i = 0; i < v.length; i += 2) c.lineTo(v[i]! + dx0, v[i + 1]! + dy0); };
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.moveTo(links[0]! + 0.9, -212.1); bahn(links, 0.9, 0.9);
    for (let i = rechts.length - 2; i >= 0; i -= 2) c.lineTo(rechts[i]! + 0.9, rechts[i + 1]! + 0.9);
    c.closePath(); c.fill();
    c.fillStyle = '#E0262A'; c.beginPath(); c.moveTo(links[0]!, links[1]!); bahn(links, 0, 0);
    for (let i = rechts.length - 2; i >= 0; i -= 2) c.lineTo(rechts[i]!, rechts[i + 1]!);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(links[0]! + 0.4, links[1]!); for (let i = 2; i < links.length; i += 2) c.lineTo(links[i]! + 0.4, links[i + 1]!); c.stroke();
    c.fillStyle = '#2A2118'; c.beginPath(); c.arc(0, -213, 5, 0, 7); c.fill(); c.fillStyle = '#C9C2B4'; c.beginPath(); c.arc(0, -213, 1.8, 0, 7); c.fill();
  }
  function nahGroesse() {
    if (!nah) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(nah.clientWidth * dpr);
    if (w < 8) return;
    nah.width = w; nah.height = Math.round(w * NAH_H / NAH_B);
    zeichneNah(winkel, zungeRest);
  }
  $effect(() => {
    if (!nah) return;
    felder; // Felder gewechselt (neues Rätsel): neu zeichnen
    nahGroesse();
    const o = new ResizeObserver(() => { if (!dreht) nahGroesse(); });
    o.observe(nah);
    return () => o.disconnect();
  });

  /**
   * Dreht mit Anfangsgeschwindigkeit `omega` (Grad/s, im Uhrzeigersinn) aus der aktuellen Lage. Die Bahn kommt aus der Physik
   * (physik.ts: Reibung, Stifte, Zunge an der Feder) und ist vorab gerechnet; hier wird sie nur abgespielt (Scheibe und Zunge als
   * Compositor-Animation), Klang und Haptik folgen der Radgeschwindigkeit je Zapfen. Gibt das Feld zurück, auf dem das Rad steht.
   */
  export async function drehen(omega: number): Promise<number> {
    if (!scheibe) return 0;
    dreht = true;
    tonBereit();
    const bahn = await bahnAsync(felder.length, winkel, omega, zungeRest);
    const n = bahn.winkel.length, dauerMs = (n - 1) / TAKT * 1000;
    const kw: Keyframe[] = [], kz: Keyframe[] = [], ks: Keyframe[] = [];
    for (let i = 0; i < n; i++) {
      const offset = i / (n - 1), p = bahn.zunge[i]!;
      kw.push({ offset, transform: `rotate(${bahn.winkel[i]}deg)` });
      kz.push({ offset, transform: `rotate(${-p * K_FUSS}deg)` });
      ks.push({ offset, transform: `rotate(${-p * K_SPITZE}deg)` });
    }
    const dauer = still() ? Math.min(dauerMs, 1200) : dauerMs;
    const opt = { duration: dauer, easing: 'linear', fill: 'forwards' as const };
    const aw = scheibe.animate(kw, opt), az = zeiger?.animate(kz, opt), as = spitze?.animate(ks, opt);
    let k = 0, aktiv = true, vorher = performance.now(), langsamster = 0, uebersprungen = 0, vibr = 0;
    const statistik0 = { ...zapfenStatistik };
    const horch = () => {
      if (!aktiv) return;
      const jetzt = performance.now();
      langsamster = Math.max(langsamster, jetzt - vorher); vorher = jetzt;
      const ms = Number(aw.currentTime ?? 0), t = ms / dauer * dauerMs / 1000;
      // Stockt ein Bild, sind auf einmal viele Anschläge fällig: nur die letzten drei werden gespielt, sonst entsteht ein Stoß aus Dutzenden Tönen
      let faellig = 0;
      while (k + faellig < bahn.anschlaege.length && bahn.anschlaege[k + faellig]!.t <= t) faellig++;
      if (faellig > 3) { uebersprungen += faellig - 3; k += faellig - 3; }
      while (k < bahn.anschlaege.length && bahn.anschlaege[k]!.t <= t) {
        const a = bahn.anschlaege[k]!, v = Math.abs(a.v);
        // Ein Geräusch je Zapfen: das Abrutschen der Zunge (Schnalzen). Das Aufsetzen ist unhörbar, die Töne ähneln sich also alle.
        if (a.art === 'schnapp') {
          spieleKlang('zapfen', Math.min(0.85, 0.4 + v / 1800), Math.max(0.95, Math.min(1.06, 1.06 - v / 12000)));
          if (v > 250 && jetzt - vibr > 45) { vibr = jetzt; vibriere(5); }
        }
        k++;
      }
      // Nahsicht: Radwinkel und Zungenausschlag zur aktuellen Zeit (Stützstellen linear verbunden)
      const x = Math.min(n - 1.001, Math.max(0, t * TAKT)), i0 = Math.floor(x), f = x - i0;
      zeichneNah(bahn.winkel[i0]! + (bahn.winkel[i0 + 1]! - bahn.winkel[i0]!) * f, bahn.zunge[i0]! + (bahn.zunge[i0 + 1]! - bahn.zunge[i0]!) * f);
      requestAnimationFrame(horch);
    };
    requestAnimationFrame(horch);
    const ende = () => {
      aktiv = false;
      const g = zapfenStatistik.gespielt - statistik0.gespielt, v = zapfenStatistik.verworfen - statistik0.verworfen;
      protokolliere('gluecksrad', 'ton', `spin field=${bahn.feld} omega=${Math.round(omega)} hits=${bahn.anschlaege.length} played=${g} dropped=${v} skipped=${uebersprungen} longestFrameMs=${Math.round(langsamster)} audio=${tonZustand()}`);
    };
    return aw.finished.then(() => {
      ende(); winkel = bahn.ende % 360;
      zungeRest = bahn.zungeEnde;
      // Steht das Rad mit gebogener Zunge an einem Zapfen, bleibt die Zunge gebogen (Pose festschreiben, nicht zurückspringen lassen)
      try { aw.commitStyles(); az?.commitStyles(); as?.commitStyles(); aw.cancel(); az?.cancel(); as?.cancel(); } catch { /* Element weg */ }
      scheibe!.style.transform = `rotate(${winkel}deg)`; dreht = false;
      zeichneNah(winkel, zungeRest);
      return bahn.feld;
    }, () => { ende(); dreht = false; return bahn.feld; });
  }

  // ---- Finger: Das Rad folgt 1:1, die Geschwindigkeit der letzten 100 ms beim Loslassen ist der Schwung ----
  type Zieh = { id: number; x: number; y: number; mx: number; my: number; t0: number; w: number; proben: { t: number; w: number }[]; bewegt: number; zapfen: number };
  let zieh: Zieh | null = null;
  const winkelVon = (z: Zieh, e: PointerEvent) => Math.atan2(e.clientX - z.mx, -(e.clientY - z.my)) / GRAD;
  const lage = () => { if (scheibe) scheibe.style.transform = `rotate(${winkel}deg)`; };
  const zapfenNr = (w: number) => Math.floor(w / abstand);
  function runter(e: PointerEvent) {
    if (!wartet || dreht || !wurzel) return;
    const r = wurzel.getBoundingClientRect();
    zieh = { id: e.pointerId, x: e.clientX, y: e.clientY, mx: r.left + r.width * 0.5, my: r.top + r.height * 0.5093, t0: e.timeStamp, w: 0, proben: [], bewegt: 0, zapfen: zapfenNr(winkel) };
    zieh.w = winkelVon(zieh, e); zieh.proben.push({ t: e.timeStamp, w: winkel });
    try { wurzel.setPointerCapture(e.pointerId); } catch { /* Zeiger weg */ }
  }
  function weiter(e: PointerEvent) {
    const z = zieh;
    if (!z || e.pointerId !== z.id || dreht) return;
    const w = winkelVon(z, e);
    let d = w - z.w; if (d > 180) d -= 360; if (d < -180) d += 360;
    z.w = w; winkel += d; z.bewegt = Math.max(z.bewegt, Math.hypot(e.clientX - z.x, e.clientY - z.y));
    z.proben.push({ t: e.timeStamp, w: winkel });
    while (z.proben.length > 2 && e.timeStamp - z.proben[0]!.t > 120) z.proben.shift();
    lage();
    // Stifte laufen an der Zunge vorbei: sie biegt sich, klackt beim Abrutschen (nur vorwärts, höchstens zwei je Bewegung)
    const nr = zapfenNr(winkel), r = ((winkel % abstand) + abstand) % abstand, max = Math.min(5.5, abstand * 0.42), p = r <= max ? r : 0;
    if (nr > z.zapfen) { for (let i = 0, m = Math.min(2, nr - z.zapfen); i < m; i++) spieleKlang('zapfen', 0.3, 1); vibriere(4); }
    z.zapfen = nr;
    zungeStellen(p); zeichneNah(winkel, p);
  }
  function hoch(e: PointerEvent) {
    const z = zieh;
    if (!z || e.pointerId !== z.id) return;
    zieh = null;
    try { wurzel?.releasePointerCapture(e.pointerId); } catch { /* Zeiger weg */ }
    if (dreht || !wartet) return;
    const a = z.proben[0]!, b = z.proben[z.proben.length - 1]!, dt = b.t - a.t;
    if (z.bewegt < 8 && e.timeStamp - z.t0 < 400) { onschwung?.(TIPP_OMEGA); return; } // Tippen = Knopf
    zungeStellen(0); zeichneNah(winkel, 0);
    onschwung?.(e.timeStamp - b.t > 80 || dt < 8 ? 0 : (b.w - a.w) / dt * 1000);
  }
  const pfad = (i: number) => {
    const a0 = (i * seg - 90) * Math.PI / 180, a1 = ((i + 1) * seg - 90) * Math.PI / 180;
    return `M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`;
  };
  const farbe = (f: Feld, i: number) => (f.t === 'bankrott' ? '#111111' : f.t === 'aussetzen' ? '#F4F2EE' : f.t === 'joker' ? '#E9B23C' : FARBEN[i % FARBEN.length]!);
  const schrift = (f: Feld, i: number) => (f.t === 'aussetzen' || f.t === 'joker' || (f.t === 'geld' && FARBEN[i % FARBEN.length] === '#E9B23C') ? '#1B1B1A' : '#FFFFFF');
  const text = (f: Feld) => (f.t === 'geld' ? String(f.betrag) : gross(t(`gr.feld.${f.t}`)));
</script>

<div class="radbuehne">
  <div class="rad spielflaeche" class:wartet bind:this={wurzel} role="button" tabindex={wartet ? 0 : -1} aria-label={t('gr.drehen')} aria-disabled={!wartet}
    onpointerdown={runter} onpointermove={weiter} onpointerup={hoch} onpointercancel={hoch}
    onkeydown={(e) => { if (wartet && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); onschwung?.(TIPP_OMEGA); } }}>
    <svg class="lage" viewBox="-205 -218 410 428" aria-hidden="true"><circle r="202" fill="#2A2118" /><circle r="196" fill="#E9B23C" /></svg>
    <div class="scheibe" bind:this={scheibe}>
      <svg viewBox="-205 -218 410 428" aria-hidden="true">
        {#each felder as f, i (i)}
          <path d={pfad(i)} fill={farbe(f, i)} stroke="#2A2118" stroke-width="1.5" />
          <text transform="rotate({i * seg + seg / 2}) translate(0 -{R - 10}) rotate(90)" text-anchor="start" dominant-baseline="central"
            font-size={f.t === 'geld' ? 19 : 11.5} font-weight="900" letter-spacing={f.t === 'geld' ? 0 : 0.5} fill={schrift(f, i)}>{text(f)}</text>
        {/each}
        <!-- Zapfen: an den Feldgrenzen und dazwischen (ZAPFEN je Feld), wie am echten Rad -->
        {#each { length: felder.length * ZAPFEN } as _, i (i)}<circle cx={(R + 2) * Math.cos((i * abstand - 90) * Math.PI / 180)} cy={(R + 2) * Math.sin((i * abstand - 90) * Math.PI / 180)} r={i % ZAPFEN === 0 ? 3.4 : 2.8} fill="#FFF6D8" stroke="#2A2118" stroke-width="1" />{/each}
      </svg>
    </div>
    <svg class="lage" viewBox="-205 -218 410 428" aria-hidden="true">
      <defs><radialGradient id="radglanz"><stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset=".55" stop-color="#fff" stop-opacity="0" /></radialGradient></defs>
      <circle class="radglanz" r={R} fill="url(#radglanz)" />
      <circle r="34" fill="#2A2118" /><circle r="28" fill="#E9B23C" /><circle r="10" fill="#2A2118" />
    </svg>
    <!-- Zunge: dünnes rotes Blatt, Fuß (am Halter eingespannt) und Spitze (Gelenk in der Mitte) als verschachtelte Ebenen -->
    <div class="zeiger" bind:this={zeiger}>
      <svg viewBox="-205 -218 410 428" aria-hidden="true"><path d="M-1.15 -213 L1.15 -213 L0.95 -197 L-0.95 -197 Z" fill="#E0262A" /></svg>
      <div class="spitze" bind:this={spitze}>
        <svg viewBox="-205 -218 410 428" aria-hidden="true"><path d="M-0.95 -197.6 L0.95 -197.6 L0.7 -183 Q0 -181.5 -0.7 -183 Z" fill="#E0262A" /></svg>
      </div>
      <svg viewBox="-205 -218 410 428" aria-hidden="true" class="halter"><circle cx="0" cy="-213" r="5" fill="#2A2118" /><circle cx="0" cy="-213" r="1.8" fill="#C9C2B4" /></svg>
    </div>
  </div>
  <canvas class="nahsicht" bind:this={nah} aria-hidden="true"></canvas>
</div>

<style>
  .radbuehne { width: var(--rw, min(86vw, 58dvh, 440px)); display: grid; gap: 6px; }
  .rad { position: relative; width: 100%; aspect-ratio: 410 / 428; touch-action: none; user-select: none; -webkit-user-select: none; }
  .rad.wartet { cursor: grab; }
  .rad.wartet:active { cursor: grabbing; }
  .rad svg { width: 100%; height: 100%; display: block; }
  .lage, .scheibe, .zeiger { position: absolute; inset: 0; }
  /* fester Schatten unter dem Rad (wird nie neu gezeichnet): Kreis an der Lage des Rahmens */
  .rad::before { content: ''; position: absolute; left: 1.5%; right: 1.5%; top: 2.3%; aspect-ratio: 1; border-radius: 50%;
    box-shadow: 0 16px 28px rgb(0 0 0 / .35); }
  /* Drehpunkt der Scheibe = Radmitte: im viewBox (-205 -218 410 428) liegt (0,0) bei 50 % / 50,9 % */
  .scheibe { transform-origin: 50% 50.93%; will-change: transform; }
  .zeiger { transform-origin: 50% 1.17%; pointer-events: none; will-change: transform; }
  .zeiger svg { position: absolute; inset: 0; }
  .spitze { position: absolute; inset: 0; transform-origin: 50% 4.77%; will-change: transform; }
  .nahsicht { display: block; width: 100%; aspect-ratio: 100 / 42; border-radius: 8px; background: #2A2118; }
</style>
