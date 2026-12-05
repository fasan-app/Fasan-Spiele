<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Startseite nach Entwurf S1 „Regale“ (freigegeben 04.12. 16:39): Weiterspielen groß, darunter waagerechte Regale
     (Favoriten, Zuletzt, Gemeinsam, Kurz, je Kategorie). Die Seite wächst mit neuen Spielen in die Breite, nicht in die Länge.
     Alles vom Gerät wird vor dem ersten Zeichnen geladen, damit nichts nachrutscht. -->
<script lang="ts">
  import { finde } from '../spiele/katalog';
  import Regal from './Regal.svelte';
  import Miniatur from '../ui/Miniatur.svelte';
  import { nurFluechtig } from '../kern/speicher';
  import { version, jetztWechseln, aufUpdatesPruefen, VERSION_TEXT } from './version.svelte';
  import { nutzerdaten, zwischenstand, spieleIn, titelVon, REGALE, type Nutzerdaten } from './sammlungen';
  import { KATEGORIEN } from '../spiele/katalog';
  import { t, tn } from '../texte';
  import { plakette } from './freunde/plakette.svelte';

  let d = $state<Nutzerdaten | null>(zwischenstand());
  void nutzerdaten().then((n) => (d = n));
  const weiter = $derived(d?.offen[0]);
  const weiterSpiel = $derived(weiter ? finde(weiter.id) : undefined);
</script>


  {#if version.neu}
    <p class="karte hinweis neu">{t('version.neu')} <button class="knopf klein" onclick={jetztWechseln}>{t('version.neuLaden')}</button></p>
  {/if}
  {#if nurFluechtig}<p class="karte hinweis">{t('speicher.fluechtig')}</p>{/if}

  {#if d}
    <div class="seite">
      <a class="freunde" href="#/freunde">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19.5c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M15.8 14.6c2.3.1 4 1.6 4.7 4.4" /></svg>
        <span>{plakette.n > 0 ? tn('freunde.start.neu', plakette.n) : t('freunde.start.leer')}</span>
      </a>
      {#if weiter && weiterSpiel}
        <h2 class="ueber">{t('start.weiterspielen')}</h2>
        <a class="weiter" href="#/spiel/{weiterSpiel.id}">
          <Miniatur spiel={weiterSpiel} groesse={48} />
          <span class="text">
            <b>{weiterSpiel.name}</b>
            <span>{weiter.text}</span>
          </span>
          <span class="los" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z" /></svg></span>
        </a>
      {/if}
      {#each REGALE as k (k)}
        {@const spiele = k === 'zuletzt' ? spieleIn(k, d).slice(0, 12) : spieleIn(k, d)}
        {#if spiele.length}
          <Regal titel={titelVon(k)} ziel="#/sammlung/{k}" {spiele} />
        {/if}
      {/each}
    </div>
  {/if}

  <footer>
    <p>{t('version.text', VERSION_TEXT)}
      <button class="leiste" onclick={aufUpdatesPruefen} disabled={version.pruefung === 'laeuft'}>{t('version.pruefen')}</button></p>
    <p role="status" class="status">{version.pruefung === 'laeuft' ? t('version.prueft') : version.pruefung === 'aktuell' ? t('version.aktuell') : version.pruefung === 'fehler' ? t('version.fehler') : ''}</p>
  </footer>


<style>
  .hinweis { margin: var(--a2) 0; }
  .neu { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); flex-wrap: wrap; }
  .freunde { display: flex; align-items: center; gap: var(--a3); min-height: var(--ziel); padding: 0 var(--a3); margin-bottom: var(--a2); border-radius: var(--r2); background: var(--flaeche); color: var(--text); text-decoration: none; font-weight: 600; font-size: 15px; box-shadow: inset 0 0 0 1.5px var(--linie); }
  .freunde:active { background: var(--flaeche2); }
  .freunde svg { color: var(--akzent); flex: none; }
  @media (min-width: 840px) { .freunde { max-width: 560px; } }
  .ueber { font-size: 17px; line-height: 24px; margin: var(--a2) 0 var(--a2); }
  .weiter { display: flex; align-items: center; gap: var(--a3); background: var(--flaeche); border-radius: var(--r2); padding: var(--a2) var(--a3) var(--a2) var(--a2);
    margin-top: 0; text-decoration: none; color: var(--text); box-shadow: 0 1px 2px rgb(0 0 0 / .06); }
  :root[data-stil='bauhaus'] .weiter { box-shadow: inset 0 0 0 2px var(--linie); }
  .weiter:active { background: var(--flaeche2); }
  .weiter :global(.mini) { border-radius: var(--r2); }
  .text { display: grid; min-width: 0; flex: 1; }
  .text b { font-size: 16px; line-height: 1.25; overflow-wrap: break-word; hyphens: auto; hyphenate-limit-chars: 10 4 4; }
  .text span { font-size: 14px; line-height: 1.3; color: var(--leise); }
  .los { flex: none; width: 36px; height: 36px; border-radius: 50%; background: var(--akzent); color: var(--auf-akzent);
    display: grid; place-items: center; }
  @media (min-width: 840px) { .weiter { max-width: 560px; } }
  footer { margin-top: var(--a6); text-align: center; color: var(--leise); font-size: 14px; }
  footer p { margin: var(--a1) 0; }
  .status { min-height: 1.5em; }
  .leiste { background: none; border: 0; color: var(--akzent); font-weight: 600; font-size: 14px; padding: 0 var(--a2);
    min-height: var(--ziel); display: inline-flex; align-items: center; cursor: pointer; }
  .leiste[disabled] { opacity: .5; }
</style>
