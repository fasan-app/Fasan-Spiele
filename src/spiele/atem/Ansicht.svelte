<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Atem-Kreis: Ein Kreis gibt langsames Atmen vor (Standard 6 Atemzüge je Minute: 5 s ein, 5 s aus). Kein Wettbewerb,
     keine Wertung, nur gezählte Minuten. Ehrlich: Langsames Atmen senkt kurzfristig den Blutdruck; Wirkung auf Angst eher klein. -->
<script lang="ts">
  import { t } from '../../texte';
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import { onDestroy } from 'svelte';
  import { anhaengen, lesen } from '../../kern/speicher';
  import { melde } from '../../ui/rueckmeldung';
  import { einst } from '../../app/einstellungen.svelte';

  const TAKTE = [[4, 6], [5, 5], [4, 7]] as const; // [ein, aus] in s
  let takt = $state(1), minuten = $state(3), laeuft = $state(false), rest = $state(0), ein = $state(true);
  let gesamt = $state(0);
  let wecker: ReturnType<typeof setInterval> | undefined, phaseT: ReturnType<typeof setTimeout> | undefined;
  void lesen<{ min: number }[]>('atem/sitzungen').then((l) => (gesamt = (l ?? []).reduce((a, x) => a + x.min, 0)));

  function phase(einatmen: boolean) {
    ein = einatmen;
    melde(einatmen ? 'tick' : 'setzen');
    const [e, a] = TAKTE[takt]!;
    phaseT = setTimeout(() => laeuft && phase(!einatmen), (einatmen ? e : a) * 1000);
  }
  function start() {
    laeuft = true; rest = minuten * 60;
    wecker = setInterval(() => { rest--; if (rest <= 0) void stop(true); }, 1000);
    ein = false; // Kreis startet klein, damit das erste Einatmen sichtbar wächst
    phaseT = setTimeout(() => phase(true), 60);
  }
  async function stop(fertig = false) {
    laeuft = false; clearInterval(wecker); clearTimeout(phaseT);
    const min = Math.round((minuten * 60 - Math.max(rest, 0)) / 60);
    if (min > 0) { await anhaengen('atem/sitzungen', { zeit: Date.now(), min }); gesamt += min; }
    if (fertig) melde('schluss', 0.4);
  }
  onDestroy(() => { clearInterval(wecker); clearTimeout(phaseT); });
  const dauer = $derived((ein ? TAKTE[takt]![0] : TAKTE[takt]![1]) * 1000);
</script>

<div class="atem" class:vor={!laeuft}>
  {#if !laeuft}
    <Vorschalt spielen={start} spielenText={t('atem.beginnen')}>
      {#snippet optionen()}
        <Wahl titel={t('atem.takt')} werte={TAKTE.map(([e, a], i) => ({ wert: i, text: t('atem.taktWert', e, a) }))} bind:wert={takt} merke="wahl/atem-takt" />
        <Wahl titel={t('atem.dauer')} werte={[1, 3, 5, 10].map((m) => ({ wert: m, text: t('zeit.minuten', m) }))} bind:wert={minuten} merke="wahl/atem-minuten" />
      {/snippet}
      {#snippet stand()}
        <Werte werte={[{ wert: String(gesamt), text: t('vorschalt.minuten') }]} />
        <p class="leise klein">{t('atem.langsamesAtmenKannKurzfristig')}</p>
      {/snippet}
    </Vorschalt>
  {:else}
    <div class="buehne" aria-live="polite">
      <div class="kreis" class:gross={ein} style:transition-duration={einst.weniger ? '0ms' : `${dauer}ms`}></div>
      <p class="wort">{t(ein ? 'atem.ein' : 'atem.aus')}</p>
    </div>
    <p class="leise zahl">{Math.floor(rest / 60)}:{String(rest % 60).padStart(2, '0')}</p>
    <button class="knopf leise" onclick={() => stop()}>{t('atem.beenden')}</button>
  {/if}
</div>

<style>
  .atem { display: flex; flex-direction: column; align-items: center; gap: var(--a4); flex: 1; text-align: center; }
  .atem.vor { align-items: stretch; text-align: left; }
  .klein { font-size: 14px; max-width: 420px; margin: 0; }
  .buehne { position: relative; width: min(80vw, 360px); aspect-ratio: 1; display: grid; place-items: center; margin-top: var(--a4); }
  .kreis { position: absolute; width: 100%; height: 100%; border-radius: 50%; background: var(--akzent); opacity: 0.85;
    transform: scale(0.35); transition-property: transform; transition-timing-function: ease-in-out; }
  .kreis.gross { transform: scale(1); }
  .wort { position: relative; font-size: 24px; font-weight: 700; color: var(--auf-akzent); margin: 0; }
</style>
