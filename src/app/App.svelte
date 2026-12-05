<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Rahmen: Wege über den Teil nach „#“ (#/, #/spiel/<id>, #/sammlung/<name>, #/suche, #/freunde, #/ranglisten, #/statistik, #/einstellungen). Zurück im Browser funktioniert. -->
<script lang="ts">
  import Start from './Start.svelte';
  import Einstellungen from './Einstellungen.svelte';
  import SpielRahmen from './SpielRahmen.svelte';
  import Statistik from './Statistik.svelte';
  import Sammlung from './Sammlung.svelte';
  import Suche from './Suche.svelte';
  import Bald from './Bald.svelte';
  import Hauptrahmen from './Hauptrahmen.svelte';
  import MaterialDefs from '../ui/MaterialDefs.svelte';
  import { REGALE, titelVon, type Sammlung as SammlungName } from './sammlungen';
  import { t } from '../texte';
  import { finde } from '../spiele/katalog';
  import { flushSync } from 'svelte';
  import { wechsel } from '../ui/effekte';
  import { onMount } from 'svelte';
  import { freundeAktiv } from './freunde/plakette.svelte';

  // Gibt es schon Freunde, Anfragen oder Sperren, läuft der Dienst im Hintergrund (Reiter-Plakette); erst nach dem ersten Zeichnen.
  onMount(() => {
    if (!freundeAktiv()) return;
    const los = () => void import('./freunde/freunde.svelte').then((m) => m.bereit());
    if ('requestIdleCallback' in window) requestIdleCallback(los, { timeout: 4000 }); else setTimeout(los, 1500);
  });
  const HEX = /^[0-9a-f]{64}$/;

  let weg = $state(location.hash.slice(1) || '/');
  $effect(() => {
    // Innerhalb der Hauptbereiche (Kopf und Reiter bleiben) wechselt der Inhalt sofort: jede Überblendung zeigte hier kurz
    // den neuen Titel über altem Inhalt (falsches Zwischenbild). Zu und von Spielen blendet die ganze Seite nacheinander aus und ein.
    const haupt = (w: string) => !w.startsWith('/spiel/') && !w.startsWith('/online/') && !w.startsWith('/raum/') && w !== '/statistik' && w !== '/einstellungen' && w !== '/profil' && !w.startsWith('/freunde/') && !w.startsWith('/freund/');
    const neu = () => {
      const ziel = location.hash.slice(1) || '/';
      const setzen = () => { flushSync(() => { weg = ziel; }); window.scrollTo(0, 0); };
      if (haupt(weg) && haupt(ziel)) setzen(); else wechsel(setzen);
    };
    addEventListener('hashchange', neu);
    return () => removeEventListener('hashchange', neu);
  });
  const spielId = $derived(weg.startsWith('/spiel/') ? weg.slice(7) : null);
  const spiel = $derived(spielId ? finde(spielId) : undefined);
  const sammlung = $derived.by(() => { const n = weg.startsWith('/sammlung/') ? weg.slice(10) : ''; return n === 'alle' || (REGALE as string[]).includes(n) ? (n as SammlungName) : null; });
</script>

<MaterialDefs />

{#if spiel}
  {#key spiel.id}<SpielRahmen {spiel} />{/key}
{:else if weg.startsWith('/online/')}
  <!-- Online-Wege laden ihren Code erst bei Gebrauch (Konto, Schlüssel, Relays): der Start der Sammlung bleibt klein -->
  {#await import('./netz/OnlineSeite.svelte') then m}{#key weg}<m.default tag={weg.slice(8)} />{/key}{/await}
{:else if weg.startsWith('/raum/')}
  {#await import('./netz/Beitreten.svelte') then m}{#key weg}<m.default code={weg.slice(6)} />{/key}{/await}
{:else if weg.startsWith('/freund/')}
  {#await import('./freunde/FreundHinzu.svelte') then m}{#key weg}<m.default code={weg.slice(8)} />{/key}{/await}
{:else if weg === '/freunde/block'}
  {#await Promise.all([import('./freunde/Blockliste.svelte'), import('./freunde/freunde.svelte').then((f) => f.bereit())]) then [m]}<m.default />{/await}
{:else if weg.startsWith('/freunde/chat/') && HEX.test(weg.slice(14))}
  {#await Promise.all([import('./freunde/Chat.svelte'), import('./freunde/freunde.svelte').then((f) => f.bereit())]) then [m]}{#key weg}<m.default pub={weg.slice(14)} />{/key}{/await}
{:else if weg.startsWith('/freunde/spielen/') && HEX.test(weg.slice(17))}
  {#await Promise.all([import('./freunde/SpielenMit.svelte'), import('./freunde/freunde.svelte').then((f) => f.bereit())]) then [m]}{#key weg}<m.default pub={weg.slice(17)} />{/key}{/await}
{:else if weg === '/profil'}
  {#await import('./netz/Profil.svelte') then m}<m.default />{/await}
{:else if weg === '/statistik'}
  <Statistik />
{:else if weg === '/einstellungen'}
  <Einstellungen />
{:else}
  <!-- Ein Rahmen für alle Hauptbereiche: Kopf und Reiter bleiben stehen, nur der Inhalt wechselt (nichts flackert neu auf). -->
  <Hauptrahmen bereich={weg === '/freunde' ? 'freunde' : weg.startsWith('/ranglisten') ? 'ranglisten' : 'spiele'}
    titel={sammlung ? titelVon(sammlung) : weg === '/suche' ? t('nav.suchen') : weg === '/freunde' ? t('freunde.titel') : weg.startsWith('/ranglisten') ? t('rang.titel') : t('start.titel')}>
    {#if sammlung}
      {#key sammlung}<Sammlung name={sammlung} />{/key}
    {:else if weg === '/suche'}
      <Suche />
    {:else if weg === '/freunde'}
      {#await Promise.all([import('./freunde/FreundeSeite.svelte'), import('./freunde/freunde.svelte').then((f) => f.bereit())]) then [m]}<m.default />{/await}
    {:else if weg.startsWith('/ranglisten')}
      <!-- Ranglisten laden ihren Code erst bei Gebrauch (Konto, Relays); Spiel und Regelsatz kommen aus dem Weg -->
      {#await import('./Rangliste.svelte') then m}{#key weg}<m.default eingebettet spiel={weg.split('/')[2]} klasse={weg.split('/')[3] ?? ''} />{/key}{/await}
    {:else}
      <Start />
    {/if}
  </Hauptrahmen>
{/if}
