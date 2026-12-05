<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – die 12 Wörter des Profils: nummeriert, mit Hinweis zur Sicherung und „Kopieren“. Die Wörter sind der Schlüssel
     (NIP-06, verträglich mit Fasan Split). Sie stehen nur hier auf dem Bildschirm, nie in Logs, Tests oder Dokumentation. -->
<script lang="ts">
  import { t } from '../../texte';
  let { woerter, fertig }: { woerter: string; fertig?: () => void } = $props();
  const liste = $derived(woerter.split(' '));
  let kopiert = $state(false), kopierFehler = $state(false);
  async function kopieren() {
    kopierFehler = false;
    try { await navigator.clipboard.writeText(woerter); kopiert = true; setTimeout(() => (kopiert = false), 2500); } catch { kopierFehler = true; }
  }
</script>

<section class="woerter" aria-labelledby="w-titel">
  <h2 id="w-titel">{t('profil.woerterTitel')}</h2>
  <p class="hinweis">{t('profil.woerterHinweis')}</p>
  <ol data-geheim>{#each liste as w, i (i)}<li><span class="nr" aria-hidden="true">{i + 1}</span>{w}</li>{/each}</ol>
  <div class="reihe">
    <button class="knopf leise" onclick={kopieren}>{kopiert ? t('profil.kopiert') : t('profil.kopieren')}</button>
    {#if fertig}<button class="knopf" onclick={fertig}>{t('profil.notiert')}</button>{/if}
  </div>
  {#if kopierFehler}<p class="leise klein" role="status">{t('lobby.kopierFehler')}</p>{/if}
</section>

<style>
  .woerter { display: grid; gap: var(--a3); }
  h2 { font-size: 17px; margin: 0; }
  .hinweis { margin: 0; font-size: 15px; line-height: 1.45; padding: var(--a3); border-radius: var(--r2); background: var(--flaeche2); border-left: 4px solid var(--akzent); }
  ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--a2); }
  li { background: var(--flaeche2); border-radius: var(--r1); padding: var(--a2); font-size: 16px; font-weight: 600; display: flex; gap: var(--a2); align-items: baseline; overflow-wrap: anywhere; user-select: all; }
  .nr { font-size: 14px; color: var(--leise); font-weight: 400; min-width: 1.2em; font-variant-numeric: tabular-nums; }
  .reihe { display: flex; gap: var(--a2); flex-wrap: wrap; }
  .reihe .knopf:last-child { flex: 1; }
  .klein { font-size: 14px; margin: 0; }
</style>
