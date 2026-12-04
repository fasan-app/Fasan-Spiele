<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Startseite nach Entwurf S1 „Regale“ (freigegeben 04.12. 16:39): Weiterspielen groß, darunter waagerechte Regale
     (Favoriten, Zuletzt, Gemeinsam, Kurz, je Kategorie). Die Seite wächst mit neuen Spielen in die Breite, nicht in die Länge.
     Alles vom Gerät wird vor dem ersten Zeichnen geladen, damit nichts nachrutscht. -->
<script lang="ts">
  import { finde } from '../spiele/katalog';
  import Hauptrahmen from './Hauptrahmen.svelte';
  import Regal from './Regal.svelte';
  import Miniatur from '../ui/Miniatur.svelte';
  import { nurFluechtig } from '../kern/speicher';
  import { version, jetztWechseln, aufUpdatesPruefen, VERSION_TEXT } from './version.svelte';
  import { nutzerdaten, spieleIn, titelVon, REGALE, type Nutzerdaten } from './sammlungen';
  import { KATEGORIEN } from '../spiele/katalog';
  import { t } from '../texte';

  let d = $state<Nutzerdaten | null>(null);
  void nutzerdaten().then((n) => (d = n));
  const weiter = $derived(d?.offen[0]);
  const weiterSpiel = $derived(weiter ? finde(weiter.id) : undefined);
</script>

<Hauptrahmen bereich="spiele" titel={t('start.titel')}>
  {#if version.neu}
    <p class="karte hinweis neu">{t('version.neu')} <button class="knopf klein" onclick={jetztWechseln}>{t('version.neuLaden')}</button></p>
  {/if}
  {#if nurFluechtig}<p class="karte hinweis">{t('speicher.fluechtig')}</p>{/if}

  {#if d}
    <div class="seite">
      {#if weiter && weiterSpiel}
        <a class="weiter" href="#/spiel/{weiterSpiel.id}">
          <Miniatur spiel={weiterSpiel} groesse={72} />
          <span class="text">
            <small>{t('start.weiterspielen')}</small>
            <b>{weiterSpiel.name}</b>
            <span>{weiter.text}</span>
          </span>
          <span class="los" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z" /></svg></span>
        </a>
      {/if}
      {#each REGALE as k (k)}
        {@const spiele = k === 'zuletzt' ? spieleIn(k, d).slice(0, 12) : spieleIn(k, d)}
        {#if spiele.length}
          <Regal titel={titelVon(k)} ziel="#/sammlung/{k}" {spiele} unter={(s) => KATEGORIEN[s.kategorie]} />
        {/if}
      {/each}
    </div>
  {/if}

  <footer>
    <p>{t('version.text', VERSION_TEXT)}
      <button class="leiste" onclick={aufUpdatesPruefen} disabled={version.pruefung === 'laeuft'}>{t('version.pruefen')}</button></p>
    <p role="status" class="status">{version.pruefung === 'laeuft' ? t('version.prueft') : version.pruefung === 'aktuell' ? t('version.aktuell') : version.pruefung === 'fehler' ? t('version.fehler') : ''}</p>
  </footer>
</Hauptrahmen>

<style>
  .seite { animation: auf calc(var(--dauer) * 1.2) ease-out both; }
  @keyframes auf { from { opacity: 0; } }
  .hinweis { margin: var(--a2) 0; }
  .neu { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); flex-wrap: wrap; }
  .weiter { display: flex; align-items: center; gap: var(--a3); background: var(--flaeche); border-radius: var(--r3); padding: var(--a3);
    margin-top: var(--a2); text-decoration: none; color: var(--text); box-shadow: 0 1px 2px rgb(0 0 0 / .06); }
  :root[data-stil='bauhaus'] .weiter { box-shadow: inset 0 0 0 2px var(--linie); }
  .weiter:active { background: var(--flaeche2); }
  .weiter :global(.mini) { border-radius: var(--r2); }
  .text { display: grid; min-width: 0; flex: 1; }
  .text small { font-size: 14px; color: var(--leise); }
  .text b { font-size: 19px; line-height: 1.2; overflow-wrap: anywhere; }
  .text span { font-size: 15px; color: var(--leise); }
  .los { flex: none; width: var(--ziel); height: var(--ziel); border-radius: 50%; background: var(--akzent); color: var(--auf-akzent);
    display: grid; place-items: center; }
  @media (min-width: 840px) { .weiter { max-width: 560px; } }
  footer { margin-top: var(--a6); text-align: center; color: var(--leise); font-size: 14px; }
  footer p { margin: var(--a1) 0; }
  .status { min-height: 1.5em; }
  .leiste { background: none; border: 0; color: var(--akzent); font-weight: 600; font-size: 14px; padding: 0 var(--a2);
    min-height: var(--ziel); display: inline-flex; align-items: center; cursor: pointer; }
  .leiste[disabled] { opacity: .5; }
</style>
