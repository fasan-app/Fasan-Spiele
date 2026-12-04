<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Glücksrad wie im Fernsehen: Ratewand mit Buchstabenfeldern, drei Spieler, Rad mit Beträgen, Bankrott, Aussetzen
     und Joker. Konsonanten raten, Vokale kaufen, lösen. Gegen den Computer (5 Stufen) oder zu mehreren an einem Gerät.
     Alle Flächen haben feste Plätze: Das Rad und die Lösungseingabe erscheinen als eigene Ebene darüber, nichts verschiebt sich. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { regeln, rad, tafel, FELDER, KONSONANTEN, VOKALE, VOKAL_PREIS, PRAEMIE, konsonantenOffen, vokalPreis, type S, type Z } from './regeln';
  import { kiZug, STUFEN } from './ki';
  import { RAETSEL, type Raetsel } from './raetsel';
  import Rad from './Rad.svelte';
  import { Strom } from '../../kern/zufall';
  import { melde, spieleTon, tonBereit } from '../../ui/rueckmeldung';
  import { konfetti, ruetteln } from '../../ui/effekte';
  import { lesen, schreiben } from '../../kern/speicher';
  import { t, format, type Schluessel } from '../../texte';

  type Art = 'mensch' | number;
  const TASTEN = ['ABCDEFGH', 'IJKLMNOP', 'QRSTUVWX', 'YZÄÖÜ'].map((z) => z.split(''));
  const geld = (n: number) => format(n);
  const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));

  let modus: 'computer' | 'geraet' = $state('computer'), anzahl = $state(3), stufe = $state(3);
  let ansicht: 'start' | 'spiel' = $state('start');
  let s = $state<S | null>(null), namen: string[] = $state([]), arten: Art[] = $state([]);
  let radOffen = $state(false), radWartet = $state(false), radText = $state(''), beschaeftigt = $state(false);
  let loesenOffen = $state(false), eingabe = $state(''), meldung = $state(''), feldEl: HTMLInputElement | undefined = $state();
  let radKomp: Rad | undefined = $state(), radFlaeche: HTMLElement | undefined = $state();
  let gesehen: string[] = [], kiStrom = Strom.frisch();

  void (async () => {
    const e = await lesen<{ modus?: 'computer' | 'geraet'; anzahl?: number; stufe?: number }>('gluecksrad/einstellung');
    if (e?.modus) modus = e.modus;
    if (e?.anzahl === 2 || e?.anzahl === 3) anzahl = e.anzahl;
    if (e?.stufe && e.stufe >= 1 && e.stufe <= 5) stufe = e.stufe;
    gesehen = (await lesen<string[]>('gluecksrad/gesehen')) ?? [];
  })();
  const merken = () => void schreiben('gluecksrad/einstellung', { modus, anzahl, stufe });

  /** Drei Rätsel aus verschiedenen Kategorien; noch nicht gespielte zuerst. */
  function raetselWaehlen(z: Strom): Raetsel[] {
    const frisch = z.mische(RAETSEL.filter((r) => !gesehen.includes(r.text))), alt = z.mische(RAETSEL.filter((r) => gesehen.includes(r.text)));
    const wahl: Raetsel[] = [];
    for (const r of [...frisch, ...alt]) { if (!wahl.some((w) => w.kategorie === r.kategorie)) wahl.push(r); if (wahl.length === 3) break; }
    return wahl;
  }
  function starten() {
    tonBereit(); merken();
    const z = Strom.frisch(), raetsel = raetselWaehlen(z);
    gesehen = [...gesehen.filter((t) => !raetsel.some((r) => r.text === t)), ...raetsel.map((r) => r.text)].slice(-120);
    void schreiben('gluecksrad/gesehen', gesehen);
    arten = modus === 'computer' ? ['mensch', ...Array.from({ length: anzahl - 1 }, () => stufe)] : Array.from({ length: anzahl }, () => 'mensch' as const);
    namen = modus === 'computer' ? [t('gr.du'), ...Array.from({ length: anzahl - 1 }, (_, i) => t('gr.computer', i + 1))] : Array.from({ length: anzahl }, (_, i) => t('gr.spieler', i + 1));
    kiStrom = Strom.frisch();
    s = regeln.start(anzahl, { raetsel, beginner: z.zahl(anzahl) });
    meldung = m('gr.beginnt', s.aktiv);
    radOffen = loesenOffen = beschaeftigt = false; ansicht = 'spiel';
  }

  const ich = $derived(s ? arten[s.aktiv] === 'mensch' : false);
  const zellen = $derived(s ? tafel(s.raetsel[s.nr]!.text) ?? [] : []);
  const felder = $derived(rad(s?.nr ?? 0));
  const preis = $derived(s ? vokalPreis(s) : VOKAL_PREIS);
  const kannDrehen = $derived(!!s && ich && !beschaeftigt && regeln.erlaubt(s, { t: 'drehen', feld: 0 }));
  const kannLoesen = $derived(!!s && ich && !beschaeftigt && (s.phase === 'drehen' || s.phase === 'buchstabe'));
  const du = (i: number) => modus === 'computer' && i === 0;
  /** Verzögerung je Feld beim Aufdecken: gleiche Buchstaben nacheinander, wie die Buchstabenfee */
  const verzug = $derived.by(() => {
    const m = new Map<string, number>();
    if (!s) return m;
    const l = s.letzte, b = l.art === 'treffer' || l.art === 'vokal' ? l.b : null;
    let k = 0;
    zellen.forEach((zeile, y) => zeile.forEach((c, x) => {
      if (c.art !== 'b') return;
      if (b && c.z === b) m.set(`${y}-${x}`, (k++) * 260);
      else if (l.art === 'geloest') m.set(`${y}-${x}`, (k++) * 35);
    }));
    return m;
  });
  const sichtbar = (z: string) => !!s && s.gerufen.includes(z);

  function aufforderung(): string {
    if (!s) return '';
    if (s.phase === 'rundenende' || s.phase === 'ende') return '';
    const n = namen[s.aktiv]!;
    if (!ich) return t('gr.istDran', n);
    const wer = modus === 'computer' ? t('gr.duBistDran') : t('gr.nameDuBistDran', n);
    if (s.phase === 'buchstabe') return t('gr.aufKonsonant', wer, geld(s.betrag));
    if (!konsonantenOffen(s).length) return t('gr.aufVokaleFrei', wer);
    return t('gr.aufDrehen', wer, geld(preis));
  }
  /** Text mit Du-Form, wenn „du“ gemeint ist (Schlüssel „….du“) */
  const m = (k: string, wer: number, ...a: (string | number)[]) => t((du(wer) ? `${k}.du` : k) as Schluessel, namen[wer]!, ...a);
  function beschreibe(st: S): string {
    const weiter = namen[st.aktiv]!, l = st.letzte, w = st.wer;
    switch (l.art) {
      case 'geld': return m('gr.e.geld', w, geld(l.betrag));
      case 'bankrott': return `${m('gr.e.bankrott', w)} ${t('gr.dran', weiter)}`;
      case 'aussetzen': return `${m('gr.e.aussetzen', w)} ${t('gr.dran', weiter)}`;
      case 'joker': return m('gr.e.joker', w);
      case 'joker-rettet': return m(l.vor === 'bankrott' ? 'gr.e.rettetBankrott' : 'gr.e.rettetAussetzen', w);
      case 'treffer': return m('gr.e.treffer', w, l.anzahl, l.b, geld(l.gewinn));
      case 'fehlt': return `${t('gr.e.fehlt', l.b)} ${t('gr.dran', weiter)}`;
      case 'vokal': return l.anzahl ? m('gr.e.vokal', w, l.b, l.anzahl) : `${t('gr.e.fehlt', l.b)} ${t('gr.dran', weiter)}`;
      case 'geloest': return m('gr.e.geloest', w, geld(l.gewinn));
      case 'falsch': return `${t('gr.e.falsch', l.text)} ${t('gr.dran', weiter)}`;
      case 'neue-runde': return t('gr.e.neueRunde', weiter);
      default: return '';
    }
  }

  /** Zug ausführen, danach Ton, Text und Wartezeit fürs Aufdecken */
  async function ausfuehren(z: Z) {
    if (!s || !regeln.erlaubt(s, z)) return;
    beschaeftigt = true;
    const t = regeln.ziehe(s, z);
    s = t; meldung = beschreibe(t);
    const l = t.letzte;
    if (l.art === 'treffer' || (l.art === 'vokal' && l.anzahl)) {
      const n = l.anzahl;
      for (let k = 0; k < n; k++) setTimeout(() => spieleTon(880 + k * 40, 0.09), 180 + k * 260);
      melde('gut'); await warte(380 + n * 260);
    } else if (l.art === 'fehlt' || l.art === 'falsch' || (l.art === 'vokal' && !l.anzahl)) { melde('falsch'); await warte(700); }
    else if (l.art === 'geloest') { melde('ende'); konfetti(110); await warte(900); }
    else await warte(250);
    if (t.phase === 'ende') { const sieger = regeln.ende(t)!.sieger; if (sieger.includes(0) && modus === 'computer') konfetti(160); }
    beschaeftigt = false;
  }

  /** Rad öffnen; Menschen wischen selbst, Computer drehen nach kurzer Pause */
  async function radAuf(menschlich: boolean) {
    radText = menschlich ? t('gr.radWisch') : t('gr.radDreht', namen[s!.aktiv]!);
    radOffen = true; radWartet = menschlich; await tick();
    if (!menschlich) { await warte(650); await drehen(kiStrom.bruch() * 1.6 + 0.4); }
  }
  async function drehen(schwung: number) {
    if (!s || !radKomp) return;
    radWartet = false; beschaeftigt = true; radText = t('gr.radLaeuft');
    const z = Strom.frisch(), ziel = z.zahl(FELDER), innen = z.bruch() - 0.5; // Ergebnis steht beim Anstoßen fest
    await radKomp.drehen(ziel, schwung, innen);
    const f = felder[ziel]!;
    radText = f.t === 'geld' ? `${geld(f.betrag)}!` : t(`gr.feld.${f.t}`);
    if (f.t === 'bankrott' || f.t === 'aussetzen') { melde('falsch'); ruetteln(radFlaeche, 8); } else melde('gut');
    await warte(1100);
    radOffen = false; beschaeftigt = false;
    await ausfuehren({ t: 'drehen', feld: ziel });
  }
  function taste(b: string) {
    if (!s || !ich || beschaeftigt) return;
    if (VOKALE.includes(b)) void ausfuehren({ t: 'vokal', b }); else void ausfuehren({ t: 'konsonant', b });
  }
  const tasteAn = (b: string) => !!s && ich && !beschaeftigt && regeln.erlaubt(s, VOKALE.includes(b) ? { t: 'vokal', b } : { t: 'konsonant', b });
  async function loesenAuf() { eingabe = ''; loesenOffen = true; await tick(); feldEl?.focus(); }
  function loesenAbschicken(e: Event) {
    e.preventDefault();
    if (!eingabe.trim()) return;
    loesenOffen = false; void ausfuehren({ t: 'loesen', text: eingabe });
  }

  // Computerspieler und Rundenwechsel
  $effect(() => {
    if (!s || ansicht !== 'spiel' || beschaeftigt || radOffen || loesenOffen || s.phase === 'ende' || s.phase === 'rundenende') return;
    const a = arten[s.aktiv];
    if (a === 'mensch' || a === undefined) return;
    const zustand = s;
    const uhr = setTimeout(async () => {
      if (s !== zustand) return;
      const zug = kiZug(zustand, a, kiStrom);
      if (zug.t === 'drehen') { await radAuf(false); return; }
      beschaeftigt = true;
      meldung = zug.t === 'loesen' ? t('gr.kiLoest', namen[zustand.aktiv]!, zug.text) : zug.t === 'weiter' ? '' : t(zug.t === 'vokal' ? 'gr.kiKauft' : 'gr.kiNennt', namen[zustand.aktiv]!, zug.b);
      await warte(zug.t === 'loesen' ? 1400 : 800);
      beschaeftigt = false;
      await ausfuehren(zug);
    }, 900);
    return () => clearTimeout(uhr);
  });
  const rangliste = $derived(s ? s.spieler.map((p, i) => ({ i, name: namen[i]!, gesamt: p.gesamt })).sort((a, b) => b.gesamt - a.gesamt) : []);
