<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Startseite nach Entwurf V3 „Liste“ (freigegeben 04.12., ohne Suche): Favoriten, zuletzt gespielt, alle Spiele
     in eigener Reihenfolge. Jede Zeile zeigt eine Miniatur des Spiels. „Bearbeiten“ ordnet per Ziehen oder Pfeilen. -->
<script lang="ts">
  import { SPIELE, KATEGORIEN, type Kategorie, type SpielEintrag } from '../spiele/katalog';
  import { MINI } from '../spiele/miniaturen';
  import Miniatur from '../ui/Miniatur.svelte';
  import { lesen, schreiben, nurFluechtig } from '../kern/speicher';
  import { version, jetztWechseln, aufUpdatesPruefen, VERSION_TEXT } from './version.svelte';
  import { melde } from '../ui/rueckmeldung';
  import { t, tn } from '../texte';

  type Filter = 'alle' | 'allein' | 'zuzweit' | 'kurz' | Kategorie;
  type Sortierung = 'eigene' | 'name' | 'zuletzt';
  const FILTER = $derived<[Filter, string][]>([['alle', t('start.filter.alle')], ['allein', t('start.filter.allein')], ['zuzweit', t('start.filter.zuzweit')], ['kurz', t('start.filter.kurz')],
    ...(Object.entries(KATEGORIEN) as [Kategorie, string][])]);
  const SORTIERUNG = $derived<[Sortierung, string][]>([['eigene', t('start.sort.eigene')], ['name', t('start.sort.name')], ['zuletzt', t('start.sort.zuletzt')]]);

  let favoriten: string[] = $state([]);
  let reihenfolge: string[] = $state(SPIELE.map((s) => s.id));
  let zuletzt: Record<string, number> = $state({});
  let filter: Filter = $state('alle');
  let sortierung: Sortierung = $state('eigene');
  let bearbeiten = $state(false);
  let offen: { id: string; text: string }[] = $state([]);

  void (async () => {
    favoriten = (await lesen<string[]>('favoriten')) ?? [];
    const r = (await lesen<string[]>('reihenfolge')) ?? [];
    // neue Spiele hinten anfügen, entfernte vergessen
    reihenfolge = [...r.filter((id) => SPIELE.some((s) => s.id === id)), ...SPIELE.map((s) => s.id).filter((id) => !r.includes(id))];
    zuletzt = (await lesen<Record<string, number>>('zuletzt')) ?? {};
    sortierung = (await lesen<Sortierung>('start/sortierung')) ?? 'eigene';
    const v = await lesen<{ modus: { art: string; stufe?: number } }>('partie/vier/lokal');
    if (v) offen.push({ id: 'vier', text: v.modus.art === 'computer' ? t('start.offen.computer', v.modus.stufe ?? 1) : t('start.offen.zuzweit') });
    const z = await lesen<{ vorbei: boolean; punkte: number }>('partie/2048');
    if (z && !z.vorbei && z.punkte > 0) offen.push({ id: 'z2048', text: tn('allg.punkte', z.punkte) });
  })();

  const spielVon = (id: string) => SPIELE.find((s) => s.id === id)!;
  const passt = (s: SpielEintrag) => filter === 'alle' ? true : filter === 'allein' ? s.spieler.startsWith('1')
    : filter === 'zuzweit' ? /2/.test(s.spieler) : filter === 'kurz' ? (MINI[s.id]?.min ?? 5) <= 3 : s.kategorie === filter;
  const alle = $derived.by(() => {
    const liste = reihenfolge.map(spielVon).filter(passt);
    if (sortierung === 'name') return [...liste].sort((a, b) => a.name.localeCompare(b.name));
    if (sortierung === 'zuletzt') return [...liste].sort((a, b) => (zuletzt[b.id] ?? 0) - (zuletzt[a.id] ?? 0));
    return liste;
  });
  const favs = $derived(reihenfolge.filter((id) => favoriten.includes(id)).map(spielVon).filter(passt));
  const kuerzlich = $derived(Object.entries(zuletzt).sort((a, b) => b[1] - a[1]).map(([id]) => SPIELE.find((s) => s.id === id))
    .filter((s): s is SpielEintrag => !!s && !favoriten.includes(s.id)).filter(passt).slice(0, 3));

  async function stern(id: string) {
    favoriten = favoriten.includes(id) ? favoriten.filter((f) => f !== id) : [...favoriten, id];
    melde('tick');
    await schreiben('favoriten', favoriten);
  }
  async function sortiere(s: Sortierung) { sortierung = s; sortMenue = false; await schreiben('start/sortierung', s); }
  async function verschiebe(id: string, um: number) {
    const i = reihenfolge.indexOf(id), j = i + um;
    if (j < 0 || j >= reihenfolge.length) return;
    const r = [...reihenfolge]; r.splice(i, 1); r.splice(j, 0, id); reihenfolge = r;
    await schreiben('reihenfolge', reihenfolge);
  }
  // Ziehen am Griff: die Zeile unter dem Finger bestimmt den neuen Platz.
  let gezogen: string | null = $state(null);
  let liste: HTMLUListElement | undefined = $state();
  function ziehStart(e: PointerEvent, id: string) {
    gezogen = id; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); melde('tick');
  }
  function ziehen(e: PointerEvent) {
    if (!gezogen || !liste) return;
    const zeilen = [...liste.querySelectorAll<HTMLElement>('li[data-id]')];
    const ziel = zeilen.find((z) => { const r = z.getBoundingClientRect(); return e.clientY >= r.top && e.clientY < r.bottom; });
    const zielId = ziel?.dataset.id;
    if (zielId && zielId !== gezogen) {
      const r = [...reihenfolge]; r.splice(r.indexOf(gezogen), 1); r.splice(r.indexOf(zielId) + (reihenfolge.indexOf(zielId) > reihenfolge.indexOf(gezogen) ? 1 : 0), 0, gezogen); reihenfolge = r;
    }
  }
  async function ziehEnde() { if (gezogen) { gezogen = null; await schreiben('reihenfolge', reihenfolge); } }

  let sortMenue = $state(false);
  const relativ = (zeitpunkt: number) => {
    const m = Math.round((Date.now() - zeitpunkt) / 60000);
    if (m < 2) return t('zeit.geradeEben'); if (m < 60) return t('zeit.vorMin', m);
    const h = Math.round(m / 60); if (h < 24) return t('zeit.vorStd', h);
    const d = Math.round(h / 24); return d === 1 ? t('zeit.gestern') : t('zeit.vorTagen', d);
  };
  const meta = (s: SpielEintrag) => `${KATEGORIEN[s.kategorie]} · ${s.spieler === '1' ? t('start.allein') : s.spieler === '2' ? t('start.zuzweit') : s.spieler} · ${t('zeit.minuten', MINI[s.id]?.min ?? 5)}`;
