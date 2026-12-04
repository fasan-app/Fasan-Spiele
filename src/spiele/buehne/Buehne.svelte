<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Bühne, das Spiel selbst: Noten kommen auf einer Bahn mit Tiefe auf dich zu, am unteren Rand triffst du sie
     im Takt. Uhr ist die Audio-Uhr (AudioContext.currentTime), damit Bild und Ton nie auseinanderlaufen. Zeichnen auf Canvas. -->
<script lang="ts">
  import { t, t as tx } from '../../texte';
  import { onMount } from 'svelte';
  import { spur, urteil, naechste, multiplikator, PUNKTE, FENSTER, BAHNEN, type Lied, type Instrument, type Stufe, type Urteil, type Note, type Ergebnis } from './noten';
  import { Klang, vorbereiten } from './klang';
  import { audioKontext } from '../../ui/rueckmeldung';

  let { lied, instrument, stufe, faktor = 1, latenz = 0, ende }: {
    lied: Lied; instrument: Instrument; stufe: Stufe; faktor?: number; latenz?: number; ende: (e: Ergebnis) => void;
  } = $props();

  const FARBEN5 = ['#2BB673', '#E5484D', '#E9B23C', '#3B82F6', '#F28C28', '#A855F7'];
  const TASTEN = ['asdfgh', 'jklöä#', '123456'];
  const SAITEN = ['G', 'D', 'A', 'E'];
  const TROMMELNAME = (['buehne.t.bass', 'buehne.t.snare', 'buehne.t.hihat', 'buehne.t.tom', 'buehne.t.becken'] as const).map((k) => tx(k));
  const URTEIL: Record<string, string> = { perfekt: tx('buehne.perfekt'), gut: tx('buehne.gut'), knapp: tx('fluten.knapp'), daneben: '' };

  // svelte-ignore state_referenced_locally
  const noten: Note[] = spur(lied, instrument, stufe, faktor);
  // svelte-ignore state_referenced_locally
  const bahnen = BAHNEN[instrument][stufe]!;
  const farben = bahnen === 3 ? [FARBEN5[0]!, FARBEN5[1]!, FARBEN5[2]!] : FARBEN5.slice(0, bahnen);
  const offen = noten.map(() => true);
  // svelte-ignore state_referenced_locally
  const sek = 60 / (lied.bpm * faktor);
  const liedEnde = Math.max(...noten.map((n) => n.zeit + n.halten)) + 1.6;
  // svelte-ignore state_referenced_locally
  const SICHT = [2.0, 1.7, 1.45, 1.2][stufe]!; // Sekunden, die man vorausschaut

  let punkte = $state(0), serie = $state(0), besteSerie = 0, pausiert = $state(false);
  const zaehler: Record<Urteil, number> = { perfekt: 0, gut: 0, knapp: 0, daneben: 0 };
  let leinwand: HTMLCanvasElement;
  let ctx: AudioContext | null = null, klang: Klang | null = null;
  let start = 0, uhrOhneTon = 0, pauseAb = 0;
  const gedrueckt: boolean[] = Array(bahnen).fill(false);
  const halten: ({ i: number; los: () => void } | null)[] = Array(bahnen).fill(null);
  const zeiger = new Map<number, number>();
  type Funke = { x: number; y: number; vx: number; vy: number; t: number; f: string };
  let funken: Funke[] = [];
  let blitze: { bahn: number; t: number; u: Urteil }[] = [];
  let urteilText = { u: '' as Urteil | '', t: -9 };

  const jetzt = () => ctx ? ctx.currentTime : (performance.now() - uhrOhneTon) / 1000;
  const liedZeit = () => jetzt() - start - latenz / 1000;

  // Begleitung: bei Melodie-Instrumenten ein leiser Takt, beim Schlagzeug spielt das Klavier die Melodie.
  let geplantBis = 0;
  function begleiten(t: number) {
    if (!ctx || !klang) return;
    const bis = t + 0.6;
    if (instrument === 'schlagzeug') {
      for (const ton of lied.melodie) {
        const z = ton.beginn * sek;
        if (ton.midi !== null && z >= geplantBis && z < bis) klang.spiele(ton.midi, start + z, 0.55, 'klavier');
      }
    } else {
      for (let s = Math.ceil(geplantBis / sek); s * sek < bis; s++) {
        if (s * sek > liedEnde - 1.6) break;
        klang.spiele(s % lied.takt === 0 ? 35 : 42, start + s * sek, s % lied.takt === 0 ? 0.35 : 0.18, 'schlagzeug');
      }
    }
    geplantBis = bis;
  }

  function treffen(bahn: number) {
    if (pausiert) return;
    gedrueckt[bahn] = true;
    const t = liedZeit();
    const i = naechste(noten, offen, bahn, t);
    if (i < 0) { klang?.daneben(); return; } // Tippen ins Leere kostet nichts außer einem Klacken
    const n = noten[i]!, u = urteil(t - n.zeit);
    offen[i] = false; zaehler[u]++;
    serie++; besteSerie = Math.max(besteSerie, serie);
    punkte += PUNKTE[u] * multiplikator(serie);
    urteilText = { u, t };
    blitze.push({ bahn, t, u });
    const los = klang?.spiele(n.klang) ?? (() => {});
    if (n.halten > 0) halten[bahn] = { i, los }; else if (instrument === 'geige') setTimeout(los, 260);
    funkenAus(bahn, u);
  }
  function loslassen(bahn: number) {
    gedrueckt[bahn] = false;
    const h = halten[bahn];
    if (!h) return;
    halten[bahn] = null; h.los();
    const n = noten[h.i]!, t = liedZeit(), gehalten = Math.min(n.halten, Math.max(0, t - n.zeit));
    punkte += Math.round(gehalten / n.halten * 50) * multiplikator(serie);
  }

  // Maße der Bahn mit Tiefe: z = 0 an der Trefferlinie, z = 1 ganz hinten.
  let B = 0, H = 0, dpr = 1;
  const tiefe = (z: number) => 1 / (1 + z * 2.2);
  const f1 = tiefe(1);
  const geo = () => {
    const unten = Math.min(B * 0.96, 620), oben = unten * 0.36, trefferY = H - Math.max(84, H * 0.13), obenY = H * 0.06;
    return { unten, oben, trefferY, obenY };
  };
  function punkt(bahn: number, z: number, g: ReturnType<typeof geo>) {
    const k = z >= 0 ? (tiefe(z) - f1) / (1 - f1) : 1 - z * 2.2 / (1 - f1);
    const breite = g.oben + (g.unten - g.oben) * k;
    const y = g.obenY + (g.trefferY - g.obenY) * k;
    return { x: B / 2 + (bahn + 0.5 - bahnen / 2) * breite / bahnen, y, s: breite / bahnen };
  }

  function linie(bahn: number, g: ReturnType<typeof geo>) {
    const a = punkt(bahn, 1, g), b = punkt(bahn, 0, g), u = (H - a.y) / (b.y - a.y);
    return { a, b: { x: a.x + (b.x - a.x) * u, y: H } };
  }

  function funkenAus(bahn: number, u: Urteil) {
    const p = punkt(bahn, 0, geo()), anz = u === 'perfekt' ? 18 : u === 'gut' ? 10 : 5;
    for (let k = 0; k < anz; k++) {
      const w = Math.random() * Math.PI, v = 120 + Math.random() * 260;
      funken.push({ x: p.x, y: p.y, vx: Math.cos(w) * v * (Math.random() < 0.5 ? -1 : 1), vy: -Math.sin(w) * v, t: 0, f: farben[bahn]! });
    }
  }

  function zeichnen(t: number, dt: number) {
    const c = leinwand.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = geo();
    // Hintergrund je Instrument
    const hg = c.createLinearGradient(0, 0, 0, H);
    const [h1, h2] = instrument === 'gitarre' ? ['#1A0F0A', '#2B1A10'] : instrument === 'geige' ? ['#1C120B', '#3A2414'] : instrument === 'klavier' ? ['#0B0D14', '#161A26'] : ['#0D0B12', '#1D1626'];
    hg.addColorStop(0, h1); hg.addColorStop(1, h2); c.fillStyle = hg; c.fillRect(0, 0, B, H);
    // Bahnfläche
    const L = linie(-0.5, g), R = linie(bahnen - 0.5, g);
    c.beginPath(); c.moveTo(L.a.x, L.a.y); c.lineTo(R.a.x, R.a.y); c.lineTo(R.b.x, R.b.y); c.lineTo(L.b.x, L.b.y); c.closePath();
    const bg = c.createLinearGradient(0, g.obenY, 0, g.trefferY);
    const holz = instrument === 'gitarre' || instrument === 'geige';
    bg.addColorStop(0, holz ? 'rgba(120,70,35,0.12)' : 'rgba(80,90,140,0.10)'); bg.addColorStop(1, holz ? 'rgba(150,90,45,0.6)' : 'rgba(90,100,160,0.4)');
    c.fillStyle = bg; c.fill();
    // Ränder, Bahngrenzen (nicht bei Saiteninstrumenten) und Saiten
    for (let k = 0; k <= bahnen; k++) {
      if (holz && k > 0 && k < bahnen) continue;
      const { a, b: b2 } = linie(k - 0.5, g);
      c.strokeStyle = k === 0 || k === bahnen ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.1)';
      c.lineWidth = k === 0 || k === bahnen ? 2 : 1; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.stroke();
    }
    if (holz) for (let k = 0; k < bahnen; k++) {
      const { a, b: b2 } = linie(k, g);
      c.strokeStyle = gedrueckt[k] ? farben[k]! : 'rgba(230,220,200,0.4)'; c.lineWidth = instrument === 'gitarre' ? 1 + (bahnen - k) * 0.4 : 1.4;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.stroke();
    }
    // Tasten-Glanz beim Drücken: die Bahn leuchtet
    for (let k = 0; k < bahnen; k++) if (gedrueckt[k]) {
      const a1 = punkt(k - 0.5, 0.5, g), a2 = punkt(k + 0.5, 0.5, g), b1 = punkt(k - 0.5, 0, g), b3 = punkt(k + 0.5, 0, g);
      const lg = c.createLinearGradient(0, a1.y, 0, b1.y); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, farben[k]! + '55');
      c.beginPath(); c.moveTo(a1.x, a1.y); c.lineTo(a2.x, a2.y); c.lineTo(b3.x, b3.y); c.lineTo(b1.x, b1.y); c.closePath(); c.fillStyle = lg; c.fill();
    }
    // Taktlinien (Bundstäbchen bei der Gitarre)
    for (let s = Math.floor(t / sek); s * sek < t + SICHT; s++) {
      const z = (s * sek - t) / SICHT;
      if (z < 0) continue;
      const a = punkt(-0.5, z, g), b2 = punkt(bahnen - 0.5, z, g);
      c.strokeStyle = s % lied.takt === 0 ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.1)';
      c.lineWidth = s % lied.takt === 0 ? 2 : 1; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.stroke();
    }
    // Trefferlinie und Ziele
    for (let k = 0; k < bahnen; k++) {
      const p = punkt(k, 0, g), r = p.s * 0.36;
      c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2);
      c.fillStyle = gedrueckt[k] ? farben[k]! + 'CC' : 'rgba(0,0,0,0.35)'; c.fill();
      c.lineWidth = 4; c.strokeStyle = farben[k]!; c.stroke();
      const name = instrument === 'geige' && bahnen === 4 ? SAITEN[k] : instrument === 'schlagzeug' ? TROMMELNAME[k] : '';
      c.fillStyle = 'rgba(255,255,255,0.75)'; c.font = `600 ${Math.max(10, r * 0.42)}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (name) c.fillText(name, p.x, Math.min(H - 10, p.y + r + 16));
      if (!('ontouchstart' in window)) { c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillText(TASTEN[0]![k]!.toUpperCase(), p.x, p.y); }
    }
    // Noten: hinten zuerst zeichnen
    for (let i = noten.length - 1; i >= 0; i--) {
      const n = noten[i]!, z = (n.zeit - t) / SICHT;
      const gehalten = halten[n.bahn]?.i === i;
      if (z > 1.02 || (!offen[i] && !gehalten) || (n.zeit + n.halten - t) / SICHT < -0.2) continue;
      if (n.halten > 0) {
        const z2 = Math.min(1, (n.zeit + n.halten - t) / SICHT), za = gehalten ? 0 : Math.max(-0.2, z);
        const a = punkt(n.bahn, za, g), b2 = punkt(n.bahn, z2, g);
        c.beginPath(); c.moveTo(a.x - a.s * 0.12, a.y); c.lineTo(b2.x - b2.s * 0.12, b2.y); c.lineTo(b2.x + b2.s * 0.12, b2.y); c.lineTo(a.x + a.s * 0.12, a.y); c.closePath();
        c.fillStyle = farben[n.bahn]! + (gehalten ? 'EE' : '99'); c.fill();
        if (gehalten) continue;
      }
      if (z < -0.08) continue;
      const p = punkt(n.bahn, z, g), r = p.s * 0.32, f = farben[n.bahn]!;
      c.save(); if (z < 0) c.globalAlpha = 1 + z / 0.08; c.translate(p.x, p.y); c.scale(1, 0.62 + 0.38 * (1 - Math.max(0, z)) * 0.5 + 0.19);
      if (instrument === 'klavier') {
        c.beginPath(); c.roundRect(-r * 1.25, -r * 0.7, r * 2.5, r * 1.4, r * 0.3); c.fillStyle = f; c.fill();
        c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(-r * 1.1, -r * 0.6, r * 2.2, r * 0.35);
      } else if (instrument === 'schlagzeug') {
        c.beginPath(); c.ellipse(0, 0, r * 1.3, r * 0.75, 0, 0, Math.PI * 2); c.fillStyle = f; c.fill();
        c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.stroke();
      } else {
        c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fillStyle = '#111'; c.fill();
        c.beginPath(); c.arc(0, 0, r * 0.86, 0, Math.PI * 2); c.fillStyle = f; c.fill();
        c.beginPath(); c.arc(0, 0, r * 0.42, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.92)'; c.fill();
      }
      c.restore(); c.globalAlpha = 1;
    }
    // Blitze an der Trefferlinie
    blitze = blitze.filter((b2) => t - b2.t < 0.25);
    for (const b2 of blitze) {
      const p = punkt(b2.bahn, 0, g), a = 1 - (t - b2.t) / 0.25;
      c.beginPath(); c.arc(p.x, p.y, p.s * (0.4 + (1 - a) * 0.5), 0, Math.PI * 2);
      c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 4 * a + 1; c.stroke();
    }
    // Funken
    funken = funken.filter((f) => (f.t += dt) < 0.6);
    for (const f of funken) {
      f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 600 * dt;
      c.globalAlpha = 1 - f.t / 0.6; c.fillStyle = f.f; c.fillRect(f.x - 2, f.y - 2, 4, 4);
    }
    c.globalAlpha = 1;
    // Urteil und Serie
    if (t - urteilText.t < 0.5 && urteilText.u) {
      const a = 1 - (t - urteilText.t) / 0.5;
      c.globalAlpha = a; c.fillStyle = urteilText.u === 'perfekt' ? '#FFD166' : urteilText.u === 'gut' ? '#7BE0A6' : '#BBB';
      c.font = `800 ${26 + (1 - a) * 8}px system-ui,sans-serif`; c.textAlign = 'center';
      c.fillText(URTEIL[urteilText.u] ?? '', B / 2, g.trefferY - g.unten * 0.42);
      c.globalAlpha = 1;
    }
    // Fortschritt
    c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(0, 0, B, 4);
    c.fillStyle = farben[0]!; c.fillRect(0, 0, B * Math.min(1, Math.max(0, t / (liedEnde - 1.6))), 4);
    // Einzähler
    if (t < 0) {
      const rest = Math.ceil(-t / sek);
      if (rest <= lied.takt) { c.fillStyle = '#fff'; c.font = '800 64px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(String(rest), B / 2, H * 0.4); }
    }
  }

  function verpassen(t: number) {
    for (let i = 0; i < noten.length; i++) {
      const n = noten[i]!;
      if (n.zeit > t - FENSTER.knapp) break;
      if (offen[i]) { offen[i] = false; zaehler.daneben++; serie = 0; urteilText = { u: 'daneben', t }; }
    }
    for (let k = 0; k < bahnen; k++) {
      const h = halten[k];
      if (h && t >= noten[h.i]!.zeit + noten[h.i]!.halten) loslassen(k), (gedrueckt[k] = true);
    }
  }

  onMount(() => {
    ctx = audioKontext();
    if (ctx) {
      klang = new Klang(ctx, instrument);
      vorbereiten(ctx, instrument === 'schlagzeug' ? 'klavier' : instrument, lied.melodie.flatMap((t) => (t.midi === null ? [] : [t.midi])));
    }
    uhrOhneTon = performance.now();
    start = jetzt() + 0.4 + lied.takt * sek; // ein Takt Einzählen
    const groesse = () => { dpr = Math.min(2, devicePixelRatio || 1); const r = leinwand.getBoundingClientRect(); B = r.width; H = r.height; leinwand.width = B * dpr; leinwand.height = H * dpr; };
    groesse();
    const ro = new ResizeObserver(groesse); ro.observe(leinwand);
    let letzt = performance.now(), rahmen = 0, vorbei = false;
    const schleife = (jetztMs: number) => {
      const dt = Math.min(0.05, (jetztMs - letzt) / 1000); letzt = jetztMs;
      if (!pausiert) {
        const t = liedZeit();
        begleiten(t + latenz / 1000);
        verpassen(t);
        zeichnen(t, dt);
        if (t > liedEnde && !vorbei) { vorbei = true; ende({ punkte, zaehler: { ...zaehler }, besteSerie, gesamt: noten.length }); return; }
      }
      rahmen = requestAnimationFrame(schleife);
    };
    rahmen = requestAnimationFrame(schleife);
    const taste = (e: KeyboardEvent, an: boolean) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      const bahn = TASTEN.map((r) => r.indexOf(k)).find((x) => x >= 0 && x < bahnen);
      if (bahn === undefined) { if (an && (e.key === 'Escape' || e.key === 'p')) pause(); return; }
      e.preventDefault();
      if (an) treffen(bahn); else loslassen(bahn);
    };
    const runter = (e: KeyboardEvent) => taste(e, true), hoch = (e: KeyboardEvent) => taste(e, false);
    addEventListener('keydown', runter); addEventListener('keyup', hoch);
    return () => {
      cancelAnimationFrame(rahmen); ro.disconnect(); removeEventListener('keydown', runter); removeEventListener('keyup', hoch);
      for (const h of halten) h?.los();
      klang?.ausgang.disconnect();
      if (ctx?.state === 'suspended') void ctx.resume();
    };
  });

  function bahnVon(x: number) {
    const g = geo(), p0 = punkt(0, 0, g);
    return Math.max(0, Math.min(bahnen - 1, Math.floor((x - (p0.x - p0.s / 2)) / p0.s)));
  }
  function zeigerRunter(e: PointerEvent) {
    e.preventDefault();
    const r = leinwand.getBoundingClientRect(), bahn = bahnVon(e.clientX - r.left);
    zeiger.set(e.pointerId, bahn); leinwand.setPointerCapture(e.pointerId); treffen(bahn);
  }
  function zeigerHoch(e: PointerEvent) { const b = zeiger.get(e.pointerId); zeiger.delete(e.pointerId); if (b !== undefined) loslassen(b); }

  async function pause() {
    pausiert = !pausiert;
    if (pausiert) { pauseAb = jetzt(); for (let k = 0; k < bahnen; k++) loslassen(k); if (ctx) await ctx.suspend(); }
    else if (ctx) await ctx.resume(); else uhrOhneTon += (jetzt() - pauseAb) * 1000;
  }
</script>

<div class="buehne spielflaeche">
  <canvas bind:this={leinwand} onpointerdown={zeigerRunter} onpointerup={zeigerHoch} onpointercancel={zeigerHoch}
    aria-label={t('buehne.spielflaecheTippeDieBahnen')}></canvas>
  <div class="oben" aria-live="off">
    <span class="punkte">{punkte.toLocaleString('de-DE')}</span>
    <span class="serie" class:hoch={serie >= 10}>{serie > 1 ? `${serie}er Serie · ${multiplikator(serie)}×` : ''}</span>
    <button class="pause" onclick={pause} aria-label={t(pausiert ? 'allg.weiter' : 'allg.pause')}>{pausiert ? '▶' : 'Ⅱ'}</button>
  </div>
  {#if pausiert}<div class="pausiert"><p>{t('arcade.pause')}</p><button class="knopf" onclick={pause}>{t('allg.weiter')}</button></div>{/if}
</div>

<style>
  .buehne { position: relative; flex: 1; min-height: 420px; border-radius: var(--r3); overflow: hidden; background: #0B0D14; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  .oben { position: absolute; top: 10px; left: 12px; right: 8px; display: flex; align-items: center; gap: 12px; color: #fff; pointer-events: none; }
  .punkte { font-size: 24px; font-weight: 800; font-variant-numeric: tabular-nums; text-shadow: 0 2px 8px rgb(0 0 0 / .5); }
  .serie { flex: 1; font-weight: 700; opacity: .8; }
  .serie.hoch { color: #FFD166; opacity: 1; }
  .pause { pointer-events: auto; width: 48px; height: 48px; border-radius: 50%; border: 0; background: rgb(255 255 255 / .14); color: #fff; font-size: 18px; cursor: pointer; }
  .pausiert { position: absolute; inset: 0; display: grid; place-content: center; gap: 12px; background: rgb(0 0 0 / .6); color: #fff; text-align: center; font-size: 28px; font-weight: 800; }
  .pausiert p { margin: 0; }
</style>
