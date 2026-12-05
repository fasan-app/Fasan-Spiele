<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Deine Statistik: Trainings (Vortest, zuletzt, bestes, Veränderung auf diesem Gerät), Rätsel-Rekorde, Brettspiele.
     Alles liegt nur auf diesem Gerät. -->
<script lang="ts">
  import VollbildKnopf from '../ui/VollbildKnopf.svelte';
  import { finde } from '../spiele/katalog';
  import { lesen, schluessel } from '../kern/speicher';
  import { bilanz, geraetKennung, type Bilanz, type Ergebnis } from '../kern/messung';
  import type { Bilanz as Wertung } from '../kern/wertung';
  import { klassenName, vorsatz } from '../ui/regelwahl';
  import type { Rekord } from '../kern/rekorde';
  import { zeitText } from '../kern/rekorde';
  import { t, tn, format, einheit } from '../texte';

  interface Zeile { name: string; b: Bilanz; einheit: string; nachkomma: number }
  let trainings: Zeile[] = $state([]), raetsel: { name: string; r: Rekord }[] = $state([]), punkte: { name: string; wert: number }[] = $state([]);
  /** Brettspiele gegen den Computer: Bilanz je Stufe */
  const BRETT = ['vier', 'muehle', 'dame', 'sperrsteine'] as const;
  /** Wertung je Spiel und Klasse (kern/wertung.ts): nur gespielte Klassen */
  let wertung: { id: string; zeilen: { klasse: string; b: Wertung }[] }[] = $state([]);
  /** Online-Wertung (A31): meine Zeile je Spiel und Regelsatz aus bestätigten Zeugnissen dieses Geräts */
  let online: { id: string; klasse: string; text: string; wertung: number; rd: number; partien: number; belegt: boolean }[] = $state([]);
  let brett: { id: (typeof BRETT)[number]; b: Record<string, [number, number, number]> }[] = $state([]), atem = $state(0), geladen = $state(false);

  void (async () => {
    const g = await geraetKennung();
    for (const k of await schluessel('ergebnisse/')) {
      const l = (await lesen<Ergebnis[]>(k)) ?? [];
      const e = l[l.length - 1];
      if (!e) continue;
      const id = k.slice(11), basis = finde(id.replace(/-\d$/, ''));
      const einheit = e.einheit ?? '', nachkomma = einheit === 's' ? 1 : 0;
      trainings.push({ name: (basis?.name ?? id) + (id.startsWith('morse-') ? ` (${t('allg.stufe', Number(id.slice(6)) + 1)})` : ''),
        b: bilanz(l, g, { einheit, besser: e.besser ?? 'kleiner' }), einheit, nachkomma });
    }
    for (const k of await schluessel('rekord/')) {
      const v = await lesen<Rekord | number>(k), id = k.slice(7), s = finde(id.replace(/^minen-.*/, 'minen'));
      if (typeof v === 'number') punkte.push({ name: s?.name ?? id, wert: v });
      else if (v) raetsel.push({ name: (s?.name ?? id) + (id.startsWith('minen-') ? ` (${id.slice(6)})` : ''), r: v });
    }
    brett = (await Promise.all(BRETT.map(async (id) => ({ id, b: (await lesen<Record<string, [number, number, number]>>(`bilanz/${id}`)) ?? {} })))).filter((x) => Object.keys(x.b).length);
    const ws = new Map<string, { klasse: string; b: Wertung }[]>();
    for (const k of (await schluessel('wertung/')).sort()) {
      const [, id, klasse] = k.split('/'), b = await lesen<Wertung>(k);
      if (id && klasse && b?.partien) ws.set(id, [...(ws.get(id) ?? []), { klasse, b }]);
    }
    wertung = [...ws].map(([id, zeilen]) => ({ id, zeilen }));
    try {
      // erst bei Gebrauch laden: Konto, Relays und Ranglisten gehören nicht in den Start der Sammlung
      const [{ rangDaten, rangFuer }, { RANG_SPIELE }, { regelsatzText }] = await Promise.all([import('./rangliste'), import('../spiele/rangklassen'), import('../ui/rangtexte')]);
      const d = await rangDaten();
      if (d) for (const sp of RANG_SPIELE) for (const klasse of sp.klassen) {
        const z = rangFuer(d, sp.id, klasse).ich.zeile;
        if (z) online.push({ id: sp.id, klasse, text: regelsatzText(sp.id, klasse), wertung: z.wertung, rd: z.rd, partien: z.partien, belegt: z.belegt });
      }
    } catch { /* ohne Profil keine Online-Wertung */ }
    atem = ((await lesen<{ min: number }[]>('atem/sitzungen')) ?? []).reduce((a, x) => a + x.min, 0);
    geladen = true;
  })();
  const f = (v: number | null, z: Zeile) => (v === null ? '–' : `${format(Number(v.toFixed(z.nachkomma)))} ${einheit(z.einheit)}`);
