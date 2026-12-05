<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Lobby eines Raums, für jedes Spiel gleich: Einladungslink (kopieren, teilen), wer im Raum ist (da, bereit),
     „Ich bin bereit“ und „Partie starten“ fest unten. Sie zeigt nur, was netz/sicht.ts meldet, und rechnet nichts selbst. Der Link
     steht im Teil nach „#“ und geht nie an einen Server. -->
<script lang="ts">
  import { t } from '../../texte';
  import type { Lage } from '../../netz/sicht';
  import Marke from './Marke.svelte';
  import Verbindung from './Verbindung.svelte';
  import { freunde, dienst } from '../freunde/freunde.svelte';

  let { lage, link, nochmal = false, zumSpiel, bereit, starten, verlassen, erneut }: {
    lage: Lage<unknown, unknown>; link: string; nochmal?: boolean; zumSpiel?: () => void;
    bereit: (b: boolean) => void; starten: () => void; verlassen: () => void; erneut: () => void;
  } = $props();

  let kopiert = $state(false), kopierFehler = $state(false), sicher = $state(false);
  let sicherUhr: ReturnType<typeof setTimeout> | undefined;
  const teilen = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  async function kopieren() {
    kopierFehler = false;
    try { await navigator.clipboard.writeText(link); kopiert = true; setTimeout(() => (kopiert = false), 2500); } catch { kopierFehler = true; }
  }
  async function senden() { try { await navigator.share({ url: link }); } catch { /* abgebrochen */ } }
  function gehen() {
    if (!sicher) { sicher = true; clearTimeout(sicherUhr); sicherUhr = setTimeout(() => (sicher = false), 3000); return; }
    clearTimeout(sicherUhr); sicher = false; verlassen();
  }
  $effect(() => () => clearTimeout(sicherUhr));
  // Freundschaftsanfrage aus dem Raum: nur für Mitspieler, deren Konto der Raum bestätigt hat (Bindung in der Begrüßung)
  let gefragt = $state<Record<string, boolean>>({});
  void import('../freunde/freunde.svelte').then((m) => m.bereit());
  const istFreund = (k: string) => !!freunde.ansicht?.freunde.some((x) => x.pub === k);
  const gesperrt = (k: string) => !!freunde.ansicht?.blockierte.some((x) => x.pub === k);
  async function anfragen(p: { konto: string; name: string; farbe: number }) {
    const r = await (await dienst()).anfrageAnKonto(p.konto, [], p.name, p.farbe);
    if (r.ok || r.grund === 'schon-gesendet') gefragt[p.konto] = true;
  }
  const hinweis = $derived(lage.startHinweis ? t(`lobby.hinweis.${({ 'zu-wenige': 'zuWenige', laedt: 'laedt', offline: 'offline', 'laeuft-noch': 'laeuftNoch' } as const)[lage.startHinweis]}`) : ' ');
</script>

