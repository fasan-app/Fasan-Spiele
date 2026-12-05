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
  import RangBlock from '../../ui/RangBlock.svelte';
  import { klasse as klasseVon } from '../../kern/varianten';
  import { KLASSE_STANDARD } from '../../kern/rangliste/zeugnis';
  import { sicher as regelSicher, vorsatz } from '../../ui/regelwahl';
  import { type Regelsatz, type Varianten } from '../../kern/varianten';
  import { t, type Schluessel } from '../../texte';
  import { Strom } from '../../kern/zufall';
  import type { Partie } from './partie.svelte';
  import type { Ende } from '../../kern/regeln';
  import { onMount } from 'svelte';
  import Lobby from '../../app/netz/Lobby.svelte';
  import OnlineWahl, { vorwaermen } from '../../app/netz/OnlineWahl.svelte';
  import Verbindung from '../../app/netz/Verbindung.svelte';
  import { onlineRaum } from '../../app/netz/kontext';
  import { raumInfo, raumOeffnen, raumVerlassen } from '../../app/netz/netz.svelte';
  import { sperreText } from '../../netz/texte';
  import type { Lage } from '../../netz/sicht';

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
  let gegen = $state<'computer' | 'zuzweit' | 'online'>('computer');
  let onlineKnopf = $state(''), onlineArbeitet = $state(false);
  let onlineWahl: OnlineWahl | undefined = $state();
  let beginn = $state<'ich' | 'computer' | 'zufall'>('ich');
  let gewaehlt = $state(2);
  $effect(() => { if (partie.geladen) gewaehlt = partie.stufe; });
  const strom = Strom.frisch();
  let satz: Regelsatz = $state(untrack(() => (varianten ? regelSicher(varianten, {}) : {})));

  function los() {
    if (gegen === 'online') { void onlineWahl?.weiter(); return; }
    partie.neu(gegen === 'zuzweit' ? { art: 'zuzweit' } : { art: 'computer', stufe: gewaehlt, du: beginn === 'ich' ? 0 : beginn === 'computer' ? 1 : strom.zahl(2) },
      varianten ? { regelsatz: $state.snapshot(satz) } : {});
  }

  // ---- Online: Raum aus dem Weg (#/online/<Raum>) ----
  const raumTag = onlineRaum();
  let raumFehlt = $state(false), link = $state(''), lobbyZeigen = $state(false), sicherVerlassen = $state(false);
  let sicherVerlassenUhr: ReturnType<typeof setTimeout> | undefined;
  const lage = $derived(partie.online as Lage<unknown, unknown> | null);
  onMount(() => {
    if (!raumTag) { void vorwaermen(partie.id); return; } // Vorschaltseite: Online-Ansicht vorab lesen (nur lokal)
    void (async () => {
      if (!(await raumInfo(raumTag))) { raumFehlt = true; return; }
      const o = await raumOeffnen(raumTag, partie.regeln, { min: 2, max: 2 }, varianten);
      link = o.link;
      partie.onlineAn(o.sicht);
    })();
    // App kommt in den Vordergrund oder Netz ist wieder da: sofort neu verbinden (eingefrorene Verbindungen sehen offen aus)
    const wecken = () => { if (document.visibilityState !== 'hidden') partie.onlineWecken(); };
    document.addEventListener('visibilitychange', wecken);
    addEventListener('online', wecken);
    return () => { document.removeEventListener('visibilitychange', wecken); removeEventListener('online', wecken); clearTimeout(sicherVerlassenUhr); };
  });
  $effect(() => { if (lage?.phase === 'laeuft') lobbyZeigen = false; });
  function onlineVerlassen() {
    if (!sicherVerlassen) { sicherVerlassen = true; clearTimeout(sicherVerlassenUhr); sicherVerlassenUhr = setTimeout(() => (sicherVerlassen = false), 3000); return; }
    clearTimeout(sicherVerlassenUhr); sicherVerlassen = false;
    partie.zerstoeren();
    void raumVerlassen(raumTag!).then(() => { location.hash = `#/spiel/${partie.id}`; });
  }

  const ende = $derived.by(() => { void partie.laenge; return partie.ende; });
  /** Spielernummer → Wort */
  const name = (p: number) => partie.platzName(p, t('brett.du'), t('vorschalt.computer'), (n) => t('brett.spieler', n));
  const zeile1 = $derived.by(() => {
    void partie.laenge;
    if (!partie.zustand || (!partie.kette && !partie.online)) return '';
    if (partie.online) {
      if (ende) {
        if (!ende.sieger.length) return t('brett.remis');
        return ende.sieger[0] === lage?.meinPlatz ? t('brett.duGewinnst') : t('online.gewonnen', name(ende.sieger[0]!));
      }
      return partie.wer === 'du' ? t('brett.duDran') : t('brett.spielerDran', name(lage?.amZugPlatz ?? 0));
    }
    if (ende) {
      if (!ende.sieger.length) return t('brett.remis');
      const w = partie.kette!.kopf.spieler[ende.sieger[0]!];
      return w === 'du' ? t('brett.duGewinnst') : w === 'computer' ? t('brett.computerGewinnt') : t('brett.spielerGewinnt', ende.sieger[0]! + 1);
    }
    if (partie.denkt) return t('brett.ueberlegt');
    return partie.wer === 'du' ? t('brett.duDran') : t('brett.spielerDran', name(partie.kette!.kopf.spieler.indexOf(partie.wer!)));
  });
  const amZug = $derived.by(() => {
    void partie.laenge;
    if (partie.online) return partie.online.amZugPlatz ?? -1;
    const w = partie.wer; return w && partie.kette ? partie.kette.kopf.spieler.indexOf(w) : -1;
  });
  const zeile2 = $derived.by(() => {
    if (ende) return grund(ende);
    if (partie.online) {
      if (partie.zugFehler) return t('online.zugFehler', sperreText(partie.zugFehler as never));
      if (partie.menschDran) return hinweis || ' ';
      const sp = partie.online.sperre;
      return sp && sp !== 'nicht-am-zug' ? sperreText(sp) : ' ';
    }
    return partie.denkt ? ' ' : hinweis || ' ';
  });

  // Aufgeben braucht einen zweiten Tipp (kein versehentlicher Verlust); der Knopf behält Platz und Breite.
  let sicher = $state(false), sicherUhr: ReturnType<typeof setTimeout> | undefined;
  function aufgeben() {
    if (!sicher) { sicher = true; clearTimeout(sicherUhr); sicherUhr = setTimeout(() => (sicher = false), 3000); return; }
    clearTimeout(sicherUhr); sicher = false; partie.aufgeben();
  }
  $effect(() => () => clearTimeout(sicherUhr));