</script>

<main>
  <header><a class="knopf leise klein" href="#/">‹ {t('app.zurueck')}</a><h1>{t('statistik.titel')}</h1><VollbildKnopf /></header>
  {#if geladen && !trainings.length && !raetsel.length && !punkte.length && !brett.length && !wertung.length && !online.length && !atem}
    <p class="karte">{t('statistik.leer')}</p>
  {/if}
  {#if trainings.length}
    <section class="karte">
      <h2>{t('mess.training')}</h2>
      <table>
        <thead><tr><th>{t('statistik.spiel')}</th><th>{t('mess.vortest')}</th><th>{t('mess.zuletzt')}</th><th>{t('mess.bestes')}</th><th>{t('mess.veraenderung')}</th></tr></thead>
        <tbody>
          {#each trainings as z (z.name)}
            <tr><td>{z.name}</td><td class="zahl">{f(z.b.vorher, z)}</td><td class="zahl">{f(z.b.nachher, z)}</td><td class="zahl">{f(z.b.bestes, z)}</td>
              <td class="zahl" class:gut={z.b.besser === true} class:schlecht={z.b.besser === false}>{z.b.aenderung === null ? '–' : `${z.b.aenderung > 0 ? '+' : ''}${z.b.aenderung.toFixed(0)} %`}</td></tr>
          {/each}
        </tbody>
      </table>
      <p class="leise klein">{t('statistik.hinweis')}</p>
    </section>
  {/if}
  {#if raetsel.length || punkte.length}
    <section class="karte">
      <h2>{t('kategorie.raetsel')}</h2>
      <ul>
        {#each raetsel as x (x.name)}<li><span>{x.name}</span><span class="zahl leise">{t('statistik.geloest', x.r.geloest)}{x.r.besteZuege !== null ? ` · ${tn('allg.zuege', x.r.besteZuege)}` : ''}{x.r.besteZeit !== null ? ` · ${zeitText(x.r.besteZeit)}` : ''}</span></li>{/each}
        {#each punkte as x (x.name)}<li><span>{x.name}</span><span class="zahl leise">{t('allg.bestwert', x.wert)}</span></li>{/each}
      </ul>
    </section>
  {/if}
  {#each brett as x (x.id)}
    <section class="karte">
      <h2>{t(`statistik.${x.id}`)}</h2>
      <ul>{#each Object.entries(x.b) as [s, [g, u, v]] (s)}<li><span>{t('allg.stufe', s)}</span><span class="zahl leise">{t('statistik.bilanz', g, v)}{u ? ` · ${t('statistik.remis', u)}` : ''}</span></li>{/each}</ul>
    </section>
  {/each}
  {#if wertung.length}
    <section class="karte">
      <h2>{t('statistik.wertung')}</h2>
      <ul>
        {#each wertung as w (w.id)}{#each w.zeilen as z (z.klasse)}
          <li><span>{finde(w.id)?.name ?? w.id} · {klassenName(vorsatz(w.id), z.klasse)}</span><span class="zahl leise">{t('statistik.bilanz', z.b.siege, z.b.niederlagen)}{z.b.unentschieden ? ` · ${t('statistik.remis', z.b.unentschieden)}` : ''}</span></li>
        {/each}{/each}
      </ul>
    </section>
  {/if}
  {#if online.length}
    <section class="karte">
      <h2>{t('rang.statistik.titel')}</h2>
      <ul>
        {#each online as o (o.id + o.klasse)}
          <li><span>{finde(o.id)?.name ?? o.id} · {o.text}</span><span class="zahl leise">{t('rang.wertung', o.wertung, o.rd)} · {t('rang.partien', o.partien)}{o.belegt ? '' : ` · ${t('rang.einstufung')}`}</span></li>
        {/each}
      </ul>
    </section>
  {/if}
  {#if atem}<section class="karte"><h2>{t('spiel.atem.name')}</h2><p>{t('statistik.atem', atem)}</p></section>{/if}
</main>

<style>
  main { max-width: 820px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); display: flex; flex-direction: column; gap: var(--a4); }
  header :global(h1) { flex: 1; }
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