<div class="lobby">
  {#if zumSpiel}<button class="zurueck" onclick={zumSpiel}>‹ {t('lobby.zumSpiel')}</button>{/if}
  <Verbindung netz={lage.netz} abgeglichen={lage.stand.abgeglichen} {erneut} />

  <section class="karte" aria-labelledby="lo-einladen">
    <h2 id="lo-einladen">{t('lobby.einladen')}</h2>
    <p class="leise klein">{t('lobby.linkText')}</p>
    <input class="link" type="text" readonly value={link} aria-label={t('lobby.linkFeld')} onfocus={(e) => e.currentTarget.select()} data-geheim />
    <div class="reihe">
      <button class="knopf" onclick={kopieren}>{kopiert ? t('lobby.kopiert') : t('lobby.kopieren')}</button>
      {#if teilen}<button class="knopf leise" onclick={senden}>{t('lobby.teilen')}</button>{/if}
    </div>
    <p class="leise klein meldung" role="status">{kopierFehler ? t('lobby.kopierFehler') : ' '}</p>
  </section>

  <section class="karte" aria-labelledby="lo-wer">
    <h2 id="lo-wer">{t('lobby.teilnehmer')}</h2>
    <ul>
      {#each lage.teilnehmer as p (p.pub)}
        <li data-ich={p.ich}>
          <Marke farbe={p.farbe} />
          <span class="name">{p.name || t('lobby.ohneName')}{#if p.ich}<span class="leise du">({t('lobby.ich')})</span>{/if}</span>
          <span class="marken">
            <span class="m">{p.anwesend ? t('lobby.da') : t('lobby.weg')}</span>
            <span class="m" class:an={p.bereit}>{p.bereit ? t('lobby.bereit') : t('lobby.nichtBereit')}</span>
          </span>
          {#if !p.ich && p.konto && freunde.laeuft && !gesperrt(p.konto)}
            {#if istFreund(p.konto)}<span class="leise klein">{t('freunde.lobby.schonFreund')}</span>
            {:else if gefragt[p.konto] || freunde.ansicht?.ausgehend.some((x) => x.pub === p.konto)}<span class="leise klein">{t('freunde.lobby.gesendet')}</span>
            {:else}<button class="knopf leise klein" onclick={() => anfragen(p)}>{t('freunde.lobby.anfragen')}</button>{/if}
          {/if}
        </li>
      {/each}
    </ul>
  </section>

  <button class="gehen" onclick={gehen}>{sicher ? t('lobby.verlassenSicher') : t('lobby.verlassen')}</button>

  <div class="fuss">
    <p class="hinweis leise" role="status">{hinweis}</p>
    <div class="reihe">
      <button class="knopf leise" disabled={lage.netz === 'offline'} onclick={() => bereit(!lage.ichBereit)}>{lage.ichBereit ? t('lobby.bereitZurueck') : t('lobby.bereitKnopf')}</button>
      <button class="knopf haupt" disabled={!lage.kannStarten} onclick={starten}>{nochmal ? t('lobby.nochmal') : t('lobby.start')}</button>
    </div>
  </div>
</div>

<style>
  .lobby { flex: 1; display: flex; flex-direction: column; gap: var(--a4); }
  .karte { display: grid; gap: var(--a2); }
  h2 { font-size: 17px; margin: 0; }
  p { margin: 0; line-height: 1.4; }
  .klein { font-size: 14px; }
  .meldung { min-height: 20px; }
  .link { font: inherit; font-size: 14px; min-height: var(--ziel); padding: 0 var(--a3); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); color: var(--text); width: 100%; box-sizing: border-box; text-overflow: ellipsis; }
  .reihe { display: flex; gap: var(--a2); }
  ul { list-style: none; margin: 0; padding: 0; display: grid; }
  li { display: flex; align-items: center; gap: var(--a2); min-height: 52px; padding: var(--a1) 0; border-top: 1px solid var(--linie); }
  li:first-child { border-top: 0; }
  .du { margin-left: var(--a1); font-weight: 400; }
  .name { flex: 1; min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
  .marken { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-size: 14px; color: var(--leise); text-align: right; }
  .m.an { color: var(--gut); font-weight: 600; }
  .zurueck { align-self: flex-start; background: none; border: 0; color: var(--akzent); font-weight: 600; min-height: var(--ziel); padding: 0; cursor: pointer; }
  .gehen { align-self: center; background: none; border: 0; color: var(--leise); min-height: var(--ziel); padding: 0 var(--a3); cursor: pointer; text-decoration: underline; }
  /* fest unten im Fluss (sticky, nicht fixed: Firefox lässt fixed-Leisten mit der Adressleiste springen) */
  .fuss { position: sticky; bottom: 0; margin-top: auto; padding: var(--a2) 0 var(--a4); background: linear-gradient(transparent, var(--grund) 14px); display: grid; gap: var(--a2); }
  .hinweis { font-size: 14px; min-height: 20px; text-align: center; }
  .reihe .knopf { flex: 1; min-height: 56px; padding: 0 var(--a2); min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .haupt { font-size: 17px; }
</style>
