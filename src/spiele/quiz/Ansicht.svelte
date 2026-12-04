<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Wissensquiz: Themen wählen, Fragen beantworten, bei jeder Antwort sagen, wie sicher man ist. Danach Erklärung mit
     Quelle. Am Ende zeigt die Auswertung, wie gut die eigene Sicherheit zur Trefferquote passte (Kalibrierung) – ohne Belehrung. -->
<script lang="ts">
  import { FRAGEN as ALLE, QUIZ_KATEGORIEN, QUELLEN_ART, punkte, mischeAntworten, type Frage, type QuizKategorie } from './fragen';
  import { Strom } from '../../kern/zufall';
  import { melde, tonBereit } from '../../ui/rueckmeldung';
  import { konfetti, ruetteln } from '../../ui/effekte';
  import { lesen, schreiben } from '../../kern/speicher';

  // Entwürfe (z. B. Politik, solange nicht alle Parteien gleich vertreten sind) erscheinen nicht im Spiel
  const FRAGEN = ALLE.filter((f) => !f.entwurf);
  const SICHER = [[0.5, 'Geraten'], [0.7, 'Eher sicher'], [0.9, 'Sicher'], [1, 'Absolut']] as const;
  const THEMEN = (Object.keys(QUIZ_KATEGORIEN) as QuizKategorie[]).filter((k) => FRAGEN.some((f) => f.kategorie === k && !f.entwurf));
  let gewaehlt: Set<QuizKategorie> = $state(new Set(THEMEN));
  /** Sind alle gewählt, wählt der erste Tipp nur dieses Thema; danach schaltet jeder Tipp um. */
  function themaWaehlen(k: QuizKategorie) {
    if (gewaehlt.size === THEMEN.length) { gewaehlt = new Set([k]); return; }
    const n = new Set(gewaehlt); if (n.has(k)) n.delete(k); else n.add(k);
    gewaehlt = n.size ? n : new Set(THEMEN);
  }
  let runde: Frage[] = $state([]), i = $state(0), antwort: number | null = $state(null), sicher = $state(0.7);
  let protokoll: { richtig: boolean; sicher: number; punkte: number }[] = $state([]);
  let phase: 'wahl' | 'frage' | 'ende' = $state('wahl'), bestwert = $state(0);
  let karte: HTMLElement | undefined = $state();
  void lesen<number>('quiz/bestwert').then((b) => (bestwert = b ?? 0));

  function start() {
    tonBereit();
    const z = Strom.frisch();
    runde = z.mische(FRAGEN.filter((f) => gewaehlt.has(f.kategorie))).slice(0, 10).map((f) => mischeAntworten(f, (a) => z.mische(a)));
    i = 0; antwort = null; protokoll = []; sicher = 0.7; phase = 'frage';
  }
  function waehle(k: number) {
    if (antwort !== null) return;
    antwort = k;
    const f = runde[i]!, ok = k === f.richtig, p = punkte(ok, sicher);
    protokoll.push({ richtig: ok, sicher, punkte: p });
    melde(ok ? 'gut' : 'falsch');
    if (!ok) ruetteln(karte, 5);
  }
  async function weiter() {
    if (i + 1 < runde.length) { i++; antwort = null; return; }
    phase = 'ende';
    const summe = protokoll.reduce((s, p) => s + p.punkte, 0);
    if (summe > bestwert) { if (bestwert > 0) konfetti(120); bestwert = summe; await schreiben('quiz/bestwert', summe); }
  }
  const summe = $derived(protokoll.reduce((s, p) => s + p.punkte, 0));
  // Kalibrierung: je Sicherheitsstufe, wie oft man richtig lag
  const kalibrierung = $derived(SICHER.map(([s, name]) => {
    const g = protokoll.filter((p) => p.sicher === s);
    return { name, soll: s, anzahl: g.length, ist: g.length ? g.filter((p) => p.richtig).length / g.length : null };
  }).filter((k) => k.anzahl));
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
</script>

