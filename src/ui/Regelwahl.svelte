<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Regelwahl für jedes Spiel mit `Varianten` (A31): Vorlagen als Auswahl, darunter eine Zeile, ob die Wahl gewertet wird
     (Klasse = Name der Vorlage) oder „frei“ ist (nie gewertet), und aufklappbar „Eigene Regeln“ mit allen Feldern. Das Spiel liefert nur
     `varianten` und einen Vorsatz für die Texte (ui/regelwahl.ts); der Regelsatz gehört später in `optionen.regelsatz` des Partiekopfs.
     Die Wahl wird gemerkt. Bis sie geladen ist, bleibt der Platz leer (kein falsches Zwischenbild). Passt die Auswahl zu keiner Vorlage,
     leuchtet keine Vorlage; die Zeile darunter sagt dann „frei“. -->
<script lang="ts">
  import Wahl from './Wahl.svelte';
  import { untrack } from 'svelte';
  import { klasse as klasseVon, gewertet, type Regelsatz, type Varianten, type Wert as Feldwert } from '../kern/varianten';
  import { lesen, schreiben } from '../kern/speicher';
  import { klassenName, feldName, wertName, sicher, vorlageSatz, mitFeld } from './regelwahl';
  import { t } from '../texte';

  let { varianten, satz = $bindable(), vors, merke }: {
    varianten: Varianten; satz: Regelsatz;
    /** Vorsatz der Texte, „<spiel-id>.regel“ */
    vors: string;
    /** Speicherschlüssel; die Wahl gilt beim nächsten Öffnen wieder */
    merke: string;
  } = $props();

  let geladen = $state(false), offen = $state(false);
  const klasse = $derived(klasseVon(varianten, satz));
  const zaehlt = $derived(gewertet(klasse));
  const id = $derived(`regeln-${merke.replace(/[^a-z0-9]/gi, '-')}`);

  // einmal beim Erscheinen laden; ungültiges oder fremdes Gespeichertes wird zum Standard
  $effect(() => untrack(() => {
    void lesen<unknown>(`regeln/${merke}`).then((roh) => { if (roh !== undefined) satz = sicher(varianten, roh); geladen = true; });
  }));
  function setze(neu: Regelsatz) { satz = neu; void schreiben(`regeln/${merke}`, $state.snapshot(neu)); }

  const vorlagen = $derived(Object.keys(varianten.vorlagen).map((n) => ({ wert: n, text: klassenName(vors, n) })));
  /** Zwei Felder mit je zwei kurzen Werten teilen sich eine Zeile; alles andere (mehr Werte, lange Namen) bekommt die ganze Breite,
   *  damit nie mitten im Wort umbrochen wird. Bis fünf kurze Zahlen stehen in einer Reihe. */
  const felder = $derived(Object.entries(varianten.felder).map(([f, feld]) => {
    const werte = feld.werte.map((w) => ({ wert: w as Feldwert, text: wertName(vors, f, w) }));
    const kurz = werte.every((w) => w.text.length <= 4), name = feldName(vors, f);
    return { f, name, werte, breit: werte.length > 2 || name.length > 14 || werte.some((w) => w.text.length > 7), spalten: werte.length <= 5 && kurz ? werte.length : undefined };
  }));
</script>

<div class="regelwahl" class:wartet={!geladen}>
  <Wahl titel={t('regel.titel')} werte={vorlagen} wert={klasse} onwahl={(n) => setze(vorlageSatz(varianten, n))} />
  <p class="klasse" class:frei={!zaehlt} aria-live="polite">
    {zaehlt ? t('regel.gewertet', klassenName(vors, klasse)) : t('regel.frei')}
  </p>
  <button class="auf" aria-expanded={offen} aria-controls={id} onclick={() => (offen = !offen)}>
    {t('regel.eigene')}<span class="pfeil" class:offen aria-hidden="true">›</span>
  </button>
  {#if offen}
    <div class="felder" {id}>
      {#each felder as x (x.f)}
        <div class="feld" class:breit={x.breit}>
          <Wahl titel={x.name} werte={x.werte} spalten={x.spalten} wert={satz[x.f]!} onwahl={(w) => setze(mitFeld(varianten, satz, x.f, w))} />
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .regelwahl { display: grid; gap: var(--a2); }
  .regelwahl.wartet { visibility: hidden; }
  .klasse { margin: 0; font-size: 14px; line-height: 20px; min-height: 20px; color: var(--leise); }
  .klasse.frei { color: var(--text); }
  .auf { justify-self: start; min-height: var(--ziel); margin: calc(-1 * var(--a2)) 0 0; padding: 0 var(--a2) 0 0; background: none; border: 0; color: var(--akzent); font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
  .pfeil { display: inline-block; margin-left: 4px; transform: rotate(90deg); }
  .pfeil.offen { transform: rotate(-90deg); }
  .felder { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--a4) var(--a2); }
  .feld { min-width: 0; }
  .feld.breit { grid-column: 1 / -1; }
</style>
