<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Buzzer-Fläche (Entwurf A „Fläche“, Nutzer 07.12.): reine Anzeige zu einem BuzzerStand. Die ganze große Fläche ist der Knopf;
     Zustand steht immer als Wort und Zeichen da, nie nur als Farbe. Nichts pulsiert, nichts springt (Plätze bleiben). Der Druck wird mit dem
     Zeitstempel des Ereignisses gemeldet (gleiche Uhr wie performance.now), nicht mit „jetzt“ nach der Verarbeitung. -->
<script lang="ts">
  import { t } from '../texte';
  import type { BuzzerStand } from '../netz/buzzer';
  import type { Ausschluss } from '../kern/reaktion';

  let { stand, name, farbe, ausgleich = true, obergrenzeMs = 150, startbar = false, onStart, onDruck, onNaechste, onVerlassen, onBeenden }: {
    stand: BuzzerStand | null;
    name: (pub: string) => string;
    farbe: (pub: string) => string;
    ausgleich?: boolean;
    obergrenzeMs?: number;
    /** nur wer die Runde starten darf, sieht „Runde starten“ */
    startbar?: boolean;
    onStart?: () => void;
    /** zeitpunkt auf der Uhr performance.timeOrigin + performance.now() */
    onDruck: (zeitpunkt: number) => void;
    onNaechste?: () => void;
    onVerlassen?: () => void;
    onBeenden?: () => void;
  } = $props();

  const phase = $derived(stand?.phase ?? 'festlegen');
  const druck = $derived(stand?.meinDruck ?? null);
  /** Ansicht: bereit | warte | jetzt | gedrueckt | frueh | gesperrt | ergebnis | abbruch */
  const ansicht = $derived.by(() => {
    if (!stand) return 'bereit';
    if (phase === 'abgebrochen') return 'abbruch';
    if (phase === 'auswerten' || phase === 'fertig') return 'ergebnis';
    if (druck?.art === 'frueh') return 'frueh';
    if (druck?.art === 'gesperrt') return 'gesperrt';
    if (druck?.art === 'zeit') return 'gedrueckt';
    if (phase === 'frage') return 'jetzt';
    if (phase === 'warten') return 'warte';
    return 'bereit';
  });
  const meineZeit = $derived(druck?.art === 'zeit' ? druck.zeitMs : null);
  const aktiv = $derived(ansicht === 'jetzt' || ansicht === 'warte');

  /** 0,1-ms-Genauigkeit ohne Zahlenformat des Browsers: Sprache und Komma kommen aus dem Text */
  function ms(x: number): string {
    const n = Math.round(x * 10);
    return t('buzz.zeit', String(Math.floor(n / 10)), String(n % 10));
  }
  function druecke(zeitpunkt: number) { if (aktiv) onDruck(zeitpunkt); }
  function zeiger(e: PointerEvent) { e.preventDefault(); druecke(performance.timeOrigin + e.timeStamp); }
  function taste(e: KeyboardEvent) {
    if (e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return;
    e.preventDefault(); druecke(performance.timeOrigin + e.timeStamp);
  }

  const dabeiAnzahl = $derived(stand?.teilnehmer.length ?? 0);
  const band = $derived.by(() => {
    switch (ansicht) {
      case 'warte': return ['⏳', t('buzz.warteBand')];
      case 'jetzt': return ['▲', t('buzz.jetztBand')];
      case 'gedrueckt': return ['✓', t('buzz.gedrueckBand')];
      case 'frueh': return ['✕', t('buzz.fruehBand')];
      case 'gesperrt': return ['✕', t('buzz.gesperrtBand')];
      case 'abbruch': return ['!', stand?.abbruch ? t(`buzz.abbruch.${stand.abbruch.grund}`) : ''];
      case 'ergebnis': return stand?.ergebnis?.sieger ? ['🏆', t('buzz.sieger', name(stand.ergebnis.sieger))] : ['•', t('buzz.keinSieger')];
      default: return stand?.neuGeladen ? ['!', t('buzz.neuGeladen')] : ['✓', phase === 'festlegen' || phase === 'aufdecken' ? t('buzz.vorbereiten') : t('buzz.bereitAlle', String(dabeiAnzahl)) + ' ' + t(ausgleich ? 'buzz.ausgleichAn' : 'buzz.ausgleichAus')];
    }
  });
  function grundText(g: Ausschluss): string {
    return g === 'zu-spaet' ? t('buzz.zuSpaet') : g === 'frueh' ? t('buzz.zuFrueh') : t('buzz.nichtGewertet');
  }
  /** Ergebnisliste: Gewertete nach Zeit, danach Ausgeschlossene, danach wer nicht gedrückt hat */
  const zeilen = $derived.by(() => {
    const e = stand?.ergebnis;
    if (!e || !stand) return [] as { pub: string; text: string; platz: number | null }[];
    const z: { pub: string; text: string; platz: number | null }[] = e.rangfolge.map((r, i) => ({ pub: r.von, text: ms(r.zeitMs), platz: i + 1 }));
    const gesehen = new Set(z.map((x) => x.pub));
    for (const a of e.ausgeschlossen) if (!gesehen.has(a.von)) { gesehen.add(a.von); z.push({ pub: a.von, text: grundText(a.grund), platz: null }); }
    for (const p of stand.teilnehmer) if (!gesehen.has(p)) { gesehen.add(p); z.push({ pub: p, text: t('buzz.keinDruck'), platz: null }); }
    return z;
  });
  const spieler = $derived(stand?.teilnehmer ?? []);
</script>

<div class="bz">
  <p class="band" aria-live="polite"><span class="sy" aria-hidden="true">{band[0]}</span><span>{band[1]}</span></p>

  {#if ansicht !== 'ergebnis'}
    <div class="raster">
      {#each spieler as p (p)}
        <div class="sp"><span class="pt" style:background={farbe(p)}></span><b>{name(p)}</b>
          <span class="stat">{ansicht === 'bereit' ? '✓ ' + t('buzz.bereit') : '● ' + t('buzz.dabei')}</span></div>
      {/each}
    </div>
    <button class="pad spielflaeche" class:jetzt={ansicht === 'jetzt'} class:warte={ansicht === 'warte'} disabled={!aktiv}
      onpointerdown={zeiger} onkeydown={taste} aria-label={t(ansicht === 'jetzt' ? 'buzz.jetzt' : 'buzz.warte')}>
      <span class="gross">{t(ansicht === 'jetzt' ? 'buzz.jetzt' : ansicht === 'warte' ? 'buzz.warte' : ansicht === 'gedrueckt' ? 'buzz.gedrueckt' : ansicht === 'frueh' ? 'buzz.frueh' : ansicht === 'gesperrt' ? 'buzz.gesperrt' : 'buzz.bereitFrage')}</span>
      <span class="hinweis">{ansicht === 'jetzt' ? t('buzz.jetztHinweis') : ansicht === 'warte' ? t('buzz.warteHinweis') : ansicht === 'gedrueckt' && meineZeit !== null ? t('buzz.meineZeit', ms(meineZeit)) : ansicht === 'bereit' ? t('buzz.bereitHinweis') : ''}</span>
    </button>
    <div class="fuss">
      {#if ansicht === 'bereit' && startbar && stand}<button class="knopf gross-knopf" onclick={onStart}>{t('buzz.start')}</button>
      {:else if onVerlassen}<button class="knopf leise" onclick={onVerlassen}>{t('buzz.verlassen')}</button>{/if}
    </div>
  {:else}
    <div class="liste">
      {#each zeilen as z (z.pub)}
        <div class="rang" class:sieg={z.platz === 1}>
          <span class="nr">{z.platz ?? '–'}</span><span class="pt" style:background={farbe(z.pub)}></span><b>{name(z.pub)}</b>
          <span class="zt" class:leise={z.platz === null}>{z.text}</span>
        </div>
      {/each}
      <div class="band erkl"><b>{t('buzz.gerechnet')}</b><span class="leise">{t('buzz.gerechnetText', String(obergrenzeMs))}</span></div>
    </div>
    <div class="fuss">
      {#if onNaechste}<button class="knopf gross-knopf" onclick={onNaechste}>{t('buzz.naechste')}</button>{/if}
      {#if onBeenden}<button class="knopf leise" onclick={onBeenden}>{t('buzz.beenden')}</button>{/if}
    </div>
  {/if}
  {#if ansicht === 'abbruch'}
    <div class="fuss">
      {#if onNaechste}<button class="knopf gross-knopf" onclick={onNaechste}>{t('buzz.naechste')}</button>{/if}
      {#if onBeenden}<button class="knopf leise" onclick={onBeenden}>{t('buzz.beenden')}</button>{/if}
    </div>
  {/if}
</div>

<style>
  .bz { display: flex; flex-direction: column; gap: var(--a2); flex: 1; min-height: 0; }
  .band { margin: 0; display: flex; gap: var(--a2); align-items: center; background: var(--flaeche); border: 1px solid var(--linie); border-radius: var(--r2); padding: var(--a2); min-height: 48px; font-size: 15px; }
  .band .sy { flex: none; width: 20px; text-align: center; }
  .erkl { flex-direction: column; align-items: flex-start; gap: var(--a1); font-size: 14px; }
  .raster { display: grid; grid-template-columns: 1fr 1fr; gap: var(--a2); }
  .sp { display: flex; align-items: center; gap: var(--a2); background: var(--flaeche); border: 1px solid var(--linie); border-radius: var(--r2); padding: var(--a1) var(--a2); min-height: 40px; font-size: 15px; min-width: 0; }
  .sp b { overflow-wrap: anywhere; }
  .pt { width: 12px; height: 12px; border-radius: 50%; flex: none; }
  .stat { margin-left: auto; font-size: 13px; white-space: nowrap; }
  .pad { flex: 1; min-height: 160px; border-radius: var(--r3); background: var(--flaeche2); color: var(--text); border: 2px solid var(--linie); display: flex; flex-direction: column; gap: var(--a2); align-items: center; justify-content: center; text-align: center; padding: var(--a4); font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .pad:disabled { cursor: default; opacity: 1; color: var(--text); }
  .pad.warte { border: 2px dashed var(--leise); }
  .pad.jetzt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); }
  .gross { font-size: 32px; font-weight: 700; line-height: 1.1; }
  .pad.jetzt .gross { font-size: 56px; font-weight: 800; letter-spacing: 1px; }
  .hinweis { font-size: 15px; }
  .pad:not(.jetzt) .hinweis { color: var(--leise); }
  .fuss { display: flex; flex-direction: column; gap: var(--a2); margin-top: auto; position: sticky; bottom: 0; }
  .gross-knopf { min-height: 56px; font-size: 17px; }
  .liste { display: flex; flex-direction: column; gap: var(--a2); flex: 1; }
  .rang { display: flex; align-items: center; gap: var(--a2); background: var(--flaeche); border: 1px solid var(--linie); border-radius: var(--r2); padding: var(--a2); min-height: 48px; }
  .rang.sieg { border: 2px solid var(--akzent); }
  .nr { width: 24px; text-align: center; font-weight: 700; }
  .zt { margin-left: auto; font-weight: 600; font-variant-numeric: tabular-nums; }
  .zt.leise { font-weight: 400; font-size: 14px; }
</style>