{#if phase === 'wahl'}
  <div class="wahl">
    <div class="kopf"><h2 class="titel">Themen</h2>
      {#if gewaehlt.size < THEMEN.length}<button class="alle" onclick={() => (gewaehlt = new Set(THEMEN))}>Alle wählen</button>{/if}</div>
    <p class="leise klein">Tippe ein Thema, um nur dieses zu spielen. Weitere kommen mit jedem Tipp dazu.</p>
    <div class="themen">
      {#each THEMEN as k (k)}
        {@const anz = FRAGEN.filter((f) => f.kategorie === k && !f.entwurf).length}
        {@const name = QUIZ_KATEGORIEN[k]}
        <button class="thema" aria-pressed={gewaehlt.has(k)} onclick={() => themaWaehlen(k)}>
          <span>{name}</span><small>{anz} {anz === 1 ? 'Frage' : 'Fragen'}</small>
        </button>
      {/each}
    </div>
    <p class="leise klein">Bei jeder Antwort sagst du, wie sicher du bist. Sicher und richtig bringt viel, sicher und falsch kostet. Jede Frage hat eine Quelle zum Nachlesen.</p>
    {#if bestwert}<p class="leise">Bestwert: {bestwert} Punkte</p>{/if}
    <button class="knopf gross" onclick={start} disabled={!gewaehlt.size}>Quiz starten</button>
  </div>
{:else if phase === 'frage'}
  {@const f = runde[i]!}
  <div class="frage karte" bind:this={karte}>
    <div class="kopf"><span class="leise">{QUIZ_KATEGORIEN[f.kategorie]} · Frage {i + 1} von {runde.length}</span><span class="zahl">{summe} P.</span></div>
    <div class="balken"><span style:width="{(i / runde.length) * 100}%"></span></div>
    <h2>{f.frage}</h2>
    {#if antwort === null}
      <div class="sicher" role="radiogroup" aria-label="Wie sicher bist du?">
        <span class="leise">Wie sicher bist du?</span>
        {#each SICHER as [s, name] (s)}<button role="radio" aria-checked={sicher === s} onclick={() => (sicher = s)}>{name}</button>{/each}
      </div>
    {/if}
    <div class="antworten">
      {#each f.antworten as a, k (k)}
        <button class="antwort" class:richtig={antwort !== null && k === f.richtig} class:falsch={antwort === k && k !== f.richtig}
          disabled={antwort !== null && k !== f.richtig && k !== antwort} onclick={() => waehle(k)}>{a}</button>
      {/each}
    </div>
    {#if antwort !== null}
      {@const p = protokoll[protokoll.length - 1]!}
      <div class="erklaerung">
        <p class="urteil" class:gut={p.richtig}>{p.richtig ? 'Richtig' : 'Nicht ganz'} · {p.punkte > 0 ? '+' : ''}{p.punkte} Punkte</p>
        <p>{f.erklaerung}</p>
        <p class="quelle">Quelle: {#if f.quelle.url}<a href={f.quelle.url} target="_blank" rel="noopener noreferrer">{f.quelle.titel} ({host(f.quelle.url)})</a>{:else}{f.quelle.titel}: {f.quelle.rechnung}{/if} · {f.quelle.art ? QUELLEN_ART[f.quelle.art] + ' · ' : ''}geprüft {f.geprueft.split('-').reverse().join('.')}</p>
        <button class="knopf" onclick={weiter}>{i + 1 < runde.length ? 'Weiter' : 'Auswertung'}</button>
      </div>
    {/if}
  </div>
{:else}
  <div class="ende karte">
    <p class="gross-zahl">{summe} Punkte</p>
    <p class="leise">{protokoll.filter((p) => p.richtig).length} von {protokoll.length} richtig{summe >= bestwert && summe > 0 ? ' · Bestwert' : ''}</p>
    <h2>Wie gut passte deine Sicherheit?</h2>
    <div class="kal">
      {#each kalibrierung as k (k.name)}
        <div class="kzeile"><span>{k.name} ({k.anzahl}×)</span>
          <span class="kbalken"><span class="ist" style:width="{(k.ist ?? 0) * 100}%"></span><span class="soll" style:left="{k.soll * 100}%" title="erwartet"></span></span>
          <span class="zahl">{Math.round((k.ist ?? 0) * 100)} %</span></div>
      {/each}
    </div>
    <p class="leise klein">Der Strich zeigt, wie oft du bei dieser Sicherheit richtig liegen solltest. Liegt der Balken darunter, warst du zu sicher; darüber, zu vorsichtig. Das gilt für alle Menschen – auch für Fachleute.</p>
    <div class="reihe"><button class="knopf" onclick={start}>Neue Runde</button><button class="knopf leise" onclick={() => (phase = 'wahl')}>Themen</button></div>
  </div>
{/if}

<style>
  .wahl { display: grid; gap: var(--a3); }
  .titel { font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: var(--leise); margin: 0; }
  .themen { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--a2); }
  .kopf { display: flex; justify-content: space-between; align-items: center; }
  .alle { background: none; border: 0; color: var(--akzent); font: inherit; font-weight: 700; cursor: pointer; padding: var(--a2); }
  .thema { display: grid; align-content: start; gap: 2px; text-align: left; padding: var(--a3); min-height: 64px; border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); cursor: pointer; font-weight: 700; }
  .thema small { font-weight: 400; color: var(--leise); }
  .thema[aria-pressed='true'] { border-color: var(--akzent); background: var(--flaeche2); }
  .klein { font-size: 14px; margin: 0; }
  .gross { min-height: 56px; font-size: 18px; }
  .frage { display: grid; gap: var(--a3); }
  .kopf { display: flex; justify-content: space-between; font-size: 14px; }
  .balken { height: 6px; border-radius: 3px; background: var(--flaeche2); overflow: hidden; }
  .balken span { display: block; height: 100%; background: var(--akzent); transition: width 400ms; }
  h2 { font-size: 21px; line-height: 1.3; margin: 0; }
  .sicher { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .sicher button { min-height: 40px; padding: 0 12px; border-radius: 999px; border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); cursor: pointer; font-size: 14px; }
  .sicher button[aria-checked='true'] { background: var(--text); color: var(--grund); border-color: var(--text); }
  .antworten { display: grid; gap: var(--a2); }
  .antwort { min-height: 56px; text-align: left; padding: var(--a3) var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); color: var(--text); font: inherit; font-weight: 600; cursor: pointer;
    transition: transform var(--dauer), background var(--dauer), border-color var(--dauer); }
  .antwort:active { transform: scale(.98); }
  .antwort.richtig { border-color: var(--gut); background: color-mix(in srgb, var(--gut) 18%, var(--flaeche)); }
  .antwort.falsch { border-color: var(--schlecht); background: color-mix(in srgb, var(--schlecht) 15%, var(--flaeche)); }
  .antwort[disabled] { opacity: .45; cursor: default; }
  .erklaerung { display: grid; gap: var(--a2); animation: rein 300ms ease-out; }
  @keyframes rein { from { opacity: 0; transform: translateY(8px); } }
  .erklaerung p { margin: 0; line-height: 1.5; }
  .urteil { font-weight: 800; color: var(--schlecht); } .urteil.gut { color: var(--gut); }
  .quelle { font-size: 13px; color: var(--leise); }
  .ende { display: grid; gap: var(--a3); }
  .gross-zahl { font-size: 36px; font-weight: 800; margin: 0; }
  .kal { display: grid; gap: var(--a2); }
  .kzeile { display: grid; grid-template-columns: 130px 1fr 48px; gap: var(--a2); align-items: center; font-size: 14px; }
  .kbalken { position: relative; height: 14px; border-radius: 7px; background: var(--flaeche2); }
  .ist { position: absolute; inset: 0 auto 0 0; border-radius: 7px; background: var(--akzent); }
  .soll { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1.5px; background: var(--text); border-radius: 2px; }
  .reihe { display: flex; gap: var(--a2); flex-wrap: wrap; }
</style>