</script>

{#if ansicht === 'start'}
  <div class="start">
    <div class="karte kopfkarte">
      <h2>{t('spiel.gluecksrad.name')}</h2>
      <p class="leise">{t('gr.intro')}</p>
    </div>
    <div class="gruppe" role="radiogroup" aria-label={t('gr.mitspieler')}>
      <button role="radio" aria-checked={modus === 'computer'} onclick={() => { modus = 'computer'; merken(); }}><b>{t('gr.modusComputer')}</b><small>{t('gr.modusComputer.text')}</small></button>
      <button role="radio" aria-checked={modus === 'geraet'} onclick={() => { modus = 'geraet'; merken(); }}><b>{t('gr.modusGeraet')}</b><small>{t('gr.modusGeraet.text')}</small></button>
    </div>
    <div class="zeile"><span class="beschr">{t('gr.spielerZahl')}</span>
      <div class="chips" role="radiogroup" aria-label={t('gr.spielerZahl')}>{#each [2, 3] as n (n)}<button class="chip" role="radio" aria-checked={anzahl === n} onclick={() => { anzahl = n; merken(); }}>{n}</button>{/each}</div></div>
    <div class="zeile" class:aus={modus !== 'computer'}><span class="beschr">{t('gr.staerke')}</span>
      <div class="chips" role="radiogroup" aria-label={t('gr.staerke')}>{#each STUFEN as n, k (n)}<button class="chip" role="radio" aria-checked={stufe === k + 1} disabled={modus !== 'computer'} onclick={() => { stufe = k + 1; merken(); }}>{t(n)}</button>{/each}</div></div>
    <button class="knopf gross" onclick={starten}>{t('gr.starten')}</button>
  </div>
{:else if s}
  <div class="spiel">
    <div class="spieler" style:--n={s.n}>
      {#each s.spieler as p, i (i)}
        <div class="sp" class:dran={i === s.aktiv && s.phase !== 'ende' && s.phase !== 'rundenende'}>
          <span class="sname">{namen[i]}{#if arten[i] !== 'mensch'}<small> · {t(STUFEN[Number(arten[i]) - 1]!)}</small>{/if}</span>
          <span class="srunde zahl">{geld(p.runde)}</span>
          <span class="skonto zahl">{t('gr.konto', geld(p.gesamt))}<span class="joker" class:hat={p.joker > 0} aria-label={t('gr.jokerAnz', p.joker)}>★{p.joker > 1 ? p.joker : ''}</span></span>
        </div>
      {/each}
    </div>

    <div class="wand" aria-label={t('gr.wand')}>
      {#each zellen as zeile, y (y)}
        {#each zeile as c, x (`${s.nr}-${y}-${x}`)}
          <span class="zelle {c.art}" class:offen={c.art === 'b' && sichtbar(c.z)} style:--v="{verzug.get(`${y}-${x}`) ?? 0}ms" aria-hidden="true">{c.art === 'z' || (c.art === 'b' && sichtbar(c.z)) ? c.z : ''}</span>
        {/each}
      {/each}
    </div>
    <p class="kategorie"><span>{s.raetsel[s.nr]!.kategorie}</span><span class="leise zahl">{t('gr.raetselVon', s.nr + 1, s.raetsel.length)}</span></p>
    <p class="nur-leser" aria-live="polite">{meldung}</p>
    <div class="status"><p class="m1">{meldung}</p><p class="m2 leise">{aufforderung()}</p></div>

    <button class="knopf drehen" onclick={() => void radAuf(true)} disabled={!kannDrehen}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9" /><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" stroke-width="1.4" /></svg>
      {t('gr.amRadDrehen')}</button>

    <div class="tastatur" role="group" aria-label={t('gr.buchstaben')}>
      {#each TASTEN as zeile, r (r)}
        {#each zeile as b (b)}
          {@const vokal = VOKALE.includes(b)}
          <button class="taste" class:vokal class:weg={s.gerufen.includes(b)} disabled={!tasteAn(b)} onclick={() => taste(b)} aria-label={vokal ? t('gr.vokalFuer', b, preis) : b}>
            {b}{#if vokal}<small class="preis zahl">{preis ? preis : t('gr.frei')}</small>{/if}</button>
        {/each}
      {/each}
      <button class="taste loesen" disabled={!kannLoesen} onclick={loesenAuf}>{t('gr.loesen')}</button>
    </div>
    <p class="leise hinweis">{t('gr.hinweis', KONSONANTEN.length - KONSONANTEN.filter((k) => s!.gerufen.includes(k)).length, geld(preis), geld(PRAEMIE))}</p>
  </div>

  <!-- Ebene: Rad -->
  <div class="ebene" class:offen={radOffen} inert={!radOffen}>
    <div class="radkarte" bind:this={radFlaeche}>
      <Rad bind:this={radKomp} {felder} wartet={radWartet} onschwung={(v) => void drehen(v)} />
      <p class="radtext" aria-live="polite">{radText}</p>
      <div class="radknoepfe" style:visibility={radWartet ? "visible" : "hidden"}>
        <button class="knopf" disabled={!radWartet} onclick={() => void drehen(1)}>{t('gr.drehen')}</button>
        <button class="knopf leise" disabled={!radWartet} onclick={() => (radOffen = false)}>{t('app.zurueck')}</button>
      </div>
    </div>
  </div>

  <!-- Ebene: Lösen -->
  <div class="blatt" class:offen={loesenOffen} inert={!loesenOffen}>
    <form onsubmit={loesenAbschicken}>
      <label for="gr-loesung"><b>{t('gr.deineLoesung')}</b> <span class="leise">· {s.raetsel[s.nr]!.kategorie}</span></label>
      <input id="gr-loesung" bind:this={feldEl} bind:value={eingabe} autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" maxlength="120" />
      <div class="reihe"><button class="knopf" type="submit" disabled={!eingabe.trim()}>{t('gr.pruefen')}</button><button class="knopf leise" type="button" onclick={() => (loesenOffen = false)}>{t('app.zurueck')}</button></div>
    </form>
  </div>

  <!-- Ebene: Runde gelöst / Partie zu Ende -->
  <div class="blatt" class:offen={(s.phase === 'rundenende' || s.phase === 'ende') && !beschaeftigt} inert={!((s.phase === 'rundenende' || s.phase === 'ende') && !beschaeftigt)}>
    {#if s.phase === 'ende'}
      {@const sieger = regeln.ende(s)?.sieger ?? []}
      <h3>{sieger.length > 1 ? t('gr.unentschieden') : m('gr.gewinnt', sieger[0] ?? 0)}</h3>
    {:else}
      <h3>{t('gr.geloestText', s.raetsel[s.nr]!.text)}</h3>
    {/if}
    <ol class="rang">{#each rangliste as r (r.i)}<li><span>{r.name}</span><span class="zahl">{geld(r.gesamt)}</span></li>{/each}</ol>
    <div class="reihe">
      {#if s.phase === 'ende'}<button class="knopf" onclick={starten}>{t('quiz.neuePartie')}</button><button class="knopf leise" onclick={() => (ansicht = 'start')}>{t('einst.titel')}</button>
      {:else}<button class="knopf" onclick={() => void ausfuehren({ t: 'weiter' })}>{t('gr.naechstes')}</button>{/if}
    </div>
  </div>
{/if}

<style>
  .start { display: grid; gap: var(--a3); max-width: 560px; width: 100%; margin: 0 auto; }
  .kopfkarte h2 { margin: 0 0 var(--a2); font-size: 22px; }
  .kopfkarte p { margin: 0; line-height: 1.5; }
  .gruppe { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--a2); }
  .gruppe button { display: grid; gap: 2px; text-align: left; padding: var(--a3); min-height: 72px; border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); cursor: pointer; align-content: center; }
  .gruppe button small { color: var(--leise); }
  .gruppe button[aria-checked='true'] { border-color: var(--akzent); background: var(--flaeche2); }
  .zeile { display: grid; grid-template-columns: minmax(72px, auto) minmax(0, 1fr); align-items: center; gap: var(--a2); }
  .zeile.aus { opacity: .45; }
  .beschr { font-weight: 700; font-size: 14px; color: var(--leise); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { min-height: var(--ziel); min-width: var(--ziel); padding: 0 var(--a3); border-radius: 999px; border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); cursor: pointer; font-weight: 600; }
  .chip[aria-checked='true'] { background: var(--text); color: var(--grund); border-color: var(--text); }
  .chip[disabled] { cursor: default; }
  .gross { min-height: 56px; font-size: 18px; margin-top: var(--a2); }

  .spiel { display: grid; gap: var(--a2); max-width: 640px; width: 100%; margin: 0 auto; padding-bottom: var(--a4); }
  .spieler { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 6px; }
  .sp { display: grid; gap: 0; padding: 6px var(--a2); border-radius: var(--r2); background: var(--flaeche); border: 2px solid var(--linie); min-width: 0; transition: border-color var(--dauer), background var(--dauer); }
  .sp.dran { border-color: var(--akzent); background: color-mix(in srgb, var(--akzent) 10%, var(--flaeche)); }
  .sname { font-size: 13px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sname small { font-weight: 400; color: var(--leise); }
  .srunde { font-size: 22px; font-weight: 800; line-height: 1.15; }
  .skonto { font-size: 12px; color: var(--leise); display: flex; justify-content: space-between; gap: 4px; }
  .joker { color: transparent; font-size: 13px; }
  .joker.hat { color: #E9B23C; font-weight: 800; }

  /* Ratewand: 4 × 14 Felder, Fernsehgrün, weiße Täfelchen */
  .wand { display: grid; grid-template-columns: repeat(14, 1fr); gap: 3px; padding: 8px; border-radius: var(--r2); background: #0B3B32; box-shadow: inset 0 0 0 3px #E9B23C, 0 8px 20px rgb(0 0 0 / .2); perspective: 600px; }
  .zelle { aspect-ratio: 4 / 5; border-radius: 3px; display: grid; place-items: center; font-weight: 900; font-size: clamp(12px, 4.4vw, 26px); line-height: 1; color: #111; font-family: var(--schrift); }
  .zelle.aus { background: #15574A; }
  .zelle.b, .zelle.z { background: #FAFAF6; box-shadow: inset 0 -2px 0 rgb(0 0 0 / .12); }
  .zelle.b:not(.offen) { background: #FAFAF6; }
  .zelle.offen { animation: wende 460ms both; animation-delay: var(--v); }
  @keyframes wende { 0% { transform: rotateY(0); background: #FAFAF6; color: transparent; } 45% { transform: rotateY(90deg); background: #7DD3FC; color: transparent; } 55% { transform: rotateY(90deg); color: #111; } 100% { transform: rotateY(0); background: #FAFAF6; color: #111; } }
  @media (prefers-reduced-motion: reduce) { .zelle.offen { animation: none; } }
  .kategorie { display: flex; justify-content: space-between; align-items: center; margin: 0; min-height: 28px; font-weight: 800; letter-spacing: .02em; }
  .kategorie span:first-child { background: #0B3B32; color: #FFF6D8; padding: 3px 12px; border-radius: 999px; font-size: 14px; }
  .kategorie .zahl { font-weight: 400; font-size: 13px; }
  .status { min-height: 64px; display: grid; align-content: center; gap: 2px; }
  .status p { margin: 0; line-height: 1.35; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .m1 { font-weight: 700; min-height: 1.35em; }
  .m2 { font-size: 14px; min-height: 1.35em; }
  .drehen { min-height: 52px; font-size: 17px; gap: var(--a2); width: 100%; }
  .tastatur { display: grid; grid-template-columns: repeat(8, 1fr); gap: 5px; }
  .taste { position: relative; min-height: 46px; border-radius: var(--r1); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); font-size: 18px; font-weight: 800; cursor: pointer; padding: 0; transition: background var(--dauer), opacity var(--dauer); }
  .taste.vokal { background: color-mix(in srgb, #3B82F6 14%, var(--flaeche)); }
  .taste .preis { position: absolute; bottom: 1px; left: 0; right: 0; font-size: 9px; font-weight: 600; color: var(--leise); }
  .taste[disabled] { opacity: .5; cursor: default; }
  .taste.weg { opacity: .2; text-decoration: line-through; }
  .taste.loesen { grid-column: span 3; font-size: 16px; background: var(--akzent); border-color: var(--akzent); color: var(--auf-akzent); }
  .hinweis { margin: 0; font-size: 12px; text-align: center; min-height: 1.4em; }

  .ebene { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; background: rgb(0 0 0 / .55); opacity: 0; visibility: hidden; transition: opacity 220ms, visibility 0s linear 220ms; padding: var(--a3); }
  .ebene.offen { opacity: 1; visibility: visible; transition: opacity 220ms, visibility 0s; }
  .radkarte { display: grid; justify-items: center; gap: var(--a2); background: var(--flaeche); border-radius: var(--r4); padding: var(--a4); box-shadow: 0 20px 50px rgb(0 0 0 / .35); transform: scale(.96); transition: transform 260ms cubic-bezier(.2, .8, .2, 1); }
  .ebene.offen .radkarte { transform: none; }
  .radtext { margin: 0; min-height: 1.5em; font-size: 22px; font-weight: 900; text-align: center; }
  .radknoepfe { display: flex; gap: var(--a2); min-height: 48px; }

  .blatt { position: fixed; left: 0; right: 0; bottom: 0; z-index: 25; max-width: 640px; margin: 0 auto; background: var(--flaeche); border-radius: var(--r3) var(--r3) 0 0; border: 2px solid var(--linie); border-bottom: 0;
    box-shadow: 0 -10px 30px rgb(0 0 0 / .25); padding: var(--a4) var(--a4) calc(var(--a4) + env(safe-area-inset-bottom));
    transform: translateY(105%); visibility: hidden; transition: transform 280ms cubic-bezier(.2, .8, .2, 1), visibility 0s linear 280ms; }
  .blatt.offen { transform: none; visibility: visible; transition: transform 280ms cubic-bezier(.2, .8, .2, 1), visibility 0s; }
  .blatt h3 { margin: 0 0 var(--a3); font-size: 19px; }
  .blatt form { display: grid; gap: var(--a3); }
  .blatt input { min-height: 52px; border-radius: var(--r1); border: 2px solid var(--linie); background: var(--flaeche2); color: var(--text); padding: 0 var(--a3); font: inherit; font-size: 20px; font-weight: 700; text-transform: uppercase; }
  .reihe { display: flex; gap: var(--a2); flex-wrap: wrap; }
  .rang { margin: 0 0 var(--a3); padding: 0; list-style: none; display: grid; gap: 4px; counter-reset: r; }
  .rang li { display: flex; justify-content: space-between; padding: 6px var(--a3); background: var(--flaeche2); border-radius: var(--r1); font-weight: 700; }
</style>
