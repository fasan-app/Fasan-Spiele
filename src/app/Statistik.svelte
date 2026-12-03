<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Deine Statistik: Trainings (Vortest, zuletzt, bestes, Veränderung auf diesem Gerät), Rätsel-Rekorde, Brettspiele.
     Alles liegt nur auf diesem Gerät. -->
<script lang="ts">
  import { finde } from '../spiele/katalog';
  import { lesen, schluessel } from '../kern/speicher';
  import { bilanz, geraetKennung, type Bilanz, type Ergebnis } from '../kern/messung';
  import type { Rekord } from '../kern/rekorde';
  import { zeitText } from '../kern/rekorde';

  interface Zeile { name: string; b: Bilanz; einheit: string; nachkomma: number }
  let trainings: Zeile[] = $state([]), raetsel: { name: string; r: Rekord }[] = $state([]), punkte: { name: string; wert: number }[] = $state([]);
  let vier: Record<string, [number, number, number]> = $state({}), atem = $state(0), geladen = $state(false);

  void (async () => {
    const g = await geraetKennung();
    for (const k of await schluessel('ergebnisse/')) {
      const l = (await lesen<Ergebnis[]>(k)) ?? [];
      const e = l[l.length - 1];
      if (!e) continue;
      const id = k.slice(11), basis = finde(id.replace(/-\d$/, ''));
      const einheit = e.einheit ?? '', nachkomma = einheit === 's' ? 1 : 0;
      trainings.push({ name: (basis?.name ?? id) + (id.startsWith('morse-') ? ` (Stufe ${Number(id.slice(6)) + 1})` : ''),
        b: bilanz(l, g, { einheit, besser: e.besser ?? 'kleiner' }), einheit, nachkomma });
    }
    for (const k of await schluessel('rekord/')) {
      const v = await lesen<Rekord | number>(k), id = k.slice(7), s = finde(id.replace(/^minen-.*/, 'minen'));
      if (typeof v === 'number') punkte.push({ name: s?.name ?? id, wert: v });
      else if (v) raetsel.push({ name: (s?.name ?? id) + (id.startsWith('minen-') ? ` (${id.slice(6)})` : ''), r: v });
    }
    vier = (await lesen<typeof vier>('bilanz/vier')) ?? {};
    atem = ((await lesen<{ min: number }[]>('atem/sitzungen')) ?? []).reduce((a, x) => a + x.min, 0);
    geladen = true;
  })();
  const f = (v: number | null, z: Zeile) => (v === null ? '–' : `${v.toFixed(z.nachkomma)} ${z.einheit}`);
</script>

<main>
  <header><a class="knopf leise klein" href="#/">‹ Zurück</a><h1>Deine Statistik</h1></header>
  {#if geladen && !trainings.length && !raetsel.length && !punkte.length && !Object.keys(vier).length && !atem}
    <p class="karte">Noch nichts gespielt. Deine Ergebnisse erscheinen hier, sobald du loslegst.</p>
  {/if}
  {#if trainings.length}
    <section class="karte">
      <h2>Training</h2>
      <table>
        <thead><tr><th>Spiel</th><th>Vortest</th><th>Zuletzt</th><th>Bestes</th><th>Veränderung</th></tr></thead>
        <tbody>
          {#each trainings as z (z.name)}
            <tr><td>{z.name}</td><td class="zahl">{f(z.b.vorher, z)}</td><td class="zahl">{f(z.b.nachher, z)}</td><td class="zahl">{f(z.b.bestes, z)}</td>
              <td class="zahl" class:gut={z.b.besser === true} class:schlecht={z.b.besser === false}>{z.b.aenderung === null ? '–' : `${z.b.aenderung > 0 ? '+' : ''}${z.b.aenderung.toFixed(0)} %`}</td></tr>
          {/each}
        </tbody>
      </table>
      <p class="leise klein">Verbesserung gilt für genau diese Aufgaben und dieses Gerät.</p>
    </section>
  {/if}
  {#if raetsel.length || punkte.length}
    <section class="karte">
      <h2>Rätsel</h2>
      <ul>
        {#each raetsel as x (x.name)}<li><span>{x.name}</span><span class="zahl leise">{x.r.geloest} gelöst{x.r.besteZuege !== null ? ` · ${x.r.besteZuege} Züge` : ''}{x.r.besteZeit !== null ? ` · ${zeitText(x.r.besteZeit)}` : ''}</span></li>{/each}
        {#each punkte as x (x.name)}<li><span>{x.name}</span><span class="zahl leise">Bestwert {x.wert}</span></li>{/each}
      </ul>
    </section>
  {/if}
  {#if Object.keys(vier).length}
    <section class="karte">
      <h2>Vier in einer Reihe gegen den Computer</h2>
      <ul>{#each Object.entries(vier) as [s, [g, u, v]] (s)}<li><span>Stufe {s}</span><span class="zahl leise">{g} gewonnen · {v} verloren{u ? ` · ${u} remis` : ''}</span></li>{/each}</ul>
    </section>
  {/if}
  {#if atem}<section class="karte"><h2>Atem-Kreis</h2><p>{atem} Minuten geatmet.</p></section>{/if}
</main>

<style>
  main { max-width: 820px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); display: flex; flex-direction: column; gap: var(--a4); }
  header { display: flex; align-items: center; gap: var(--a3); }
  h1 { font-size: 20px; margin: 0; } h2 { font-size: 16px; margin: 0 0 var(--a3); }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { text-align: left; padding: 6px 8px 6px 0; border-bottom: 1px solid var(--linie); white-space: nowrap; }
  td:first-child { white-space: normal; }
  th { color: var(--leise); font-weight: 600; }
  section { overflow-x: auto; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; justify-content: space-between; gap: var(--a3); padding: 8px 0; border-bottom: 1px solid var(--linie); }
  .gut { color: var(--gut); } .schlecht { color: var(--schlecht); }
  .klein { font-size: 13px; margin: var(--a2) 0 0; } p { margin: 0; }
</style>
