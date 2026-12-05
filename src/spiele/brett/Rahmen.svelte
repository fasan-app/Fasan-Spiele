<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Rahmen für Brettspiele (Mühle, Dame …): Vorschaltseite (Mitspielen, Stärke, wer beginnt, Stand je Stufe) und
     Spielfläche mit Statuszeilen fester Höhe oben, Brett in der Mitte, Knöpfen an festen Plätzen unten. Nichts springt: Texte
     wechseln, Plätze bleiben. Das Brett selbst kommt vom Spiel (Snippet). -->
<script lang="ts" generics="S, Z">
  import { untrack, type Snippet } from 'svelte';
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import Regelwahl from '../../ui/Regelwahl.svelte';
  import { sicher as regelSicher, vorsatz } from '../../ui/regelwahl';
  import { type Regelsatz, type Varianten } from '../../kern/varianten';
  import { t, type Schluessel } from '../../texte';
  import { Strom } from '../../kern/zufall';
  import type { Partie } from './partie.svelte';
  import type { Ende } from '../../kern/regeln';

  let { partie, brett, hinweis = '', grund, varianten }: {
    partie: Partie<S, Z>; brett: Snippet;
    /** Regelsätze des Spiels (A31): Mit ihnen zeigt die Vorschaltseite die Regelwahl und gibt den Satz in `optionen.regelsatz` des Partiekopfs. */
    varianten?: Varianten;
    /** zweite Statuszeile: was jetzt zu tun ist (z. B. „Wähle einen Stein zum Schlagen.“) */
    hinweis?: string;
    /** Begründung des Endes in Worten (z. B. „Blockiert.“) */
    grund: (e: NonNullable<Ende>) => string;
  } = $props();

  const stufeName = (s: number) => t(`ki.stufe${s}` as Schluessel);
  let gegen = $state<'computer' | 'zuzweit'>('computer');
  let beginn = $state<'ich' | 'computer' | 'zufall'>('ich');
  let gewaehlt = $state(2);
  $effect(() => { if (partie.geladen) gewaehlt = partie.stufe; });
  const strom = Strom.frisch();
  let satz: Regelsatz = $state(untrack(() => (varianten ? regelSicher(varianten, {}) : {})));

  function los() {
    partie.neu(gegen === 'zuzweit' ? { art: 'zuzweit' } : { art: 'computer', stufe: gewaehlt, du: beginn === 'ich' ? 0 : beginn === 'computer' ? 1 : strom.zahl(2) },
      varianten ? { regelsatz: $state.snapshot(satz) } : {});
  }

  const ende = $derived.by(() => { void partie.laenge; return partie.ende; });
  /** Spielernummer → Wort */
  const name = (p: number) => {
    const k = partie.kette?.kopf.spieler[p];
    return k === 'du' ? t('brett.du') : k === 'computer' ? t('vorschalt.computer') : t('brett.spieler', p + 1);
  };
  const zeile1 = $derived.by(() => {
    void partie.laenge;
    if (!partie.kette || !partie.zustand) return '';
    if (ende) {
      if (!ende.sieger.length) return t('brett.remis');
      const w = partie.kette.kopf.spieler[ende.sieger[0]!];
      return w === 'du' ? t('brett.duGewinnst') : w === 'computer' ? t('brett.computerGewinnt') : t('brett.spielerGewinnt', ende.sieger[0]! + 1);
    }
    if (partie.denkt) return t('brett.ueberlegt');
    return partie.wer === 'du' ? t('brett.duDran') : t('brett.spielerDran', name(partie.kette.kopf.spieler.indexOf(partie.wer!)));
  });
  const amZug = $derived.by(() => { void partie.laenge; const w = partie.wer; return w && partie.kette ? partie.kette.kopf.spieler.indexOf(w) : -1; });
  const zeile2 = $derived(ende ? grund(ende) : partie.denkt ? ' ' : hinweis || ' ');

  // Aufgeben braucht einen zweiten Tipp (kein versehentlicher Verlust); der Knopf behält Platz und Breite.
  let sicher = $state(false), sicherUhr: ReturnType<typeof setTimeout> | undefined;
  function aufgeben() {
    if (!sicher) { sicher = true; clearTimeout(sicherUhr); sicherUhr = setTimeout(() => (sicher = false), 3000); return; }
    clearTimeout(sicherUhr); sicher = false; partie.aufgeben();
  }
  $effect(() => () => clearTimeout(sicherUhr));
</script>

