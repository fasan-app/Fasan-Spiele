<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Verbindungsstatus, kurz und ruhig: eine Zeile fester Höhe (nichts springt), Zeichen plus Wort (nie Farbe allein),
     kein Blinken. „Keine Verbindung“ erscheint erst nach einer kurzen Frist (netz/sicht.ts), damit ein Wackler nicht flackert. -->
<script lang="ts">
  import { t } from '../../texte';
  import type { NetzLage } from '../../netz/sicht';
  let { netz, abgeglichen, erneut }: { netz: NetzLage; abgeglichen: boolean; erneut: () => void } = $props();
  const text = $derived(netz === 'offline' ? t('netz.status.offline') : netz === 'verbinde' ? t('netz.status.verbinde') : abgeglichen ? t('netz.status.verbunden') : t('netz.status.laedt'));
</script>

<div class="status" class:offline={netz === 'offline'} role="status" data-netz={netz}>
  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
    {#if netz === 'verbunden'}<circle cx="6" cy="6" r="5" fill="currentColor" />
    {:else if netz === 'verbinde'}<circle cx="6" cy="6" r="4" fill="none" stroke="currentColor" stroke-width="2" />
    {:else}<path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" />{/if}
  </svg>
  <span class="text">{text}</span>
  {#if netz === 'offline'}<button class="erneut" onclick={erneut}>{t('netz.status.erneut')}</button>{/if}
</div>

<style>
  .status { display: flex; align-items: center; gap: var(--a2); min-height: 28px; font-size: 14px; color: var(--leise); }
  .status svg { flex: none; }
  .text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .offline { color: var(--text); }
  .offline svg { color: var(--schlecht); }
  .erneut { flex: none; min-height: 36px; padding: 0 var(--a3); background: none; border: 1px solid var(--akzent); border-radius: 999px; color: var(--akzent); font-weight: 600; cursor: pointer; }
</style>
