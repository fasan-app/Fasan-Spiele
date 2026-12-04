<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Bühne: Instrument, Lied, Stufe und Tempo wählen, spielen, Ergebnis mit Sternen und Bestwert. -->
<script lang="ts">
  import Buehne from './Buehne.svelte';
  import { LIEDER } from './lieder';
  import { STUFE_NAME, sterne, type Instrument, type Stufe, type Ergebnis } from './noten';
  import { lesen, schreiben } from '../../kern/speicher';
  import { tonBereit, melde } from '../../ui/rueckmeldung';
  import { einst } from '../../app/einstellungen.svelte';
  import { konfetti } from '../../ui/effekte';

  const INSTRUMENTE: { id: Instrument; name: string; text: string; svg: string }[] = [
    { id: 'gitarre', name: 'Gitarre', text: 'Saiten zupfen', svg: '<path d="M30 6l4 4-9 9" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M21 17c-3-1-7 0-9 3-1 2-1 3-3 4-4 2-5 7-2 10s8 2 10-2c1-2 2-2 4-3 3-2 4-6 3-9z" fill="currentColor"/><circle cx="15" cy="27" r="2.6" fill="var(--flaeche)"/>' },
    { id: 'schlagzeug', name: 'Schlagzeug', text: 'Im Takt trommeln', svg: '<ellipse cx="20" cy="17" rx="12" ry="4.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M8 17v12c0 2.5 5.4 4.5 12 4.5S32 31.5 32 29V17" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M6 4l11 11M34 4L23 15" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>' },
    { id: 'klavier', name: 'Klavier', text: 'Tasten spielen', svg: '<rect x="5" y="8" width="30" height="24" rx="2" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12.5 8v24M20 8v24M27.5 8v24" stroke="currentColor" stroke-width="1.6"/><rect x="10" y="8" width="5" height="13" fill="currentColor"/><rect x="17.5" y="8" width="5" height="13" fill="currentColor"/><rect x="25" y="8" width="5" height="13" fill="currentColor"/>' },
    { id: 'geige', name: 'Geige', text: 'Töne halten', svg: '<path d="M20 4v8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M20 12c-5 0-7 3-6 6-3 1-4 4-3 7 1 5 5 8 9 8s8-3 9-8c1-3 0-6-3-7 1-3-1-6-6-6z" fill="currentColor"/><path d="M4 30L36 14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
  ];
  const TEMPI = [[0.75, 'Langsam'], [1, 'Normal'], [1.2, 'Schnell']] as const;

  let instrument: Instrument = $state('gitarre');
  let liedId = $state(LIEDER[0]!.id);
  let stufe: Stufe = $state(0);
  let faktor = $state(1);
  let latenz = $state(0);
  let phase: 'wahl' | 'spiel' | 'ergebnis' = $state('wahl');
  let ergebnis: (Ergebnis & { sterne: number; quote: number; neu: boolean }) | null = $state(null);
  let rekorde: Record<string, { punkte: number; sterne: number }> = $state({});
  let runde = $state(0);

  const schluessel = () => `${liedId}/${instrument}/${stufe}/${faktor}`;
  void (async () => {
    rekorde = (await lesen<typeof rekorde>('buehne/rekorde')) ?? {};
    const w = await lesen<{ instrument: Instrument; liedId: string; stufe: Stufe; faktor: number; latenz: number }>('buehne/wahl');
    if (w) ({ instrument, liedId, stufe, faktor, latenz } = { ...w, latenz: w.latenz ?? 0 });
  })();
  const lied = $derived(LIEDER.find((l) => l.id === liedId)!);
  const besteSterne = (id: string) => Math.max(0, ...Object.entries(rekorde).filter(([k]) => k.startsWith(`${id}/${instrument}/`)).map(([, r]) => r.sterne));

  async function los() {
    tonBereit();
    await schreiben('buehne/wahl', { instrument, liedId, stufe, faktor, latenz });
    runde++; phase = 'spiel';
  }
  async function fertig(e: Ergebnis) {
    const treffer = e.gesamt - e.zaehler.daneben, quote = e.gesamt ? treffer / e.gesamt : 0;
    const s = sterne(quote, treffer ? e.zaehler.perfekt / treffer : 0), k = schluessel(), alt = rekorde[k];
    const neu = !alt || e.punkte > alt.punkte;
    if (neu) { rekorde[k] = { punkte: e.punkte, sterne: Math.max(s, alt?.sterne ?? 0) }; await schreiben('buehne/rekorde', rekorde); }
    ergebnis = { ...e, sterne: s, quote, neu };
    phase = 'ergebnis'; melde(s >= 3 ? 'ende' : 'gut');
    if (s >= 4 || (neu && alt)) setTimeout(() => konfetti(s >= 5 ? 200 : 110), 250);
  }
</script>

{#if phase === 'wahl'}
  <div class="wahl">
    <h2 class="titel">Instrument</h2>
    <div class="instrumente" role="radiogroup" aria-label="Instrument">
      {#each INSTRUMENTE as i (i.id)}
        <button role="radio" aria-checked={instrument === i.id} class="instrument" onclick={() => (instrument = i.id)}>
          <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">{@html i.svg}</svg>
          <span class="iname">{i.name}</span><span class="leise klein">{i.text}</span>
        </button>
      {/each}
    </div>

    <h2 class="titel">Lied</h2>
    <ul class="lieder">
      {#each LIEDER as l (l.id)}
        <li><button class="lied" class:an={liedId === l.id} aria-pressed={liedId === l.id} onclick={() => (liedId = l.id)}>
          <span class="lname">{l.name}</span><span class="leise klein">{l.herkunft}</span>
          <span class="sterne" aria-label="{besteSterne(l.id)} von 5 Sternen">{'★'.repeat(besteSterne(l.id))}<span class="leer">{'★'.repeat(5 - besteSterne(l.id))}</span></span>
        </button></li>
      {/each}
    </ul>

    <h2 class="titel">Stufe</h2>
    <div class="reihe" role="radiogroup" aria-label="Stufe">
      {#each STUFE_NAME as n, k (n)}<button role="radio" aria-checked={stufe === k} class="option" onclick={() => (stufe = k as Stufe)}>{n}</button>{/each}
    </div>
    <h2 class="titel">Tempo</h2>
    <div class="reihe" role="radiogroup" aria-label="Tempo">
      {#each TEMPI as [f, n] (f)}<button role="radio" aria-checked={faktor === f} class="option" onclick={() => (faktor = f)}>{n}</button>{/each}
    </div>
    <details class="mehr">
      <summary>Ton kommt zu spät? Verzögerung ausgleichen</summary>
      <p class="leise klein">Bei Bluetooth-Kopfhörern kommt der Ton später an. Schiebe den Regler, bis Tippen und Ton zusammenpassen.</p>
      <label class="regler">Ausgleich: {latenz} ms <input type="range" min="0" max="300" step="10" bind:value={latenz} /></label>
    </details>
    {#if !einst.ton}<p class="karte hinweis">Der Ton ist in den Einstellungen aus. Ohne Ton geht es auch, aber Musik macht mehr Spaß.</p>{/if}
    <button class="knopf gross" onclick={los}>Auf die Bühne</button>
  </div>
{:else if phase === 'spiel'}
  {#key runde}<Buehne {lied} {instrument} {stufe} {faktor} {latenz} ende={fertig} />{/key}
  <button class="knopf leise abbruch" onclick={() => (phase = 'wahl')}>Aufhören</button>
{:else if ergebnis}
  <div class="ergebnis karte">
    <p class="gross-sterne" aria-label="{ergebnis.sterne} von 5 Sternen">{'★'.repeat(ergebnis.sterne)}<span class="leer">{'★'.repeat(5 - ergebnis.sterne)}</span></p>
    <p class="punktzahl">{ergebnis.punkte.toLocaleString('de-DE')} Punkte {#if ergebnis.neu}<span class="neu">Bestwert</span>{/if}</p>
    <p class="leise">{lied.name} · {INSTRUMENTE.find((i) => i.id === instrument)?.name} · {STUFE_NAME[stufe]}</p>
    <dl>
      <div><dt>Treffer</dt><dd>{Math.round(ergebnis.quote * 100)} %</dd></div>
      <div><dt>Perfekt</dt><dd>{ergebnis.zaehler.perfekt}</dd></div>
      <div><dt>Gut</dt><dd>{ergebnis.zaehler.gut}</dd></div>
      <div><dt>Knapp</dt><dd>{ergebnis.zaehler.knapp}</dd></div>
      <div><dt>Daneben</dt><dd>{ergebnis.zaehler.daneben}</dd></div>
      <div><dt>Längste Serie</dt><dd>{ergebnis.besteSerie}</dd></div>
    </dl>
    <div class="reihe">
      <button class="knopf" onclick={los}>Nochmal</button>
      <button class="knopf leise" onclick={() => (phase = 'wahl')}>Anderes Lied</button>
    </div>
  </div>
{/if}

<style>
  .wahl { display: grid; gap: var(--a2); padding-bottom: var(--a5); }
  .titel { font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: var(--leise); margin: var(--a3) 0 0; }
  .instrumente { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--a2); }
  .instrument { display: grid; justify-items: start; gap: 2px; padding: var(--a3); border-radius: var(--r2); border: 2px solid var(--linie);
    background: var(--flaeche); color: var(--text); cursor: pointer; text-align: left; }
  .instrument svg { color: var(--akzent); margin-bottom: var(--a1); }
  .instrument[aria-checked='true'] { border-color: var(--akzent); background: var(--flaeche2); }
  .iname, .lname { font-weight: 700; }
  .klein { font-size: 13px; }
  .lieder { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: var(--a2); }
  .lied { width: 100%; display: grid; grid-template-columns: 1fr auto; text-align: left; gap: 0 var(--a2); padding: var(--a3); border-radius: var(--r2);
    border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); cursor: pointer; min-height: 64px; }
  .lied .leise { grid-column: 1; }
  .lied .sterne { grid-row: 1 / 3; grid-column: 2; align-self: center; color: #E9B23C; letter-spacing: 1px; }
  .lied.an { border-color: var(--akzent); background: var(--flaeche2); }
  .leer { opacity: .22; }
  .reihe { display: flex; flex-wrap: wrap; gap: var(--a2); }
  .option { min-height: var(--ziel); padding: 0 var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
  .mehr summary { cursor: pointer; min-height: var(--ziel); display: flex; align-items: center; color: var(--akzent); }
  .regler { display: grid; gap: var(--a1); }
  .gross { margin-top: var(--a3); font-size: 18px; min-height: 56px; }
  .abbruch { margin-top: var(--a2); align-self: center; }
  .ergebnis { text-align: center; display: grid; gap: var(--a2); justify-items: center; }
  .gross-sterne { font-size: 44px; color: #E9B23C; margin: 0; letter-spacing: 4px; }
  .punktzahl { font-size: 28px; font-weight: 800; margin: 0; }
  .neu { font-size: 14px; background: var(--akzent); color: var(--auf-akzent); border-radius: 999px; padding: 2px 10px; vertical-align: middle; }
  dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--a2); width: 100%; margin: var(--a2) 0; }
  dl div { background: var(--flaeche2); border-radius: var(--r1); padding: var(--a2); }
  dt { font-size: 13px; color: var(--leise); }
  dd { margin: 0; font-weight: 700; font-size: 20px; }
  .hinweis { margin: 0; }
</style>