{#if !partie.modus || !partie.kette || !partie.zustand}
  {#if partie.geladen}
    <Vorschalt spielen={los}>
      {#snippet optionen()}
        <Wahl titel={t('vorschalt.mitspielen')} werte={[{ wert: 'computer' as const, text: t('vorschalt.computer') }, { wert: 'zuzweit' as const, text: t('vorschalt.einGeraet') }, { wert: 'online' as unknown as 'computer', text: t('vorschalt.online'), aus: t('allg.kommtSpaeter') }]} bind:wert={gegen} merke={`wahl/${partie.id}-gegen`} />
        <!-- Stärke und „Wer beginnt“ gelten nur gegen den Computer; beim Umschalten bleibt ihr Platz (nichts springt). -->
        <div class="optionen" class:aus={gegen !== 'computer'} inert={gegen !== 'computer'}>
          <Wahl titel={t('vorschalt.staerke')} werte={[1, 2, 3, 4, 5].map((k) => ({ wert: k, text: stufeName(k) }))} bind:wert={gewaehlt} />
          <Wahl titel={t('brett.werBeginnt')} werte={([['ich', 'brett.beginnIch'], ['computer', 'brett.beginnComputer'], ['zufall', 'brett.beginnZufall']] as const).map(([b, k]) => ({ wert: b, text: t(k) }))} bind:wert={beginn} merke={`wahl/${partie.id}-beginn`} />
          <p class="leise klein">{t('brett.computerSiehtNur')}</p>
        </div>
        {#if varianten}<Regelwahl {varianten} bind:satz vors={vorsatz(partie.id)} merke={partie.id} />{/if}
      {/snippet}
      {#snippet stand()}
        {@const b = partie.bilanz[String(gewaehlt)] ?? [0, 0, 0]}
        <Werte werte={[{ wert: String(b[0]), text: t('vorschalt.siege') }, { wert: String(b[1]), text: t('vorschalt.remis') }, { wert: String(b[2]), text: t('vorschalt.niederlagen') }]} />
        <p class="leise klein">{t('vorschalt.gegenStufe', stufeName(gewaehlt))}</p>
      {/snippet}
    </Vorschalt>
  {/if}
{:else}
  <div class="spiel">
    <div class="status" aria-live="polite">
      <p class="z1">
        <svg class="punkt" viewBox="0 0 20 20" aria-hidden="true" style:opacity={amZug >= 0 && !partie.denkt ? 1 : 0}>
          <circle cx="10" cy="10" r="9" fill={amZug === 1 ? 'var(--stein2)' : 'var(--stein1)'} />
          {#if amZug === 1}<circle cx="10" cy="10" r="5" fill="none" stroke="var(--grund)" stroke-width="1.6" />{/if}
        </svg>
        <span>{zeile1}</span>
      </p>
      <p class="z2 leise">{zeile2}</p>
    </div>
    <div class="flaeche">{@render brett()}</div>
    <div class="leiste">
      {#if ende}
        <button class="knopf leise" onclick={() => partie.beenden()}>{t('brett.anderePartie')}</button>
        <button class="knopf" onclick={() => partie.nochmal()}>{t('brett.nochEinmal')}</button>
      {:else}
        <button class="knopf leise" disabled={!partie.kannZurueck} onclick={() => partie.zurueck()}>{t('brett.zurueck')}</button>
        <button class="knopf leise" onclick={aufgeben}>{t(sicher ? 'brett.wirklich' : partie.modus.art === 'computer' ? 'brett.aufgeben' : 'brett.beenden')}</button>
      {/if}
      <span class="stufe leise">{partie.modus.art === 'computer' ? stufeName(partie.modus.stufe) : t('vorschalt.einGeraet')}</span>
    </div>
  </div>
{/if}

<style>
  .optionen { display: grid; gap: var(--a4); transition: opacity var(--dauer); }
  .optionen.aus { opacity: .35; }
  .klein { font-size: 14px; margin: var(--a2) 0 0; }
  .spiel { display: flex; flex-direction: column; align-items: stretch; gap: var(--a2); flex: 1; min-height: 0; }
  /* Zwei Zeilen fester Höhe: wechselnde Texte verschieben nie das Brett. */
  .status { display: grid; gap: 2px; }
  .status p { margin: 0; text-align: center; text-wrap: balance; hyphens: manual; overflow-wrap: normal; }
  .z1 { height: 24px; font-size: 17px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: var(--a2); }
  .z1 span { overflow: hidden; text-overflow: ellipsis; }
  .z2 { height: 40px; font-size: 14px; line-height: 20px; }
  .punkt { width: 16px; height: 16px; flex: none; transition: opacity var(--dauer); }
  /* Das Brett füllt diesen Platz (absolut, im Seitenverhältnis); auf sehr kleinen Bildschirmen bleibt es mindestens 300 px hoch. */
  .flaeche { flex: 1; min-height: 300px; position: relative; }
  .leiste { display: grid; grid-template-columns: 1fr 1fr auto; gap: var(--a2); align-items: center; }
  .leiste .knopf { padding: 0 var(--a2); min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .stufe { font-size: 14px; padding: 0 var(--a2); white-space: nowrap; }
</style>