</script>

{#if raumTag}
  {#if raumFehlt}
    <div class="karte mitte"><p>{t('online.fehlt')}</p><a class="knopf" href={`#/spiel/${partie.id}`}>{t('online.zuRaeumen')}</a></div>
  {:else if !lage}
    <p class="leise mitte">{t('online.laedt')}</p>
  {:else if lage.phase === 'laedt' || lage.phase === 'lobby' || lobbyZeigen}
    <Lobby {lage} {link} nochmal={lage.phase === 'vorbei'} zumSpiel={lage.phase === 'laeuft' || lage.phase === 'vorbei' ? () => (lobbyZeigen = false) : undefined}
      bereit={(b) => void partie.onlineBereit(b)} starten={() => void partie.onlineStarten()} verlassen={onlineVerlassen} erneut={() => partie.onlineWecken()} />
  {:else}
    <div class="spiel">
      <Verbindung netz={lage.netz} abgeglichen={lage.stand.abgeglichen} erneut={() => partie.onlineWecken()} />
      <div class="status" aria-live="polite">
        <p class="z1">
          <svg class="punkt" viewBox="0 0 20 20" aria-hidden="true" style:opacity={amZug >= 0 ? 1 : 0}>
            <circle cx="10" cy="10" r="9" fill={amZug === 1 ? 'var(--stein2)' : 'var(--stein1)'} />
            {#if amZug === 1}<circle cx="10" cy="10" r="5" fill="none" stroke="var(--grund)" stroke-width="1.6" />{/if}
          </svg>
          <span>{zeile1}</span>
        </p>
        <p class="z2 leise">{zeile2}</p>
      </div>
      <div class="flaeche">{@render brett()}</div>
      <div class="leiste">
        <button class="knopf leise" onclick={() => (lobbyZeigen = true)}>{t('lobby.titel')}</button>
        {#if ende}
          <button class="knopf" disabled={!lage.kannStarten} onclick={() => void partie.onlineStarten()}>{t('lobby.nochmal')}</button>
        {:else}
          <button class="knopf leise" onclick={onlineVerlassen}>{sicherVerlassen ? t('lobby.verlassenSicher') : t('lobby.verlassen')}</button>
        {/if}
        <span class="stufe leise">{t('vorschalt.online')}</span>
      </div>
    </div>
  {/if}
{:else if !partie.modus || !partie.kette || !partie.zustand}
  {#if partie.geladen}
    <Vorschalt spielen={los} spielenText={gegen === 'online' ? onlineKnopf || undefined : undefined}>
      {#snippet optionen()}
        <Wahl titel={t('vorschalt.mitspielen')} werte={[{ wert: 'computer' as const, text: t('vorschalt.computer') }, { wert: 'zuzweit' as const, text: t('vorschalt.einGeraet') }, { wert: 'online' as const, text: t('vorschalt.online') }]} bind:wert={gegen} merke={`wahl/${partie.id}-gegen`} />
        {#if gegen === 'online'}
          <OnlineWahl bind:this={onlineWahl} spielId={partie.id} bind:knopfText={onlineKnopf} bind:arbeitet={onlineArbeitet} />
        {/if}
        <!-- Stärke und „Wer beginnt“ gelten nur gegen den Computer; beim Umschalten bleibt ihr Platz (nichts springt). -->
        <div class="optionen" class:aus={gegen !== 'computer'} class:weg={gegen === 'online'} inert={gegen !== 'computer'}>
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
      {#snippet zusatz()}
        <RangBlock spiel={partie.id} klasse={varianten ? klasseVon(varianten, satz) : KLASSE_STANDARD} />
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
  .optionen.weg { display: none; }
  .mitte { text-align: center; margin-top: var(--a6); display: grid; gap: var(--a3); justify-items: center; }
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
