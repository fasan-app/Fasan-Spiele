<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Zufallsrad: eigene Felder (2–12), Anstoßen per Wisch oder Knopf. Das Ergebnis kommt aus dem Krypto-Zufall des
     Geräts und steht beim Anstoßen fest; der Schwung bestimmt nur, wie viele Runden das Rad dreht (Beschluss: Sensoren/Gesten nur
     als Geste, nie als Zufallsquelle). Jedes Feld ist gleich wahrscheinlich. Klicken der Stifte mit Ton und Vibration. -->
<script lang="ts">
  import { t } from '../../texte';
  import { melde, spieleTon, tonBereit } from '../../ui/rueckmeldung';
  import { konfetti } from '../../ui/effekte';
  import { lesen, schreiben } from '../../kern/speicher';
  import { zufallsBytes } from '../../kern/zufall';

  /** Vorlagen aus den Sprachdateien: Name und Felder (durch „, “ getrennt) */
  const VORLAGEN = $derived(Object.fromEntries((['wer', 'janein', 'was', 'aufgabe'] as const).map((v) => [t(`zufallsrad.v.${v}`), t(`zufallsrad.v.${v}.felder`).split(', ')])) as Record<string, string[]>);
  const FARBEN = ['#E5484D', '#F28C28', '#E9B23C', '#2BB673', '#14B8A6', '#3B82F6', '#6366F1', '#A855F7', '#EC4899', '#84CC16', '#0EA5E9', '#F43F5E'];
  let felder: string[] = $state(t('zufallsrad.v.wer.felder').split(', '));
  let winkel = $state(0), dreht = $state(false), ergebnis: string | null = $state(null), bearbeiten = $state(false);
  let verlauf: string[] = $state([]);
  void lesen<string[]>('zufallsrad/felder').then((f) => { if (f?.length) felder = f; });

  /** gleichverteilte Zahl 0..n-1 aus Krypto-Zufall, ohne Schieflage (Verwerfen oberhalb des größten Vielfachen) */
  function zahl(n: number): number {
    const grenze = Math.floor(2 ** 32 / n) * n;
    for (;;) { const b = zufallsBytes(4), v = ((b[0]! << 24) | (b[1]! << 16) | (b[2]! << 8) | b[3]!) >>> 0; if (v < grenze) return v % n; }
  }
  const segment = $derived(360 / felder.length);

  function drehen(schwung = 1) {
    if (dreht || felder.length < 2) return;
    tonBereit(); ergebnis = null; dreht = true;
    const ziel = zahl(felder.length), innen = (zahl(1000) / 1000 - 0.5) * segment * 0.8; // Stelle im Feld, nie auf der Kante
    const runden = 4 + Math.round(Math.min(4, schwung * 2));
    // Zeiger steht oben (0°). Feld i liegt bei i·seg … (i+1)·seg im Uhrzeigersinn; das Rad dreht sich, also Gegenrichtung.
    const zielWinkel = 360 - (ziel * segment + segment / 2 + innen);
    const start = winkel, ende = start + runden * 360 + (((zielWinkel - start) % 360) + 360) % 360;
    const dauer = 3800 + runden * 250, t0 = performance.now();
    let letzterStift = Math.floor(start / segment);
    const lauf = (t: number) => {
      const u = Math.min(1, (t - t0) / dauer), e = 1 - (1 - u) ** 4; // starkes Ausrollen wie echte Reibung
      winkel = start + (ende - start) * e;
      const stift = Math.floor(winkel / segment);
      if (stift !== letzterStift) { letzterStift = stift; spieleTon(1400, 0.02); if (u > 0.6) melde('tick'); }
      if (u < 1) requestAnimationFrame(lauf);
      else {
        winkel = ende % 360; dreht = false; ergebnis = felder[ziel]!;
        verlauf = [ergebnis, ...verlauf].slice(0, 8); melde('ende'); konfetti(90, { x: innerWidth / 2, y: innerHeight * 0.45 });
      }
    };
    requestAnimationFrame(lauf);
  }
  // Wischen: Geschwindigkeit des Fingers → nur die Zahl der Runden
  let wischStart: { x: number; y: number; t: number } | null = null;
  function runter(e: PointerEvent) { wischStart = { x: e.clientX, y: e.clientY, t: e.timeStamp }; }
  function hoch(e: PointerEvent) {
    if (!wischStart) return;
    const d = Math.hypot(e.clientX - wischStart.x, e.clientY - wischStart.y), v = d / Math.max(16, e.timeStamp - wischStart.t);
    wischStart = null;
    drehen(d < 10 ? 1 : v);
  }
  const pfad = (i: number) => {
    const a0 = (i * segment - 90) * Math.PI / 180, a1 = ((i + 1) * segment - 90) * Math.PI / 180, r = 160;
    return `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} A${r} ${r} 0 ${segment > 180 ? 1 : 0} 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`;
  };
  async function speichern() { felder = felder.map((f) => f.trim()).filter(Boolean).slice(0, 12); if (felder.length < 2) felder = t('zufallsrad.v.janein.felder').split(', '); await schreiben('zufallsrad/felder', $state.snapshot(felder)); bearbeiten = false; }
</script>

