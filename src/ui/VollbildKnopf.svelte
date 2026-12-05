<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Vollbild an/aus, auf jeder Seite gleich (Nutzer 05.12.: „muss auf allen Seiten gehen“).
     Nur wo der Browser es kann (Android, PC, iPad; nicht iPhone). Der Zustand folgt dem Browser (auch Zurück-Geste beendet Vollbild). -->
<script lang="ts">
  import { t } from '../texte';
  let { klasse = 'knopf leise klein symbol' }: { klasse?: string } = $props();
  const moeglich = typeof document !== 'undefined' && document.fullscreenEnabled === true;
  let an = $state(typeof document !== 'undefined' && !!document.fullscreenElement);
  $effect(() => {
    const f = () => (an = !!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  });
  async function umschalten() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch { /* abgelehnt: nichts tun */ }
  }
</script>

{#if moeglich}
  <button class={klasse} onclick={umschalten} aria-label={t(an ? 'app.vollbildAus' : 'app.vollbild')} title={t(an ? 'app.vollbildAus' : 'app.vollbild')}>
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      {#if an}<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />{:else}<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />{/if}
    </svg>
  </button>
{/if}
