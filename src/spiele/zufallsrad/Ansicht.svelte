<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Zufallsrad: eigene Felder (2–12). Dasselbe Rad wie beim Glücksrad (ui/rad: greifen und drehen, echte Physik mit
     Zapfen und biegsamer Zunge, Nahsicht, Wiederholung; Entwurf A, Nutzer 20.12.). Das Ergebnisfeld kommt gleichverteilt aus dem
     Krypto-Zufall des Geräts und steht beim Loslassen fest; die Physik sucht dazu einen Schwung nahe am Wisch, der genau dort endet
     (physik.ts zielBahn). Sensoren und Gesten sind nur Geste, nie Zufallsquelle (Beschluss 03.12.). -->
<script lang="ts">
  import { t } from '../../texte';
  import { melde } from '../../ui/rueckmeldung';
  import Rad, { type RadFeld } from '../../ui/rad/Rad.svelte';
  import { klemme, GESTE_MIN } from '../../ui/rad/physik';
  import { konfetti } from '../../ui/effekte';
  import { lesen, schreiben } from '../../kern/speicher';
  import { zufallsBytes } from '../../kern/zufall';

  /** Vorlagen aus den Sprachdateien: Name und Felder (durch „, “ getrennt) */
  const VORLAGEN = $derived(Object.fromEntries((['wer', 'janein', 'was', 'aufgabe'] as const).map((v) => [t(`zufallsrad.v.${v}`), t(`zufallsrad.v.${v}.felder`).split(', ')])) as Record<string, string[]>);
  const FARBEN = ['#E5484D', '#F28C28', '#E9B23C', '#2BB673', '#14B8A6', '#3B82F6', '#6366F1', '#A855F7', '#EC4899', '#84CC16', '#0EA5E9', '#F43F5E'];
  let felder: string[] = $state(t('zufallsrad.v.wer.felder').split(', '));
  let dreht = $state(false), ergebnis: string | null = $state(null), bearbeiten = $state(false), hinweis: string | null = $state(null);
  let rad: Rad | undefined = $state(), hatWiederholung = $state(false), wieder = $state(false);
  let verlauf: string[] = $state([]);
  void lesen<string[]>('zufallsrad/felder').then((f) => { if (f?.length) felder = f; });

  /** gleichverteilte Zahl 0..n-1 aus Krypto-Zufall, ohne Schieflage (Verwerfen oberhalb des größten Vielfachen) */
  function zahl(n: number): number {
    const grenze = Math.floor(2 ** 32 / n) * n;
    for (;;) { const b = zufallsBytes(4), v = ((b[0]! << 24) | (b[1]! << 16) | (b[2]! << 8) | b[3]!) >>> 0; if (v < grenze) return v % n; }
  }
  const radFelder = $derived(felder.map((f, i): RadFeld => ({
    text: f.length > 14 ? f.slice(0, 13) + '…' : f, farbe: FARBEN[i % FARBEN.length]!, schrift: '#FFFFFF', groesse: felder.length <= 4 ? 21 : felder.length <= 8 ? 17 : 13,
  })));

  /** Drehen mit Schwung `omega` (Grad/s, im Uhrzeigersinn): Zielfeld und Stelle im Feld aus dem Krypto-Zufall, dann echte Physik */
  async function drehen(omega: number) {
    if (dreht || wieder || felder.length < 2 || !rad) return;
    if (!(omega >= GESTE_MIN)) { hinweis = t('gr.radZuSchwach'); return; }
    hinweis = null; ergebnis = null; dreht = true;
    const ziel = zahl(felder.length), innen = zahl(1000) / 1000;
    const feld = await rad.drehen(klemme(omega), { feld: ziel, innen });
    dreht = false; ergebnis = felder[feld] ?? null;
    if (ergebnis) { verlauf = [ergebnis, ...verlauf].slice(0, 8); melde('ende'); konfetti(90, { x: innerWidth / 2, y: innerHeight * 0.4 }); }
  }
  /** Knopf: Schwung wie ein kräftiger Wisch, leicht verschieden (rein optisch) */
  const knopfDrehen = () => void drehen(1100 + zahl(900));
  function wiederholung() { if (!dreht && rad?.wiederholung()) wieder = true; }
  async function speichern() { felder = felder.map((f) => f.trim()).filter(Boolean).slice(0, 12); if (felder.length < 2) felder = t('zufallsrad.v.janein.felder').split(', '); await schreiben('zufallsrad/felder', $state.snapshot(felder)); bearbeiten = false; }
</script>

<div class="rad-seite">
  <Rad bind:this={rad} felder={radFelder} name="zufallsrad" wartet={!dreht && !wieder && !bearbeiten} onschwung={(v) => void drehen(v)}
    onaufnahme={() => (hatWiederholung = true)} onwiederende={() => (wieder = false)} />
  <p class="ergebnis" aria-live="polite">{dreht ? t('zufallsrad.dreht') : hinweis ?? ergebnis ?? t('zufallsrad.hinweis')}</p>
  <p class="leise fair">{t('zufallsrad.jedesFeldHatDie')}</p>
  <div class="reihe">
    <button class="knopf" onclick={knopfDrehen} disabled={dreht || wieder}>{t('gr.drehen')}</button>
    {#if hatWiederholung}<button class="knopf leise" onclick={wiederholung} disabled={dreht || wieder}>{t('gr.wiederholung')}</button>{/if}
    <button class="knopf leise" onclick={() => (bearbeiten = !bearbeiten)} disabled={dreht || wieder}>{t(bearbeiten ? 'allg.fertig' : 'zufallsrad.aendern')}</button>
  </div>
  <p class="leise verlauf" aria-hidden={!verlauf.length}>{verlauf.length ? t('zufallsrad.zuletzt', verlauf.join(' · ')) : '\u00a0'}</p>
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
  /* Rad mit Nahsicht so groß, dass Ergebnis und Knöpfe darunter ohne Scrollen sichtbar bleiben */
  .rad-seite { display: grid; justify-items: center; gap: var(--a3); --rw: min(92vw, 460px, calc((100dvh - 330px) / 1.544)); }
  .ergebnis { font-size: 22px; font-weight: 800; margin: 0; text-align: center; line-height: 1.2; height: 2.4em; display: grid; place-items: center; overflow: hidden; }
  /* Fairness-Hinweis klein unter dem Ergebnis, zwei Zeilen fest (kein eigener Block mehr, der das Rad aus dem Bild schiebt) */
  .fair { margin: -8px 0 0; font-size: 12px; line-height: 15px; height: 30px; overflow: hidden; text-align: center; max-width: 46ch; }
  .reihe { display: flex; gap: var(--a2); flex-wrap: wrap; justify-content: center; }
  .bearbeiten { display: grid; gap: var(--a2); width: min(100%, 520px); }
  .feld { display: flex; gap: var(--a2); align-items: center; }
  .farbe { width: 18px; height: 18px; border-radius: 50%; flex: none; }
  .feld input { flex: 1; min-height: 44px; border-radius: var(--r1); border: 1px solid var(--linie); background: var(--flaeche); color: var(--text); padding: 0 var(--a3); font: inherit; }
  .weg { width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--linie); background: var(--flaeche2); color: var(--text); font-size: 20px; cursor: pointer; }
  .chip { min-height: 40px; padding: 0 var(--a3); border-radius: 999px; border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); cursor: pointer; }
  .verlauf { margin: 0; text-align: center; line-height: 20px; height: 20px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; max-width: 100%; font-size: 14px; }
</style>