<div class="rad-seite">
  <div class="rad spielflaeche" role="button" tabindex="0" aria-label={t('zufallsrad.zufallsradDrehen')} onpointerdown={runter} onpointerup={hoch}
    onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); drehen(); } }}>
    <svg viewBox="-180 -190 360 380" aria-hidden="true">
      <defs><radialGradient id="glanz"><stop offset="0" stop-color="#fff" stop-opacity=".35" /><stop offset=".6" stop-color="#fff" stop-opacity="0" /></radialGradient></defs>
      <circle r="172" fill="#1B1B1A" />
      <g style:transform="rotate({winkel}deg)">
        {#each felder as f, i (i)}
          <path d={pfad(i)} fill={FARBEN[i % FARBEN.length]} stroke="#1B1B1A" stroke-width="2" />
          <text transform="rotate({i * segment + segment / 2}) translate(0 -100) rotate(90)" text-anchor="middle" dominant-baseline="middle"
            font-size={felder.length > 8 ? 13 : 16} font-weight="700" fill="#fff" style="paint-order: stroke" stroke="rgb(0 0 0 / .25)" stroke-width="3">{f.length > 14 ? f.slice(0, 13) + '…' : f}</text>
        {/each}
        {#each felder as _, i (i)}<circle cx={164 * Math.cos((i * segment - 90) * Math.PI / 180)} cy={164 * Math.sin((i * segment - 90) * Math.PI / 180)} r="4" fill="#F4F2EE" />{/each}
      </g>
      <circle class="radglanz" r="160" fill="url(#glanz)" />
      <circle r="26" fill="#F4F2EE" stroke="#1B1B1A" stroke-width="4" />
      <path d="M-16 -186 L16 -186 L0 -150 Z" fill="#F4F2EE" stroke="#1B1B1A" stroke-width="3" stroke-linejoin="round" />
    </svg>
  </div>
  <p class="ergebnis" aria-live="polite">{dreht ? t('zufallsrad.dreht') : ergebnis ?? t('zufallsrad.hinweis')}</p>
  <div class="reihe">
    <button class="knopf" onclick={() => drehen()} disabled={dreht}>{t('gr.drehen')}</button>
    <button class="knopf leise" onclick={() => (bearbeiten = !bearbeiten)}>{t(bearbeiten ? 'allg.fertig' : 'zufallsrad.aendern')}</button>
  </div>
  <p class="leise verlauf" aria-hidden={!verlauf.length}>{verlauf.length ? t('zufallsrad.zuletzt', verlauf.join(' · ')) : '\u00a0'}</p>
  <p class="leise klein">{t('zufallsrad.jedesFeldHatDie')}</p>
  {#if bearbeiten}
    <div class="karte bearbeiten">
      <div class="reihe">{#each Object.keys(VORLAGEN) as v (v)}<button class="chip" onclick={() => (felder = [...VORLAGEN[v]!])}>{v}</button>{/each}</div>
      <div class="reihe"><button class="knopf leise" onclick={() => (felder = [...felder, t('zufallsrad.feld', felder.length + 1)])} disabled={felder.length >= 12}>{t('zufallsrad.feldHinzufuegen')}</button>
        <button class="knopf" onclick={speichern}>{t('zufallsrad.speichern')}</button></div>
      {#each felder as _, i (i)}
        <div class="feld"><span class="farbe" style:background={FARBEN[i % FARBEN.length]}></span><input aria-label={t('zufallsrad.feld', i + 1)} bind:value={felder[i]} maxlength="24" />
          <button class="weg" onclick={() => (felder = felder.filter((_, k) => k !== i))} disabled={felder.length <= 2} aria-label={t('zufallsrad.entfernen', i + 1)}>−</button></div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .rad-seite { display: grid; justify-items: center; gap: var(--a3); }
  .rad { width: min(92vw, 460px); aspect-ratio: 360 / 380; cursor: grab; touch-action: none; filter: drop-shadow(0 14px 24px rgb(0 0 0 / .25)); }
  .rad svg { width: 100%; height: 100%; display: block; }
  .ergebnis { font-size: 26px; font-weight: 800; margin: 0; text-align: center; line-height: 1.2; height: 2.4em; display: grid; place-items: center; overflow: hidden; }
  .reihe { display: flex; gap: var(--a2); flex-wrap: wrap; justify-content: center; }
  .bearbeiten { display: grid; gap: var(--a2); width: min(100%, 520px); }
  .feld { display: flex; gap: var(--a2); align-items: center; }
  .farbe { width: 18px; height: 18px; border-radius: 50%; flex: none; }
  .feld input { flex: 1; min-height: 44px; border-radius: var(--r1); border: 1px solid var(--linie); background: var(--flaeche); color: var(--text); padding: 0 var(--a3); font: inherit; }
  .weg { width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--linie); background: var(--flaeche2); color: var(--text); font-size: 20px; cursor: pointer; }
  .chip { min-height: 40px; padding: 0 var(--a3); border-radius: 999px; border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); cursor: pointer; }
  .verlauf { margin: 0; text-align: center; line-height: 1.3; height: 2.6em; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .klein { font-size: 14px; }
  p.klein { max-width: 46ch; text-align: center; margin: 0; }
</style>
