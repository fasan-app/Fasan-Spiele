<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Startseite nach Entwurf A: „Was spielen wir?“, Spiele als Kacheln nach Art, Einstellungen oben rechts. -->
<script lang="ts">
  import { SPIELE, KATEGORIEN, type Kategorie } from '../spiele/katalog';
  import Kachel from '../ui/Kachel.svelte';
  import { nurFluechtig } from '../kern/speicher';
  import { version, jetztWechseln } from './version.svelte';

  const gruppen = (Object.keys(KATEGORIEN) as Kategorie[])
    .map((k) => ({ k, name: KATEGORIEN[k], spiele: SPIELE.filter((s) => s.kategorie === k) }))
    .filter((g) => g.spiele.length);
</script>

<main>
  <header>
    <h1>Fasan Spiele</h1>
    <a class="knopf leise klein" href="#/einstellungen" aria-label="Einstellungen">Stil</a>
  </header>
  <p class="leise frage">Was spielen wir?</p>
  {#if version.neu}
    <p class="karte hinweis neu">Eine neue Version ist bereit. <button class="knopf klein" onclick={jetztWechseln}>Jetzt neu laden</button></p>
  {/if}
  {#if nurFluechtig}
    <p class="karte hinweis">Dieser Browser speichert gerade nichts dauerhaft. Ergebnisse gehen beim Schließen verloren.</p>
  {/if}
  {#each gruppen as g (g.k)}
    <section aria-labelledby="g-{g.k}">
      <h2 id="g-{g.k}">{g.name}</h2>
      <ul>
        {#each g.spiele as s (s.id)}<li><Kachel spiel={s} /></li>{/each}
      </ul>
    </section>
  {/each}
</main>

<style>
  main { max-width: 1200px; margin: 0 auto; padding: var(--a4) var(--a4) var(--a7); }
  header { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); padding-top: var(--a2); }
  h1 { font-size: 28px; margin: 0; letter-spacing: -0.01em; }
  .frage { margin: var(--a1) 0 var(--a4); font-size: 18px; }
  h2 { font-size: 15px; font-weight: 600; color: var(--leise); text-transform: uppercase; letter-spacing: 0.06em; margin: var(--a5) 0 var(--a2); }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--a3); grid-template-columns: repeat(auto-fill, minmax(156px, 1fr)); }
  .hinweis { margin: 0 0 var(--a3); }
  .neu { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); flex-wrap: wrap; }
</style>
