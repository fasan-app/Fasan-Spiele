<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Startseite nach Entwurf A: „Was spielen wir?“, Spiele als Kacheln nach Art, Einstellungen oben rechts. -->
<script lang="ts">
  import { SPIELE, KATEGORIEN, type Kategorie } from '../spiele/katalog';
  import Kachel from '../ui/Kachel.svelte';
  import { lesen, nurFluechtig } from '../kern/speicher';
  import { version, jetztWechseln } from './version.svelte';

  const gruppen = (Object.keys(KATEGORIEN) as Kategorie[])
    .map((k) => ({ k, name: KATEGORIEN[k], spiele: SPIELE.filter((s) => s.kategorie === k) }))
    .filter((g) => g.spiele.length);

  // Weiterspielen: laufende Partien, die über Neuladen erhalten bleiben
  let offen: { id: string; name: string; text: string }[] = $state([]);
  void (async () => {
    const v = await lesen<{ modus: { art: string; stufe?: number } }>('partie/vier/lokal');
    if (v) offen.push({ id: 'vier', name: 'Vier in einer Reihe', text: v.modus.art === 'computer' ? `gegen den Computer, Stufe ${v.modus.stufe}` : 'zu zweit' });
    const z = await lesen<{ vorbei: boolean; punkte: number }>('partie/2048');
    if (z && !z.vorbei && z.punkte > 0) offen.push({ id: 'z2048', name: '2048', text: `${z.punkte} Punkte` });
  })();
</script>

<main>
  <header>
    <h1>Fasan Spiele</h1>
    <nav class="oben">
      <a class="knopf leise klein" href="#/statistik">Statistik</a>
      <a class="knopf leise klein" href="#/einstellungen" aria-label="Einstellungen">Stil</a>
    </nav>
  </header>
  <p class="leise frage">Was spielen wir?</p>
  {#if version.neu}
    <p class="karte hinweis neu">Eine neue Version ist bereit. <button class="knopf klein" onclick={jetztWechseln}>Jetzt neu laden</button></p>
  {/if}
  {#if nurFluechtig}
    <p class="karte hinweis">Dieser Browser speichert gerade nichts dauerhaft. Ergebnisse gehen beim Schließen verloren.</p>
  {/if}
  {#if offen.length}
    <section aria-labelledby="g-weiter">
      <h2 id="g-weiter">Weiterspielen</h2>
      <div class="weiter">
        {#each offen as o (o.id)}<a class="karte weiterkarte" href="#/spiel/{o.id}"><strong>{o.name}</strong><span class="leise">{o.text}</span><span class="knopf klein">Weiter</span></a>{/each}
      </div>
    </section>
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
  .oben { display: flex; gap: var(--a2); }
  h1 { font-size: 28px; margin: 0; letter-spacing: -0.01em; }
  .frage { margin: var(--a1) 0 var(--a4); font-size: 18px; }
  h2 { font-size: 15px; font-weight: 600; color: var(--leise); text-transform: uppercase; letter-spacing: 0.06em; margin: var(--a5) 0 var(--a2); }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--a3); grid-template-columns: repeat(auto-fill, minmax(156px, 1fr)); }
  .hinweis { margin: 0 0 var(--a3); }
  .weiter { display: grid; gap: var(--a3); grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
  .weiterkarte { display: grid; grid-template-columns: 1fr auto; grid-template-rows: auto auto; align-items: center; column-gap: var(--a3);
    text-decoration: none; color: var(--text); min-height: 72px; }
  .weiterkarte .knopf { grid-row: 1 / 3; grid-column: 2; }
  .neu { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); flex-wrap: wrap; }
</style>
