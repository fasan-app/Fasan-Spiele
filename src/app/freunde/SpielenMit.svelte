<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – „Spielen“ mit einem Freund (#/freunde/spielen/<Schlüssel>): online spielbare Spiele wählen; es entsteht ein Raum, der
     Freund bekommt eine verschlüsselte Einladung, man selbst landet sofort in der Lobby. -->
<script lang="ts">
  import VollbildKnopf from '../../ui/VollbildKnopf.svelte';
  import { t, type Schluessel } from '../../texte';
  import { SPIELE } from '../../spiele/katalog';
  import Miniatur from '../../ui/Miniatur.svelte';
  import { raumErstellen } from '../netz/netz.svelte';
  import { freunde, dienst } from './freunde.svelte';

  let { pub }: { pub: string } = $props();
  const f = $derived(freunde.ansicht?.freunde.find((x) => x.pub === pub));
  const spiele = SPIELE.filter((s) => s.online);
  let arbeitet = $state(''), fehler = $state('');

  async function los(id: string) {
    if (arbeitet) return;
    arbeitet = id; fehler = '';
    try {
      const raum = await raumErstellen(id);
      const r = await (await dienst()).einladen(pub, raum.link);
      if (!r.ok) { fehler = t(`freunde.fehler.${r.grund}` as Schluessel); return; }
      location.hash = `#/online/${raum.tag}`;
    } catch { fehler = t('freunde.spielen.fehler'); } finally { arbeitet = ''; }
  }
</script>

<main>
  <header>
    <a class="knopf leise klein" href="#/freunde">‹ {t('freunde.chat.zurueck')}</a>
    <h1>{t('freunde.spielen.titel', f?.name || t('freunde.ohneName'))}</h1>
    <VollbildKnopf />
  </header>
  <p class="leise">{t('freunde.spielen.text')}</p>
  {#if spiele.length === 0}
    <p>{t('freunde.spielen.keine')}</p>
  {:else}
    <ul>
      {#each spiele as s (s.id)}
        <li>
          <button class="spiel" disabled={!!arbeitet} onclick={() => los(s.id)}>
            <Miniatur spiel={s} groesse={40} />
            <span class="text"><b>{s.name}</b><span class="leise klein">{arbeitet === s.id ? t('freunde.spielen.laeuft') : s.kurz}</span></span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
  <p class="fehler klein" role="status">{fehler || ' '}</p>
</main>

<style>
  main { max-width: 720px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); display: grid; gap: var(--a3); align-content: start; }
  header { display: flex; align-items: center; gap: var(--a3); }
  h1 { font-size: 20px; margin: 0; flex: 1; overflow-wrap: anywhere; }
  p { margin: 0; line-height: 1.45; }
  .klein { font-size: 14px; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--a2); }
  .spiel { display: flex; align-items: center; gap: var(--a3); width: 100%; min-height: 56px; padding: var(--a2) var(--a3); border: 0; border-radius: var(--r2); background: var(--flaeche); color: var(--text); font: inherit; text-align: left; cursor: pointer; box-shadow: 0 1px 2px rgb(0 0 0 / .06); }
  .spiel:active { background: var(--flaeche2); }
  .text { display: grid; min-width: 0; }
  .fehler { color: var(--schlecht); min-height: 20px; }
</style>
