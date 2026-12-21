<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Einstellungen: Stil, Hell/Dunkel, Akzent, Ton, Vibration, Bewegung. Wirkt sofort. -->
<script lang="ts">
  const BRETTER = [['glas', 'einst.brett.glas'], ['sand', 'einst.brett.sand'], ['nacht', 'einst.brett.nacht'], ['holz', 'einst.brett.holz'], ['wiese', 'einst.brett.wiese'], ['klar', 'einst.brett.klar']] as const;
  import VollbildKnopf from '../ui/VollbildKnopf.svelte';
  import { einst, aendern, type Stil, type Optik } from './einstellungen.svelte';
  import { melde } from '../ui/rueckmeldung';
  import { t, SPRACHEN } from '../texte';
  import { VERSION, COMMIT } from './version.svelte';
  import { protokollLesen, protokollLeeren, protokollText } from '../kern/protokoll';
  let protokollZeilen = $state(0), protokollKopiert = $state(false), protokollFehler = $state(false);
  const protokollZaehlen = async () => { protokollZeilen = (await protokollLesen()).length; };
  void protokollZaehlen();
  async function protokollKopieren() {
    protokollFehler = false;
    try { await navigator.clipboard.writeText(protokollText(await protokollLesen(), protokollKopf())); protokollKopiert = true; setTimeout(() => (protokollKopiert = false), 2500); } catch { protokollFehler = true; }
  }
  const protokollKopf = () => `fasan-spiele ${VERSION} · ${COMMIT}`;
  /// Ganzes Protokoll als Datei: wird nie abgeschnitten (Kopieren hat eine Höchstlänge)
  async function protokollDatei() {
    const text = protokollText(await protokollLesen(), protokollKopf(), Infinity);
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.href = url; a.download = `fasan-protokoll-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.txt`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function protokollLoeschen() { await protokollLeeren(); await protokollZaehlen(); }
  const STILE: Stil[] = ['ruhe', 'spieltisch', 'bauhaus'];
  const OPTIKEN: Optik[] = ['flach', 'plastisch', 'foto'];
  // Auswahl: nur fertig übersetzte Sprachen, jede in ihrem eigenen Namen. Die Pseudosprache steht nie darin.
  const SPRACHWAHL = [['system', t('einst.sprache.system')], ...SPRACHEN.filter((x) => x.fertig).map((x) => [x.code, x.name])] as [string, string][];
  const AKZENTE = [null, '#C2410C', '#0072B2', '#009E73', '#8E44AD', '#B3261E', '#E9B23C'];
  const vibrationMoeglich = typeof navigator.vibrate === 'function' || /iP(hone|ad)/.test(navigator.userAgent);
</script>

<main>
  <header>
    <a class="knopf leise klein" href="#/">‹ {t('app.zurueck')}</a>
    <h1>{t('einst.titel')}</h1>
    <VollbildKnopf />
  </header>

  <section class="karte">
    <h2>{t('einst.stil')}</h2>
    <div class="wahl" role="radiogroup" aria-label={t('einst.stil')}>
      {#each STILE as id (id)}
        <button role="radio" aria-checked={einst.stil === id} class="option" onclick={() => aendern({ stil: id })}>
          <strong>{t(`einst.stil.${id}`)}</strong><span class="leise">{t(`einst.stil.${id}.text`)}</span>
        </button>
      {/each}
    </div>
    <h2>{t('einst.optik')}</h2>
    <div class="wahl" role="radiogroup" aria-label={t('einst.optik')}>
      {#each OPTIKEN as id (id)}
        <button role="radio" aria-checked={einst.optik === id} class="option" onclick={() => aendern({ optik: id })}>
          <strong>{t(`einst.optik.${id}`)}</strong><span class="leise">{t(`einst.optik.${id}.text`)}</span>
        </button>
      {/each}
    </div>
    <label class="schalter"><input type="checkbox" checked={einst.retro} onchange={(e) => aendern({ retro: e.currentTarget.checked })} /> {t('einst.retro')}</label>
    <h2>{t('einst.hell')}</h2>
    <div class="reihe" role="radiogroup" aria-label={t('einst.hell')}>
      {#each [['system', t('einst.hell.system')], ['hell', t('einst.hell.hell')], ['dunkel', t('einst.hell.dunkel')]] as [id, name] (id)}
        <button role="radio" aria-checked={einst.hell === id} class="option klein"
          onclick={() => aendern({ hell: id as 'system' | 'hell' | 'dunkel' })}>{name}</button>
      {/each}
    </div>
    <h2>{t('einst.sprache')}</h2>
    <div class="reihe" role="radiogroup" aria-label={t('einst.sprache')}>
      {#each SPRACHWAHL as [id, name] (id)}
        <button role="radio" aria-checked={einst.sprache === id} class="option klein" lang={id === 'system' ? undefined : id}
          onclick={() => aendern({ sprache: id })}>{name}</button>
      {/each}
    </div>
    <p class="leise">{t('einst.sprache.inhalt')}</p>
    <h2>{t('einst.akzent')}</h2>
    <div class="reihe" role="radiogroup" aria-label={t('einst.akzent')}>
      {#each AKZENTE as a (a)}
        <button role="radio" aria-checked={einst.akzent === a} class="farbe" aria-label={a ?? t('einst.akzent.stil')}
          style:background={a ?? 'transparent'} onclick={() => aendern({ akzent: a })}>{a ? '' : t('einst.stil')}</button>
      {/each}
    </div>
  </section>

  <section class="karte">
    <h2>{t('einst.brett')}</h2>
    {#each BRETTER as [b, name] (b)}
      <label class="schalter"><input type="radio" name="brett" checked={einst.brett === b} onchange={() => { void aendern({ brett: b as typeof einst.brett }); melde('tick'); }} /> {t(name)}</label>
    {/each}
  </section>

  <section class="karte">
    <h2>{t('einst.rueckmeldung')}</h2>
    <label class="schalter"><input type="checkbox" checked={einst.ton} onchange={(e) => { void aendern({ ton: e.currentTarget.checked }); melde('tick'); }} /> {t('einst.toene')}</label>
    {#if einst.ton}
      <label class="schalter"><input type="checkbox" checked={einst.tonKlicks} onchange={(e) => { void aendern({ tonKlicks: e.currentTarget.checked }); melde('tick'); }} /> {t('einst.tonKlicks')}</label>
      <label class="schalter"><input type="checkbox" checked={einst.tonSpiel} onchange={(e) => { void aendern({ tonSpiel: e.currentTarget.checked }); melde('setzen'); }} /> {t('einst.tonSpiel')}</label>
      <label class="schalter"><input type="checkbox" checked={einst.tonInhalt} onchange={(e) => { void aendern({ tonInhalt: e.currentTarget.checked }); }} /> {t('einst.tonInhalt')}</label>
    {/if}
    <label class="schalter"><input type="checkbox" checked={einst.vibration} onchange={(e) => { void aendern({ vibration: e.currentTarget.checked }); melde('tick'); }} /> {t('einst.vibration')}</label>
    {#if !vibrationMoeglich}<p class="leise">{t('einst.keineVibration')}</p>{/if}
    <label class="schalter"><input type="checkbox" checked={einst.figurenZeichen} onchange={(e) => aendern({ figurenZeichen: e.currentTarget.checked })} /> {t('einst.figurenZeichen')}</label>
    <label class="schalter"><input type="checkbox" checked={einst.zugBestaetigung} onchange={(e) => { void aendern({ zugBestaetigung: e.currentTarget.checked }); melde('tick'); }} /> {t('einst.zugBestaetigung')}</label>
    <label class="schalter"><input type="checkbox" checked={einst.weniger} onchange={(e) => aendern({ weniger: e.currentTarget.checked })} /> {t('einst.weniger')}</label>
    <p class="leise">{t('einst.stumm')}</p>
  </section>
  <section class="karte">
    <h2>{t('rang.einst.titel')}</h2>
    <label class="schalter"><input type="checkbox" checked={einst.ergebnisseTeilen} onchange={(e) => aendern({ ergebnisseTeilen: e.currentTarget.checked })} /> {t('rang.einst.teilen')}</label>
    <p class="leise">{t('rang.einst.text')}</p>
  </section>
  <section class="karte">
    <h2>{t('prot.titel')}</h2>
    <p class="leise">{t('prot.text', protokollZeilen)}</p>
    <div class="reihe">
      <button class="knopf leise" disabled={!protokollZeilen} onclick={protokollKopieren}>{protokollKopiert ? t('profil.kopiert') : t('prot.kopieren')}</button>
      <button class="knopf leise" disabled={!protokollZeilen} onclick={protokollDatei}>{t('prot.datei')}</button>
      <button class="knopf leise" disabled={!protokollZeilen} onclick={protokollLoeschen}>{t('prot.leeren')}</button>
    </div>
    {#if protokollFehler}<p class="leise" role="status">{t('lobby.kopierFehler')}</p>{/if}
  </section>
</main>

<style>
  main { max-width: 720px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); }
  header :global(h1) { flex: 1; }
  header { display: flex; align-items: center; gap: var(--a3); margin-bottom: var(--a3); }
  h1 { font-size: 20px; margin: 0; }
  h2 { font-size: 15px; margin: var(--a4) 0 var(--a2); color: var(--leise); }
  h2:first-child { margin-top: 0; }
  section { margin-bottom: var(--a4); }
  .wahl { display: grid; gap: var(--a2); grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
  .reihe { display: flex; flex-wrap: wrap; gap: var(--a2); }
  .option { min-height: var(--ziel); text-align: left; padding: var(--a3); border-radius: var(--r2); border: 2px solid var(--linie);
    background: var(--flaeche2); cursor: pointer; display: flex; flex-direction: column; gap: 2px; }
  .option.klein { padding: 0 var(--a4); justify-content: center; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
  .farbe { width: var(--ziel); height: var(--ziel); border-radius: 50%; border: 2px solid var(--linie); cursor: pointer; font-size: 12px; }
  .farbe[aria-checked='true'] { outline: 3px solid var(--text); outline-offset: 2px; }
  .schalter { display: flex; align-items: center; gap: var(--a3); min-height: var(--ziel); cursor: pointer; }
  .schalter input { width: 22px; height: 22px; accent-color: var(--akzent); }
</style>
