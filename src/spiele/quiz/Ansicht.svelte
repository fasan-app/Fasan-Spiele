<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Wissensquiz nach dem Vorbild von Quizduell: 6 Runden mit je 3 Fragen. Vor jeder Runde wählst du eines von drei
     Themen, jede Frage hat vier Antworten, die richtige leuchtet auf. Danach schiebt sich die Erklärung mit Quelle von unten herein.
     Nichts verschiebt sich dabei: Alle Flächen haben feste Plätze, die Erklärung liegt über dem Spiel, nicht darin.
     Wahlweise mit Zeitdruck (Tempo-Bonus) und mit Sicherheitsangabe (Kalibrierung). Fragen, die du schon hattest, kommen zuletzt wieder. -->
<script lang="ts">
  import { FRAGEN as ALLE, QUIZ_KATEGORIEN, QUIZ_FARBEN, QUELLEN_ART, punkte, tempoBonus, mischeAntworten, type Frage, type QuizKategorie } from './fragen';
  import { Strom } from '../../kern/zufall';
  import { melde, tonBereit } from '../../ui/rueckmeldung';
  import { konfetti, ruetteln } from '../../ui/effekte';
  import { lesen, schreiben } from '../../kern/speicher';
  import { t, tn, format, datum as datumText } from '../../texte';

  const RUNDEN = 6, PRO = 3;
  const FRAGEN = ALLE.filter((f) => !f.entwurf);
  const SICHER = [[0.5, 'quiz.sicher.geraten'], [0.7, 'quiz.sicher.eher'], [0.9, 'quiz.sicher.sicher'], [1, 'quiz.sicher.absolut']] as const;
  const THEMEN = (Object.keys(QUIZ_KATEGORIEN) as QuizKategorie[]).filter((k) => FRAGEN.some((f) => f.kategorie === k));
  const anzahl = (k: QuizKategorie) => FRAGEN.filter((f) => f.kategorie === k).length;
  type Thema = QuizKategorie | 'mix';
  const name = (k: Thema) => (k === 'mix' ? t('quiz.gemischt') : QUIZ_KATEGORIEN[k]);
  const farbe = (k: Thema) => (k === 'mix' ? '#64748B' : QUIZ_FARBEN[k]);

  let bereit = $state(false), phase: 'start' | 'wahl' | 'frage' | 'ende' = $state('start');
  let gewaehlt: Set<QuizKategorie> = $state(new Set(THEMEN));
  let zeitdruck = $state(true), mitSicherheit = $state(false), bestwert = $state(0);
  let gesehen = new Set<string>();
  // laufendes Spiel
  let ergebnisse: { kat: Thema; ok: (boolean | null)[] }[] = $state([]);
  let verwendet = new Set<string>();
  let angebot: Thema[] = $state([]);
  let fragen: Frage[] = $state([]), i = $state(0), antwort: number | null = $state(null), sicher = $state(0.7);
  let protokoll: { frage: Frage; gewaehlt: number; ok: boolean; sicher: number; punkte: number; bonus: number }[] = $state([]);
  let rest = $state(0), gesamt = $state(0), blatt: (typeof protokoll)[number] | null = $state(null), eingeklappt = $state(false);
  let karte: HTMLElement | undefined = $state();
  let frist = 0, timer: ReturnType<typeof setInterval> | undefined, verborgenSeit = 0;

  void (async () => {
    const e = await lesen<{ zeit?: boolean; sicher?: boolean; themen?: QuizKategorie[] }>('quiz/einstellung');
    if (e) {
      if (typeof e.zeit === 'boolean') zeitdruck = e.zeit;
      if (typeof e.sicher === 'boolean') mitSicherheit = e.sicher;
      const t = (e.themen ?? []).filter((k) => THEMEN.includes(k));
      if (t.length) gewaehlt = new Set(t);
    }
    gesehen = new Set((await lesen<string[]>('quiz/gesehen')) ?? []);
    bestwert = (await lesen<number>('quiz/bestwert-duell')) ?? 0;
    bereit = true;
  })();
  const merken = () => void schreiben('quiz/einstellung', { zeit: zeitdruck, sicher: mitSicherheit, themen: [...gewaehlt] });
  function umschalten(k: QuizKategorie) { const n = new Set(gewaehlt); if (n.has(k)) n.delete(k); else n.add(k); gewaehlt = n; merken(); }
  const alle = () => { gewaehlt = new Set(THEMEN); merken(); };
  const keine = () => { gewaehlt = new Set(); merken(); };

  const pool = () => FRAGEN.filter((f) => gewaehlt.has(f.kategorie) && !verwendet.has(f.id));
  const poolGroesse = $derived(FRAGEN.filter((f) => gewaehlt.has(f.kategorie)).length);

  function neuesSpiel() {
    tonBereit(); stopZeit();
    verwendet = new Set(); ergebnisse = []; protokoll = []; blatt = null;
    angebotBilden();
  }
  function angebotBilden() {
    if (ergebnisse.length >= RUNDEN) { ende(); return; }
    const p = pool(), z = Strom.frisch(), n = new Map<QuizKategorie, number>();
    for (const f of p) n.set(f.kategorie, (n.get(f.kategorie) ?? 0) + 1);
    const gut = [...n].filter(([, c]) => c >= PRO).map(([k]) => k);
    angebot = gut.length ? z.mische(gut).slice(0, 3) : p.length ? ['mix'] : [];
    if (!angebot.length) { ende(); return; }
    phase = 'wahl';
  }
  function themaWaehlen(k: Thema) {
    const z = Strom.frisch(), p = pool().filter((f) => k === 'mix' || f.kategorie === k);
    const wahl = [...z.mische(p.filter((f) => !gesehen.has(f.id))), ...z.mische(p.filter((f) => gesehen.has(f.id)))].slice(0, PRO);
    fragen = wahl.map((f) => mischeAntworten(f, (a) => z.mische(a)));
    for (const f of wahl) { verwendet.add(f.id); gesehen.add(f.id); }
    void schreiben('quiz/gesehen', [...gesehen]);
    ergebnisse = [...ergebnisse, { kat: k, ok: fragen.map(() => null) }];
    i = 0; antwort = null; sicher = 0.7; phase = 'frage'; starteZeit();
  }
  const zufallsThema = () => themaWaehlen(angebot[Strom.frisch().zahl(angebot.length)]!);

  function starteZeit() {
    stopZeit();
    if (!zeitdruck) { rest = gesamt = 0; return; }
    const f = fragen[i]!, zeichen = f.frage.length + f.antworten.reduce((s, a) => s + a.length, 0);
    gesamt = Math.min(45, Math.max(20, Math.round(10 + zeichen / 12)));
    rest = gesamt; frist = performance.now() + gesamt * 1000;
    timer = setInterval(() => { rest = Math.max(0, (frist - performance.now()) / 1000); if (rest <= 0) antworten(-1); }, 100);
  }
  function stopZeit() { if (timer) clearInterval(timer); timer = undefined; }
  $effect(() => stopZeit);
  function sichtbarkeit() { if (document.hidden) verborgenSeit = performance.now(); else if (verborgenSeit) { frist += performance.now() - verborgenSeit; verborgenSeit = 0; } }

  /** k = gewählte Antwort, −1 = Zeit abgelaufen */
  function antworten(k: number) {
    if (antwort !== null || phase !== 'frage') return;
    stopZeit(); antwort = k;
    const f = fragen[i]!, ok = k === f.richtig;
    const basis = mitSicherheit ? punkte(ok, sicher) : ok ? 100 : 0, bonus = ok && zeitdruck ? tempoBonus(rest, gesamt) : 0;
    const eintrag = { frage: f, gewaehlt: k, ok, sicher: mitSicherheit ? sicher : 0, punkte: basis + bonus, bonus };
    protokoll.push(eintrag); blatt = eintrag; eingeklappt = false;
    ergebnisse[ergebnisse.length - 1]!.ok[i] = ok;
    melde(ok ? 'gut' : 'falsch');
    if (!ok) ruetteln(karte, 5);
  }
  async function weiter() {
    if (antwort === null) return;
    if (i + 1 < fragen.length) { i++; antwort = null; sicher = 0.7; starteZeit(); return; }
    antwort = null; angebotBilden();
  }
  async function ende() {
    stopZeit(); phase = 'ende';
    const s = summe;
    if (s > bestwert) { if (bestwert > 0) konfetti(120); bestwert = s; await schreiben('quiz/bestwert-duell', s); }
  }
  const summe = $derived(protokoll.reduce((s, p) => s + p.punkte, 0));
  const richtigAnz = $derived(protokoll.filter((p) => p.ok).length);
  const kalibrierung = $derived(SICHER.map(([s, n]) => {
    const g = protokoll.filter((p) => p.sicher === s);
    return { name: t(n), soll: s, anzahl: g.length, ist: g.length ? g.filter((p) => p.ok).length / g.length : null };
  }).filter((k) => k.anzahl));
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
  const datum = (d: string) => datumText(d);

  function taste(e: KeyboardEvent) {
    if (phase !== 'frage' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (antwort === null && /^[1-4]$/.test(e.key)) { e.preventDefault(); antworten(Number(e.key) - 1); }
    else if (antwort !== null && e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) { e.preventDefault(); void weiter(); }
  }
</script>

<svelte:window onkeydown={taste} />
<svelte:document onvisibilitychange={sichtbarkeit} />

{#if !bereit}
  <div class="quiz"></div>
{:else if phase === 'start'}
  <div class="quiz start">
    <div class="karte duell">
      <h2>{t('quiz.duell')}</h2>
      <p class="leise">{t('quiz.duell.text')}</p>
    </div>

    <section aria-labelledby="th">
      <div class="kopfzeile"><h3 id="th">{t('quiz.themen')}</h3>
        <div class="lenker"><button class="text" onclick={alle} disabled={gewaehlt.size === THEMEN.length}>{t('quiz.alle')}</button><button class="text" onclick={keine} disabled={gewaehlt.size === 0}>{t('quiz.keine')}</button></div></div>
      <div class="themen">
        {#each THEMEN as k (k)}
          <button class="thema" role="checkbox" aria-checked={gewaehlt.has(k)} style:--tf={farbe(k)} onclick={() => umschalten(k)}>
            <span class="haken" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
            <span class="tname">{name(k)}</span><span class="tzahl zahl">{anzahl(k)}</span>
          </button>
        {/each}
      </div>
    </section>

    <section aria-labelledby="op">
      <h3 id="op" class="nur-leser">{t('einst.titel')}</h3>
      <button class="schalter" role="switch" aria-checked={zeitdruck} onclick={() => { zeitdruck = !zeitdruck; merken(); }}>
        <span class="stext"><b>{t('quiz.zeitdruck')}</b><small>{t('quiz.zeitdruck.text')}</small></span><span class="spur" aria-hidden="true"><span class="knauf"></span></span></button>
      <button class="schalter" role="switch" aria-checked={mitSicherheit} onclick={() => { mitSicherheit = !mitSicherheit; merken(); }}>
        <span class="stext"><b>{t('quiz.sicherheit')}</b><small>{t('quiz.sicherheit.text')}</small></span><span class="spur" aria-hidden="true"><span class="knauf"></span></span></button>
    </section>
    <div class="leiste">
      <p class="leise klein">{gewaehlt.size === 0 ? t('quiz.mindestensEins') : `${tn('quiz.themenAnz', gewaehlt.size)} · ${tn('quiz.fragenAnz', poolGroesse)}${bestwert ? ` · ${t('allg.bestwert', format(bestwert))}` : ''}`}</p>
      <button class="knopf gross" onclick={neuesSpiel} disabled={gewaehlt.size === 0}>{t('quiz.starten')}</button>
    </div>
  </div>

{:else if phase === 'wahl'}
  <div class="quiz wahl">
    <div class="kopfzeile"><h2>{t('quiz.runde', ergebnisse.length + 1, RUNDEN)}</h2><span class="zahl punkte">{t('quiz.p', summe)}</span></div>
    {@render brett()}
    <p class="leise anleitung">{t('quiz.themaWaehlen')}</p>
    <div class="angebot">
      {#each [0, 1, 2] as n (n)}
        {#if angebot[n]}
          <button class="karte wahlkarte" style:--tf={farbe(angebot[n]!)} onclick={() => themaWaehlen(angebot[n]!)}><span class="tname">{name(angebot[n]!)}</span><span class="pfeil" aria-hidden="true">›</span></button>
        {:else}<div class="wahlkarte leer" aria-hidden="true"></div>{/if}
      {/each}
    </div>
    <button class="text zufall" onclick={zufallsThema}>{t('quiz.zufall')}</button>
  </div>

{:else if phase === 'frage'}
  {@const f = fragen[i]!}
  <div class="quiz frage" style:--tf={farbe(ergebnisse[ergebnisse.length - 1]!.kat)}>
    <div class="kopfzeile">
      <span class="chip"><span class="punkt"></span>{name(ergebnisse[ergebnisse.length - 1]!.kat)} · {t('quiz.runde', ergebnisse.length, RUNDEN)}</span>
      <span class="zahl punkte">{t('quiz.p', summe)}</span>
    </div>
    <div class="reihenpunkte" aria-label={t('quiz.frageVon', i + 1, fragen.length)}>
      {#each fragen as _, n (n)}
        {@const ok = ergebnisse[ergebnisse.length - 1]!.ok[n]}
        <span class="dot" class:jetzt={n === i && antwort === null} class:richtig={ok === true} class:falsch={ok === false}>{ok === true ? '✓' : ok === false ? '✕' : n + 1}</span>
      {/each}
    </div>
    <div class="zeit" class:aus={!zeitdruck} class:knapp={rest <= 5 && zeitdruck} role="timer" aria-label={zeitdruck ? t('quiz.nochSek', Math.ceil(rest)) : t('quiz.ohneZeit')}><span style:width="{zeitdruck && gesamt ? (rest / gesamt) * 100 : 0}%"></span></div>
    <div class="fragekarte karte" bind:this={karte}><h2>{f.frage}</h2></div>
    {#if mitSicherheit}
      <div class="sicher" role="radiogroup" aria-label={t('quiz.wieSicher')}>
        {#each SICHER as [s, n] (s)}<button role="radio" aria-checked={sicher === s} disabled={antwort !== null} onclick={() => (sicher = s)}>{t(n)}</button>{/each}
      </div>
    {/if}
    <div class="antworten">
      {#each f.antworten as a, k (k)}
        <button class="antwort" class:richtig={antwort !== null && k === f.richtig} class:falsch={antwort === k && k !== f.richtig} class:blass={antwort !== null && k !== f.richtig && k !== antwort}
          disabled={antwort !== null} onclick={() => antworten(k)}><span class="buchstabe" aria-hidden="true">{'ABCD'[k]}</span><span class="atext">{a}</span>
          <span class="marke" aria-hidden="true">{antwort !== null && k === f.richtig ? '✓' : antwort === k ? '✕' : ''}</span></button>
      {/each}
    </div>
  </div>

  <div class="blatt" class:offen={antwort !== null} class:klein={eingeklappt} inert={antwort === null} aria-live="polite">
    {#if blatt}
      {@const b = blatt}
      <button class="griff" onclick={() => (eingeklappt = !eingeklappt)} aria-label={t(eingeklappt ? 'quiz.aufklappen' : 'quiz.einklappen')} aria-expanded={!eingeklappt}><span></span></button>
      <div class="kopf">
        <p class="urteil" class:gut={b.ok}>{t(b.gewaehlt === -1 ? 'quiz.zeitAbgelaufen' : b.ok ? 'quiz.richtig' : 'quiz.nichtGanz')}<span class="zahl">· {b.punkte > 0 ? '+' : ''}{t('quiz.p', b.punkte)}{b.bonus ? ` ${t('quiz.tempo', b.bonus)}` : ''}</span></p>
        <button class="knopf" onclick={weiter}>{t(i + 1 < fragen.length ? 'allg.weiter' : ergebnisse.length >= RUNDEN ? 'quiz.auswertung' : 'quiz.naechsteRunde')}</button>
      </div>
      <div class="text-bereich">
        {#if !b.ok}<p class="loesung">{t('quiz.richtigWar')} <b>{b.frage.antworten[b.frage.richtig]}</b></p>{/if}
        <p>{b.frage.erklaerung}</p>
        <p class="quelle">{t('quiz.quelle')} {#if b.frage.quelle.url}<a href={b.frage.quelle.url} target="_blank" rel="noopener noreferrer">{b.frage.quelle.titel} ({host(b.frage.quelle.url)})</a>{:else}{b.frage.quelle.titel}: {b.frage.quelle.rechnung}{/if} · {b.frage.quelle.art ? QUELLEN_ART[b.frage.quelle.art] + ' · ' : ''}{t('quiz.geprueft', datum(b.frage.geprueft))}</p>
      </div>
    {/if}
  </div>

{:else}
  <div class="quiz ende">
    <div class="karte ergebnis">
      <p class="gross-zahl zahl">{tn('allg.punkte', summe)}</p>
      <p class="leise">{t('quiz.vonRichtig', richtigAnz, protokoll.length)}{summe >= bestwert && summe > 0 ? ` · ${t('quiz.neuerBestwert')}` : ` · ${t('allg.bestwert', format(bestwert))}`}</p>
    </div>
    {@render brett()}
    {#if mitSicherheit && kalibrierung.length}
      <section class="karte">
        <h3>{t('quiz.kalibrierung')}</h3>
        <div class="kal">
          {#each kalibrierung as k (k.name)}
            <div class="kzeile"><span>{k.name} ({k.anzahl}×)</span>
              <span class="kbalken"><span class="ist" style:width="{(k.ist ?? 0) * 100}%"></span><span class="soll" style:left="{k.soll * 100}%" title="erwartet"></span></span>
              <span class="zahl">{Math.round((k.ist ?? 0) * 100)} %</span></div>
          {/each}
        </div>
        <p class="leise klein">{t('quiz.kalibrierung.text')}</p>
      </section>
    {/if}
    {#if protokoll.some((p) => !p.ok)}
      <section class="karte nachlesen">
        <h3>{t('quiz.nachlesen')}</h3>
        {#each protokoll.filter((p) => !p.ok) as p (p.frage.id)}
          <details><summary>{p.frage.frage}</summary>
            <p class="loesung">{t('quiz.richtigWar')} <b>{p.frage.antworten[p.frage.richtig]}</b></p>
            <p>{p.frage.erklaerung}</p>
            <p class="quelle">{t('quiz.quelle')} {#if p.frage.quelle.url}<a href={p.frage.quelle.url} target="_blank" rel="noopener noreferrer">{p.frage.quelle.titel} ({host(p.frage.quelle.url)})</a>{:else}{p.frage.quelle.titel}: {p.frage.quelle.rechnung}{/if}</p>
          </details>
        {/each}
      </section>
    {/if}
    <div class="leiste">
      <button class="knopf gross" onclick={neuesSpiel}>{t('quiz.neuePartie')}</button>
      <button class="knopf leise gross" onclick={() => (phase = 'start')}>{t('quiz.themenAendern')}</button>
    </div>
  </div>
{/if}

{#snippet brett()}
  <div class="brett" role="table" aria-label={t('quiz.alleRunden')}>
    {#each [0, 1, 2, 3, 4, 5] as r (r)}
      {@const e = ergebnisse[r]}
      <div class="brettzeile" role="row" style:--tf={e ? farbe(e.kat) : 'var(--linie)'}>
        <span class="rnr zahl">{r + 1}</span>
        <span class="rthema">{e ? name(e.kat) : ' '}</span>
        <span class="rdots">{#each [0, 1, 2] as n (n)}{@const ok = e?.ok[n]}<span class="dot klein" class:richtig={ok === true} class:falsch={ok === false}>{ok === true ? '✓' : ok === false ? '✕' : ''}</span>{/each}</span>
      </div>
    {/each}
  </div>
{/snippet}

<style>
  .quiz { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--a3); align-content: start; padding-bottom: 120px; }
  .quiz.start, .quiz.ende, .quiz.wahl { max-width: 640px; width: 100%; margin: 0 auto; }
  .quiz.frage { max-width: 640px; width: 100%; margin: 0 auto; }
  h2 { font-size: 21px; line-height: 1.3; margin: 0; }
  h3 { font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: var(--leise); margin: 0; }
  .karte h3 { margin-bottom: var(--a3); }
  .kopfzeile { display: flex; justify-content: space-between; align-items: center; gap: var(--a3); min-height: 36px; flex-wrap: wrap; }
  .kopfzeile > * { min-width: 0; }
  .punkte { font-weight: 800; }
  .klein { font-size: 14px; margin: 0; }
  .text { background: none; border: 0; color: var(--akzent); font: inherit; font-weight: 700; cursor: pointer; min-height: 40px; padding: 0 var(--a3); border-radius: var(--r1); }
  .text[disabled] { color: var(--leise); opacity: .5; cursor: default; }
  .lenker { display: flex; gap: var(--a1); }
  .duell p { margin: var(--a2) 0 0; line-height: 1.5; }

  /* Themenwahl mit Häkchen: jede Kachel hat ihr Kästchen immer, nur der Haken erscheint – nichts verschiebt sich */
  .themen { display: grid; grid-template-columns: 1fr; gap: var(--a2); margin-top: var(--a2); }
  @media (min-width: 560px) { .themen { grid-template-columns: repeat(2, 1fr); } }
  .thema { display: grid; grid-template-columns: 24px 1fr auto; align-items: center; gap: var(--a2); min-height: 52px; padding: 0 var(--a3); text-align: left; border-radius: var(--r2);
    border: 2px solid var(--linie); box-shadow: inset 6px 0 0 var(--tf); padding-left: calc(var(--a3) + 6px); background: var(--flaeche); color: var(--text); font-weight: 700; cursor: pointer; transition: background var(--dauer), border-color var(--dauer); }
  .thema .haken { width: 24px; height: 24px; border-radius: 7px; border: 2px solid var(--linie); display: grid; place-items: center; color: transparent; transition: background var(--dauer), color var(--dauer), border-color var(--dauer); }
  .thema[aria-checked='true'] { background: var(--flaeche2); border-color: var(--tf); }
  .thema[aria-checked='true'] .haken { background: var(--tf); border-color: var(--tf); color: #fff; }
  .tname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tzahl { font-weight: 400; color: var(--leise); font-size: 14px; }

  .schalter { display: flex; align-items: center; gap: var(--a4); width: 100%; min-height: 64px; padding: var(--a3) var(--a4); margin-top: var(--a2); text-align: left; background: var(--flaeche); border: 2px solid var(--linie); border-radius: var(--r2); color: var(--text); cursor: pointer; }
  .stext { display: grid; gap: 2px; flex: 1; }
  .stext small { color: var(--leise); font-size: 13px; line-height: 1.35; }
  .spur { width: 48px; height: 28px; border-radius: 14px; background: var(--flaeche2); border: 2px solid var(--linie); position: relative; flex: none; transition: background var(--dauer), border-color var(--dauer); }
  .knauf { position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: var(--leise); transition: transform var(--dauer), background var(--dauer); }
  .schalter[aria-checked='true'] .spur { background: var(--akzent); border-color: var(--akzent); }
  .schalter[aria-checked='true'] .knauf { transform: translateX(20px); background: var(--auf-akzent); }

  /* Leiste unten: immer sichtbar, immer an derselben Stelle */
  .leiste { position: sticky; bottom: 0; display: grid; gap: var(--a2); padding: var(--a3) 0 calc(var(--a3) + env(safe-area-inset-bottom)); background: linear-gradient(to top, var(--grund) 78%, transparent); }
  .leiste p { text-align: center; margin: 0; min-height: 1.4em; }
  .gross { min-height: 56px; font-size: 18px; width: 100%; }

  /* Rundenbrett wie bei Quizduell */
  .brett { display: grid; gap: 6px; background: var(--flaeche); border-radius: var(--r3); padding: var(--a3); }
  :root[data-stil='bauhaus'] .brett { border: 2px solid var(--linie); }
  .brettzeile { display: grid; grid-template-columns: 28px 1fr auto; align-items: center; gap: var(--a3); min-height: 38px; padding-right: var(--a3); border-radius: var(--r1); box-shadow: inset 6px 0 0 var(--tf); padding-left: calc(var(--a3) + 6px); background: var(--flaeche2); }
  .rnr { font-weight: 800; color: var(--leise); }
  .rthema { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rdots { display: flex; gap: 6px; }
  .dot { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-size: 13px; font-weight: 800; border: 2px solid var(--linie); color: var(--leise); background: var(--flaeche); transition: background var(--dauer), border-color var(--dauer); }
  .dot.klein { width: 22px; height: 22px; font-size: 12px; }
  .dot.jetzt { border-color: var(--tf, var(--akzent)); color: var(--text); }
  .dot.richtig { background: var(--gut); border-color: var(--gut); color: #fff; }
  .dot.falsch { background: var(--schlecht); border-color: var(--schlecht); color: #fff; }
  .anleitung { margin: 0; text-align: center; }
  .angebot { display: grid; gap: var(--a2); grid-template-rows: repeat(3, 64px); }
  .wahlkarte { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: var(--a3); height: 64px; text-align: left; border: 2px solid var(--linie); box-shadow: inset 8px 0 0 var(--tf); padding-left: calc(var(--a4) + 8px); color: var(--text); font-size: 18px; font-weight: 700; cursor: pointer; }
  .wahlkarte.leer { border: 0; background: transparent; cursor: default; }
  .pfeil { color: var(--leise); font-size: 26px; }
  .zufall { justify-self: center; }

  /* Frage: feste Plätze */
  .chip { display: inline-flex; align-items: center; gap: var(--a2); font-size: 14px; font-weight: 700; padding: 6px 12px 6px 10px; border-radius: 999px; background: var(--flaeche); border: 2px solid var(--tf); min-width: 0; }
  .chip .punkt { width: 10px; height: 10px; border-radius: 50%; background: var(--tf); flex: none; }
  .reihenpunkte { display: flex; gap: 8px; justify-content: center; min-height: 30px; }
  .zeit { height: 8px; border-radius: 4px; background: var(--flaeche2); overflow: hidden; }
  .zeit.aus { background: transparent; }
  .zeit span { display: block; height: 100%; background: var(--tf); transition: background var(--dauer); }
  .zeit.knapp span { background: var(--schlecht); }
  .fragekarte { min-height: 8.6em; display: grid; align-items: center; padding: var(--a4) var(--a4); box-shadow: inset 0 6px 0 var(--tf); }
  .fragekarte h2 { font-size: 20px; line-height: 1.4; }
  .sicher { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .sicher button { min-height: 44px; padding: 0 4px; border-radius: 999px; border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); cursor: pointer; font-size: 14px; }
  .sicher button[aria-checked='true'] { background: var(--text); color: var(--grund); border-color: var(--text); }
  .sicher button[disabled] { cursor: default; }
  .antworten { display: grid; gap: var(--a2); }
  .antwort { display: grid; grid-template-columns: 30px 1fr 24px; align-items: center; gap: var(--a3); min-height: 64px; text-align: left; padding: var(--a2) var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); font: inherit; font-weight: 600; line-height: 1.3; cursor: pointer;
    transition: transform var(--dauer), background var(--dauer), border-color var(--dauer), opacity var(--dauer); }
  .antwort:not([disabled]):active { transform: scale(.985); }
  @media (hover: hover) { .antwort:not([disabled]):hover { border-color: var(--tf); } }
  .buchstabe { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-size: 14px; font-weight: 800; background: var(--flaeche2); }
  .marke { font-weight: 900; font-size: 18px; }
  .antwort.richtig { border-color: var(--gut); background: color-mix(in srgb, var(--gut) 20%, var(--flaeche)); }
  .antwort.falsch { border-color: var(--schlecht); background: color-mix(in srgb, var(--schlecht) 18%, var(--flaeche)); }
  .antwort.richtig .marke { color: var(--gut); } .antwort.falsch .marke { color: var(--schlecht); }
  .antwort.blass { opacity: .5; }
  .antwort[disabled] { cursor: default; color: var(--text); }

  /* Erklärung: Blatt von unten, liegt über dem Spiel */
  .blatt { position: fixed; left: 0; right: 0; bottom: 0; z-index: 20; max-width: 640px; margin: 0 auto; background: var(--flaeche); border-radius: var(--r3) var(--r3) 0 0; border: 2px solid var(--linie); border-bottom: 0;
    box-shadow: 0 -10px 30px rgb(0 0 0 / .22); padding: 0 var(--a4) calc(var(--a4) + env(safe-area-inset-bottom)); max-height: 62dvh; display: flex; flex-direction: column;
    transform: translateY(105%); visibility: hidden; transition: transform 280ms cubic-bezier(.2, .8, .2, 1), visibility 0s linear 280ms; }
  .blatt.offen { transform: none; visibility: visible; transition: transform 280ms cubic-bezier(.2, .8, .2, 1), visibility 0s; }
  .blatt .griff { background: none; border: 0; height: 28px; display: grid; place-items: center; cursor: pointer; margin: 0 auto; width: 100%; }
  .griff span { width: 44px; height: 5px; border-radius: 3px; background: var(--linie); }
  .blatt .kopf { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); padding-bottom: var(--a3); }
  .urteil { margin: 0; font-weight: 800; font-size: 18px; color: var(--schlecht); } .urteil.gut { color: var(--gut); }
  .urteil .zahl { font-weight: 600; color: var(--leise); font-size: 14px; margin-left: 4px; }
  .text-bereich { overflow-y: auto; display: grid; gap: var(--a2); overscroll-behavior: contain; }
  .blatt.klein .text-bereich { display: none; }
  .text-bereich p { margin: 0; line-height: 1.5; }
  .loesung { font-size: 15px; }
  .quelle { font-size: 13px; color: var(--leise); }

  .ergebnis { display: grid; gap: var(--a1); }
  .gross-zahl { font-size: 36px; font-weight: 800; margin: 0; }
  .ergebnis p { margin: 0; }
  .kal { display: grid; gap: var(--a2); }
  .kzeile { display: grid; grid-template-columns: 130px 1fr 48px; gap: var(--a2); align-items: center; font-size: 14px; }
  .kbalken { position: relative; height: 14px; border-radius: 7px; background: var(--flaeche2); }
  .ist { position: absolute; inset: 0 auto 0 0; border-radius: 7px; background: var(--akzent); }
  .soll { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1.5px; background: var(--text); border-radius: 2px; }
  .nachlesen details { border-top: 1px solid var(--linie); padding: var(--a2) 0; }
  .nachlesen summary { cursor: pointer; font-weight: 600; line-height: 1.4; padding: var(--a2) 0; }
  .nachlesen p { margin: var(--a2) 0 0; line-height: 1.5; }
</style>