</script>

{#snippet zeile(s: SpielEintrag, unter: string, griff = false)}
  <li data-id={griff ? s.id : undefined} class:gezogen={gezogen === s.id}>
    <a href="#/spiel/{s.id}" class="ziel" tabindex={bearbeiten && griff ? -1 : 0}>
      <Miniatur spiel={s} />
      <span class="text"><span class="name">{s.name}</span><span class="unter">{unter}</span></span>
    </a>
    {#if bearbeiten && griff}
      <button class="klein-knopf" onclick={() => verschiebe(s.id, -1)} aria-label={t('start.nachOben', s.name)}>↑</button>
      <button class="klein-knopf" onclick={() => verschiebe(s.id, 1)} aria-label={t('start.nachUnten', s.name)}>↓</button>
      <span class="griff" role="presentation" onpointerdown={(e) => ziehStart(e, s.id)} onpointermove={ziehen} onpointerup={ziehEnde} onpointercancel={ziehEnde}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      </span>
    {:else}
      <button class="stern" class:an={favoriten.includes(s.id)} onclick={() => stern(s.id)} aria-pressed={favoriten.includes(s.id)}
        aria-label={t(favoriten.includes(s.id) ? 'start.favWeg' : 'start.favDazu', s.name)}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" stroke-linejoin="round" stroke-width="1.6"/></svg>
      </button>
    {/if}
  </li>
{/snippet}

<main>
  <header>
    <a class="leiste" href="#/statistik">{t('start.statistik')}</a>
    <span class="rechts">
      <button class="leiste" onclick={() => (bearbeiten = !bearbeiten)}>{bearbeiten ? t('allg.fertig') : t('start.bearbeiten')}</button>
      <a class="zahnrad" href="#/einstellungen" aria-label={t('einst.titel')}>
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="8.2" stroke-width="3.4" stroke-dasharray="3.2 3.24"/><circle cx="12" cy="12" r="6.2" stroke-width="2.2"/><circle cx="12" cy="12" r="2.4" stroke-width="2"/></svg>
      </a>
    </span>
  </header>
  <h1>{t('start.titel')}</h1>

  {#if version.neu}
    <p class="karte hinweis neu">{t('version.neu')} <button class="knopf klein" onclick={jetztWechseln}>{t('version.neuLaden')}</button></p>
  {/if}
  {#if nurFluechtig}
    <p class="karte hinweis">{t('speicher.fluechtig')}</p>
  {/if}

  <div class="chips" role="toolbar" aria-label={t('start.sortFilter')}>
    <span class="sortwahl">
      <button class="chip dunkel" aria-haspopup="menu" aria-expanded={sortMenue} onclick={() => (sortMenue = !sortMenue)}>
        {SORTIERUNG.find(([k]) => k === sortierung)?.[1]} <span aria-hidden="true">▾</span></button>
    </span>
    {#each FILTER as [k, name] (k)}
      <button class="chip" class:an={filter === k} aria-pressed={filter === k} onclick={() => (filter = k)}>{name}</button>
    {/each}
  </div>
  {#if sortMenue}
    <div class="menue karte" role="menu">
      {#each SORTIERUNG as [k, name] (k)}<button role="menuitemradio" aria-checked={sortierung === k} onclick={() => sortiere(k)}>{name}{#if sortierung === k}<span aria-hidden="true">✓</span>{/if}</button>{/each}
    </div>
  {/if}

  {#if offen.length && !bearbeiten}
    <h2>{t('start.weiterspielen')}</h2>
    <ul class="gruppe">
      {#each offen as o (o.id)}{@render zeile(spielVon(o.id), o.text)}{/each}
    </ul>
  {/if}
  {#if favs.length && !bearbeiten}
    <h2>{t('start.favoriten')}</h2>
    <ul class="gruppe">{#each favs as s (s.id)}{@render zeile(s, meta(s))}{/each}</ul>
  {/if}
  {#if kuerzlich.length && !bearbeiten}
    <h2>{t('start.zuletzt')}</h2>
    <ul class="gruppe">{#each kuerzlich as s (s.id)}{@render zeile(s, relativ(zuletzt[s.id]!))}{/each}</ul>
  {/if}

  <h2>{bearbeiten ? t('start.reihenfolge') : filter === 'alle' ? t('start.alleSpiele') : FILTER.find(([k]) => k === filter)?.[1]} <span class="zahl">{alle.length}</span></h2>
  {#if bearbeiten && sortierung !== 'eigene'}
    <p class="leise klein-text">{t('start.reihenfolgeHinweis')}</p>
  {/if}
  <ul class="gruppe" bind:this={liste}>
    {#each alle as s (s.id)}{@render zeile(s, meta(s), true)}{/each}
  </ul>
  {#if !alle.length}<p class="leise">{t('start.keinTreffer')}</p>{/if}

  <footer>
    <p>{t('version.text', VERSION_TEXT)}
      <button class="leiste" onclick={aufUpdatesPruefen} disabled={version.pruefung === 'laeuft'}>{t('version.pruefen')}</button></p>
    {#if version.pruefung === 'laeuft'}<p role="status">{t('version.prueft')}</p>
    {:else if version.pruefung === 'aktuell'}<p role="status">{t('version.aktuell')}</p>
    {:else if version.pruefung === 'fehler'}<p role="status">{t('version.fehler')}</p>{/if}
  </footer>
</main>

<style>
  main { max-width: 1080px; margin: 0 auto; padding: calc(var(--a3) + env(safe-area-inset-top)) var(--a4) var(--a7); }
  header { display: flex; justify-content: space-between; align-items: center; min-height: var(--ziel); }
  .rechts { display: flex; align-items: center; gap: var(--a2); }
  .leiste { background: none; border: 0; color: var(--akzent); font-weight: 600; font-size: 16px; padding: 0 var(--a2);
    min-height: var(--ziel); display: inline-flex; align-items: center; text-decoration: none; cursor: pointer; }
  .leiste[disabled] { opacity: .5; }
  .zahnrad { color: var(--akzent); width: var(--ziel); height: var(--ziel); display: inline-flex; align-items: center; justify-content: center; }
  h1 { font-size: 34px; letter-spacing: -0.02em; margin: 0 0 var(--a3); line-height: 1.1; }
  h2 { font-size: 13px; font-weight: 600; color: var(--leise); text-transform: uppercase; letter-spacing: 0.05em; margin: var(--a5) var(--a1) var(--a2); }
  .zahl { font-weight: 400; margin-left: var(--a1); }
  .hinweis { margin: 0 0 var(--a3); }
  .neu { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); flex-wrap: wrap; }
  .chips { display: flex; gap: var(--a2); overflow-x: auto; scrollbar-width: none; margin: 0 calc(-1 * var(--a4)); padding: var(--a1) var(--a4);
    scroll-snap-type: x proximity; scroll-padding-inline: var(--a4); }
  .chips::-webkit-scrollbar { display: none; }
  .chip { flex: none; min-height: 40px; padding: 0 var(--a4); border-radius: 999px; border: 0; background: var(--flaeche2); color: var(--text);
    font-size: 15px; cursor: pointer; white-space: nowrap; scroll-snap-align: start; }
  .chip.an { background: var(--akzent); color: var(--auf-akzent); }
  .chip.dunkel { background: var(--text); color: var(--grund); }
  :root[data-stil='bauhaus'] .chip { border-radius: 0; }
  .menue { position: absolute; z-index: 5; display: grid; padding: var(--a1); margin-top: var(--a1); min-width: 220px; }
  .menue button { background: none; border: 0; text-align: left; min-height: var(--ziel); padding: 0 var(--a3); display: flex; justify-content: space-between;
    border-radius: var(--r1); cursor: pointer; }
  .menue button:hover { background: var(--flaeche2); }
  .gruppe { list-style: none; margin: 0; padding: 0; background: var(--flaeche); border-radius: var(--r2); overflow: hidden; }
  :root[data-stil='bauhaus'] .gruppe { border: 2px solid var(--linie); }
  .gruppe li { display: flex; align-items: center; gap: var(--a1); padding-right: var(--a1); position: relative; transition: background var(--dauer); }
  .gruppe li + li::before { content: ''; position: absolute; top: 0; left: 72px; right: 0; border-top: 1px solid var(--linie); }
  .gruppe li.gezogen { background: var(--flaeche2); box-shadow: 0 6px 18px rgb(0 0 0 / .18); z-index: 2; }
  .ziel { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--a3); padding: 10px var(--a4); text-decoration: none; color: var(--text); min-height: 64px; }
  .ziel:active { background: var(--flaeche2); }
  .text { display: grid; min-width: 0; }
  .name { font-weight: 600; font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .unter { font-size: 14px; color: var(--leise); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stern, .klein-knopf, .griff { flex: none; width: var(--ziel); height: var(--ziel); display: inline-flex; align-items: center; justify-content: center;
    background: none; border: 0; color: var(--leise); cursor: pointer; border-radius: 999px; }
  .stern svg { fill: none; stroke: currentColor; transition: transform var(--dauer), fill var(--dauer); }
  .stern.an { color: #E9B23C; }
  .stern.an svg { fill: #E9B23C; transform: scale(1.08); }
  .klein-knopf { font-size: 18px; }
  .griff { touch-action: none; cursor: grab; }
  .klein-text { font-size: 14px; margin: 0 var(--a1) var(--a2); }
  @media (min-width: 900px) {
    .chips { flex-wrap: wrap; overflow: visible; margin: 0; padding: var(--a1) 0; }
    .gruppe { display: grid; grid-template-columns: 1fr 1fr; column-gap: 1px; background: var(--linie); }
    .gruppe li { background: var(--flaeche); }
    .gruppe li + li::before { display: none; }
    .gruppe li { box-shadow: 0 1px 0 var(--linie); }
  }
  footer { margin-top: var(--a6); text-align: center; color: var(--leise); font-size: 14px; }
  footer p { margin: var(--a1) 0; }
  footer .leiste { font-size: 14px; }
</style>
