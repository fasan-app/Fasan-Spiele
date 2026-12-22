<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Buzzer (Entwurf A „Fläche“, Nutzer 07.12.): wer zuerst nach dem Signal drückt, gewinnt. Nur online: Raum, Lobby und
     Mitspieler wie bei allen Online-Spielen; eine Partie der Zugkette ist eine Runde (Teilnehmer und Nummer stehen dort für alle gleich),
     die Zeiten laufen in netz/buzzer.ts. Die Fläche zeigt nur den Stand und meldet den Druck mit dem Zeitstempel des Ereignisses. -->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { t } from '../../texte';
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import BuzzerFlaeche from '../../ui/BuzzerFlaeche.svelte';
  import OnlineWahl, { vorwaermen } from '../../app/netz/OnlineWahl.svelte';
  import OnlineSpiel from '../../app/netz/OnlineSpiel.svelte';
  import { onlineRaum } from '../../app/netz/kontext';
  import { OnlineRaum } from '../../app/netz/raum.svelte';
  import { melde } from '../../ui/rueckmeldung';
  import type { BuzzerRaum, BuzzerStand } from '../../netz/buzzer';
  import { buzzerRegeln, type BuzzerZustand, type BuzzerZug } from './regeln';

  const raumTag = onlineRaum();
  let onlineWahl: OnlineWahl | undefined = $state();
  let onlineKnopf = $state('');
  const raum = new OnlineRaum<BuzzerZustand, BuzzerZug>('buzzer', buzzerRegeln, { min: 2, max: 8 });
  const farben = ['#C2410C', '#1D4E89', '#009E73', '#8E44AD', '#E9B23C', '#D55E00', '#56B4E9', '#2B2B2B'];

  let br: BuzzerRaum | null = null;
  let abBeobachten: (() => void) | null = null;
  let stand = $state.raw<BuzzerStand | null>(null);
  let nr = -1, partieKennung = '';
  let fertigGemeldet = '';
  let fertigUhr: ReturnType<typeof setTimeout> | undefined;
  const ol = $derived(raum.lage);

  /** Raumschlüssel → Anzeigename und Farbe (Teilnehmer der Lobby, sonst „Spieler n“ nach Sitz) */
  const teilnehmerVon = (pub: string) => ol?.teilnehmer.find((x) => x.pub === pub);
  const name = (pub: string) => { const x = teilnehmerVon(pub); return x?.ich ? t('buzz.du') : x?.name || t('gr.spieler', String((ol?.stand.kopf?.spieler.indexOf(pub) ?? 0) + 1)); };
  const farbe = (pub: string) => farben[(teilnehmerVon(pub)?.farbe ?? Math.max(0, ol?.stand.kopf?.spieler.indexOf(pub) ?? 0)) % farben.length]!;

  onMount(() => {
    if (raumTag) void raum.oeffnen(raumTag); else void vorwaermen('buzzer');
    return () => { clearTimeout(fertigUhr); abBeobachten?.(); abBeobachten = null; raum.zerstoeren(); };
  });

  /** Neue Partie im Raum = neue Runde: gleiche Nummer und Teilnehmer auf allen Geräten, aus dem Kopf der Partie */
  $effect(() => {
    const l = ol;
    const kopf = l?.stand.kopf;
    if (!l || l.phase !== 'laeuft' || !kopf || kopf.partie === partieKennung) return;
    const rb = br ?? (br = raum.buzzer({
      frage: (_n, sichtbar) => { void tick().then(() => requestAnimationFrame((ts) => sichtbar(performance.timeOrigin + ts))); },
    }));
    if (!rb) return;
    partieKennung = kopf.partie;
    nr = Number(kopf.partie.slice(kopf.partie.lastIndexOf('/') + 1));
    const meine = nr;
    stand = null;
    abBeobachten?.();
    abBeobachten = rb.beobachten((s) => { if (s.nr === meine) stand = s; });
    void rb.abgleich().then(() => rb.runde(meine, kopf.spieler)).then((s) => { if (meine === nr) stand = s; }).catch(() => { /* Runde ungültig: Lobby zeigt den Grund */ });
  });

  /** Sobald die Runde fertig ist, beendet ein Mitspieler die Partie; dann geht „Nächste Runde“ (Start durch die Lobby) */
  $effect(() => {
    const l = ol, s = stand;
    if (!l || !s || s.phase === 'warten' || s.phase === 'frage') return;
    if (s.phase !== 'fertig' && s.phase !== 'abgebrochen') return;
    const kopf = l.stand.kopf;
    if (!kopf || fertigGemeldet === kopf.partie) return;
    fertigGemeldet = kopf.partie;
    // gestaffelt nach Platz: meist beendet Platz 0; fällt er aus, übernimmt der nächste (doppelte Züge verwirft die Zugkette)
    const platz = l.meinPlatz;
    if (platz === null) return;
    fertigUhr = setTimeout(() => { if (!raum.lage?.stand.ende) raum.zug('fertig'); }, platz * 1500);
  });

  /** Rückmeldung: Ton und Vibration bei Signal und Ergebnis, nie vor dem Druck (kein Vorsprung durch Ton) */
  let letztePhase = '';
  $effect(() => {
    const p = stand ? `${stand.nr}/${stand.phase}` : '';
    if (p === letztePhase) return;
    letztePhase = p;
    if (stand?.phase === 'fertig' && stand.ergebnis?.sieger === stand.ich) melde('gut'); // je Runde kurz, die Fanfare gehört ans Partieende
  });

  function druck(zeitpunkt: number) { if (br && stand) br.druecken(stand.nr, zeitpunkt); }
  const startbar = $derived(false);
</script>

{#if raumTag}
  <OnlineSpiel lage={ol} link={raum.link} fehlt={raum.fehlt} spielId="buzzer" zeile1={stand ? t('buzz.runde', String(stand.nr)) : t('buzz.titel')} zeile2=""
    bereit={(b) => raum.bereit(b)} starten={() => raum.starten()} verlassen={() => void raum.verlassen(raumTag)} erneut={() => raum.wecken()}>
    {#snippet flaeche()}
      <BuzzerFlaeche {stand} {name} {farbe} ausgleich={true} {startbar} onDruck={druck} />
    {/snippet}
  </OnlineSpiel>
{:else}
  <Vorschalt spielen={() => void onlineWahl?.weiter()} spielenText={onlineKnopf || undefined}>
    {#snippet optionen()}
      <OnlineWahl bind:this={onlineWahl} spielId="buzzer" bind:knopfText={onlineKnopf} />
    {/snippet}
  </Vorschalt>
{/if}
