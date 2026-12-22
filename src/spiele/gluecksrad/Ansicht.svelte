<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Glücksrad wie im Fernsehen: Ratewand mit Buchstabenfeldern, drei Spieler, Rad mit Beträgen, Bankrott, Aussetzen
     und Joker. Konsonanten raten, Vokale kaufen, lösen. Gegen den Computer (5 Stufen) oder zu mehreren an einem Gerät.
     Alle Flächen haben feste Plätze: Das Rad und die Lösungseingabe erscheinen als eigene Ebene darüber, nichts verschiebt sich. -->
<script lang="ts">
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Blatt from '../../ui/Blatt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import Regelwahl from '../../ui/Regelwahl.svelte';
  import { tick, untrack } from 'svelte';
  import { regeln, rad, tafel, wand, KONSONANTEN, VOKALE, VOKAL_PREIS, VARIANTEN, wertungsKlasse, konsonantenOffen, vokalPreis, type S, type Z } from './regeln';
  import { PREISE, BONUS_SEKUNDEN, ZEITSIGNAL_SEKUNDEN, SUPER_BEGRIFFE, RISIKO_GEWINN, ERNSTL, FRAGEN, losAus, superSekunden } from './zusatz';
  import { klasse as klasseVon, gewertet, type Regelsatz } from '../../kern/varianten';
  import { buchen, bilanz as bilanzLesen, type Bilanz } from '../../kern/wertung';
  import { sicher, klassenName, vorsatz } from '../../ui/regelwahl';
  import { BLATT_PHASEN } from './bedienung';
  import { kiZug, STUFEN } from './ki';
  import { RAETSEL, type Raetsel } from './raetsel';
  import Rad, { type RadFeld } from '../../ui/rad/Rad.svelte';
  import { klemme, GESTE_MIN, RAUSCHEN } from '../../ui/rad/physik';
  import { Strom } from '../../kern/zufall';
  import { melde, meldeEnde, spieleTon, spieleKlang, tonBereit } from '../../ui/rueckmeldung';
  import { protokolliere } from '../../kern/protokoll';
  import { konfetti, ruetteln, still } from '../../ui/effekte';
  import { lesen, schreiben } from '../../kern/speicher';
  import { t, gross, format, type Schluessel } from '../../texte';

  type Art = 'mensch' | number;
  const TASTEN = ['ABCDEFGH', 'IJKLMNOP', 'QRSTUVWX', 'YZÄÖÜ'].map((z) => z.split(''));
  const geld = (n: number) => format(n);
  const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const KI_OMEGA_MIN = 800, KI_OMEGA_SPANNE = 1800; // Schwung des Computers: wie eine mittlere bis kräftige Wischgeste

  let modus: 'computer' | 'geraet' = $state('computer'), anzahl = $state(3), stufe = $state(3);
  let ansicht: 'start' | 'spiel' = $state('start');
  let s = $state<S | null>(null), namen: string[] = $state([]), arten: Art[] = $state([]);
  let radOffen = $state(false), radWartet = $state(false), radMensch = $state(false), radText = $state(''), beschaeftigt = $state(false);
  let loesenOffen = $state(false), eingabe = $state(''), meldung = $state(''), feldEl: HTMLInputElement | undefined = $state();
  let hatAufnahme = $state(false), wiederOffen = $state(false);
  let radKomp: Rad | undefined = $state(), radFlaeche: HTMLElement | undefined = $state();
  let gesehen: string[] = $state([]), kiStrom = Strom.frisch();
  // Regelsatz (A31): gewählt auf der Vorschaltseite, geht beim Start in `optionen.regelsatz`; Wertung nur gegen den Computer
  const VORS = vorsatz('gluecksrad');
  let satz: Regelsatz = $state(sicher(VARIANTEN, {}));
  const klasse = $derived(klasseVon(VARIANTEN, satz));
  let standB: Bilanz | null = $state(null);
  /** Was nach Partieende gebucht wurde: Klasse und neue Bilanz, oder der Grund, warum nicht */
  let gebucht: { art: 'frei' | 'geraet' } | { art: 'gewertet'; klasse: string; b: Bilanz } | null = $state(null);
  $effect(() => {
    const k = klasse; standB = null;
    if (gewertet(k)) void bilanzLesen('gluecksrad', k).then((b) => { if (k === untrack(() => klasse)) standB = b; });
  });

  void (async () => {
    const e = await lesen<{ modus?: 'computer' | 'geraet'; anzahl?: number; stufe?: number }>('gluecksrad/einstellung');
    if (e?.modus) modus = e.modus;
    if (e?.anzahl === 2 || e?.anzahl === 3) anzahl = e.anzahl;
    if (e?.stufe && e.stufe >= 1 && e.stufe <= 5) stufe = e.stufe;
    gesehen = (await lesen<string[]>('gluecksrad/gesehen')) ?? [];
  })();
  const merken = () => void schreiben('gluecksrad/einstellung', { modus, anzahl, stufe });

  /** So viele Rätsel wie Runden, aus verschiedenen Kategorien; noch nicht gespielte zuerst. Fehlen Kategorien, füllen gleiche auf. */
  function raetselWaehlen(z: Strom, n: number): Raetsel[] {
    const frisch = z.mische(RAETSEL.filter((r) => !gesehen.includes(r.text))), alt = z.mische(RAETSEL.filter((r) => gesehen.includes(r.text)));
    const wahl: Raetsel[] = [];
    for (const r of [...frisch, ...alt]) { if (!wahl.some((w) => w.kategorie === r.kategorie)) wahl.push(r); if (wahl.length === n) break; }
    for (const r of [...frisch, ...alt]) { if (wahl.length >= n) break; if (!wahl.includes(r)) wahl.push(r); }
    return wahl;
  }
  function starten() {
    tonBereit(); merken();
    const z = Strom.frisch(), regelsatz = $state.snapshot(satz), raetsel = raetselWaehlen(z, Number(regelsatz.runden));
    gesehen = [...gesehen.filter((t) => !raetsel.some((r) => r.text === t)), ...raetsel.map((r) => r.text)].slice(-120);
    void schreiben('gluecksrad/gesehen', gesehen);
    arten = modus === 'computer' ? ['mensch', ...Array.from({ length: anzahl - 1 }, () => stufe)] : Array.from({ length: anzahl }, () => 'mensch' as const);
    namen = modus === 'computer' ? [t('gr.du'), ...Array.from({ length: anzahl - 1 }, (_, i) => t('gr.computer', i + 1))] : Array.from({ length: anzahl }, (_, i) => t('gr.spieler', i + 1));
    kiStrom = Strom.frisch();
    s = regeln.start(anzahl, { raetsel, beginner: z.zahl(anzahl), regelsatz });
    gebucht = null;
    meldung = m('gr.beginnt', s.aktiv);
    radOffen = loesenOffen = beschaeftigt = false; ansicht = 'spiel';
  }

  const ich = $derived(s ? arten[s.aktiv] === 'mensch' : false);
  const zellen = $derived(s ? tafel(wand(s).raetsel.text) ?? [] : []);
  const felder = $derived(rad(s?.nr ?? 0, s?.regelsatz));
  // Darstellung der Felder fürs gemeinsame Rad (ui/rad): Farben wie im Fernsehen, Sonderfelder schwarz, weiß, gold
  const RADFARBEN = ['#E5484D', '#F28C28', '#E9B23C', '#2BB673', '#14B8A6', '#3B82F6', '#6366F1', '#A855F7', '#EC4899'];
  const radFelder = $derived(felder.map((f, i): RadFeld => {
    const bunt = RADFARBEN[i % RADFARBEN.length]!;
    return {
      text: f.t === 'geld' ? String(f.betrag) : gross(t(`gr.feld.${f.t}`)), groesse: f.t === 'geld' ? 19 : 11.5, sperren: f.t !== 'geld',
      farbe: f.t === 'bankrott' ? '#111111' : f.t === 'aussetzen' ? '#F4F2EE' : f.t === 'joker' ? '#E9B23C' : bunt,
      schrift: f.t === 'aussetzen' || f.t === 'joker' || (f.t === 'geld' && bunt === '#E9B23C') ? '#1B1B1A' : '#FFFFFF',
    };
  }));
  const preis = $derived(s ? vokalPreis(s) : VOKAL_PREIS);
  /** Preis auf den Vokaltasten: im Vokal-Feld gratis */
  const tastenPreis = $derived(s && s.phase === 'vokalfrei' ? 0 : preis);
  const kannDrehen = $derived(!!s && ich && !beschaeftigt && regeln.erlaubt(s, { t: 'drehen', feld: 0 }));
  const kannLoesen = $derived(!!s && ich && !beschaeftigt && (s.phase === 'drehen' || s.phase === 'buchstabe' || s.phase === 'vokalfrei' || s.phase === 'pflicht'));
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
      else if (l.art === 'geloest') m.set(`${y}-${x}`, (k++) * 140);
    }));
    return m;
  });
  /** Täfelchen leuchtet auf, wenn es sich (nicht beim Laden) umgedreht hat: kurzes Aufglühen der Buchstabenfläche nach der Drehung */
  function leuchte(node: HTMLElement, p: { offen: boolean; v: number }) {
    let vorher = p.offen;
    return {
      update(n: { offen: boolean; v: number }) {
        if (n.offen && !vorher && !still()) {
          node.querySelector<HTMLElement>('.f1')?.animate(
            [{ background: '#FFF3B0', boxShadow: '0 0 14px 5px #FFD84A' }, { background: '#FFF3B0', boxShadow: '0 0 10px 3px #FFD84A', offset: 0.35 }, { background: '#FAFAF6', boxShadow: '0 0 0 0 #FFD84A00' }],
            { duration: 900, delay: n.v + 320, easing: 'ease-out', fill: 'backwards' });
        }
        vorher = n.offen;
      },
    };
  }
  const sichtbar = (z: string) => !!s && wand(s).gerufen.includes(z);
  /** Jede Wand (Rätsel, Bonus-, Superbegriff) hat eine eigene Kennung: Die Täfelchen werden neu gesetzt, nie umgedeutet. */
  const wandId = $derived(!s ? '' : (s.phase === 'bonus-wahl' || s.phase === 'bonus-raten' || s.phase === 'super') && s.zus ? `z${s.zus.art}${s.zus.nr}` : `r${s.nr}`);
  const rechts = $derived.by(() => {
    if (!s) return '';
    if ((s.phase === 'bonus-wahl' || s.phase === 'bonus-raten') && s.zus) return t('gr.zb.bonusTitel');
    if (s.phase === 'super' && s.zus) return t('gr.zb.begriff', Math.min(s.zus.nr + 1, SUPER_BEGRIFFE), SUPER_BEGRIFFE);
    return t('gr.raetselVon', s.nr + 1, s.raetsel.length);
  });

  function aufforderung(st: S | null = s): string {
    if (!st) return '';
    if (st.phase === 'rundenende' || st.phase === 'ende') return '';
    const n = namen[st.aktiv]!;
    if (arten[st.aktiv] !== 'mensch') return t('gr.istDran', n);
    const wer = modus === 'computer' ? t('gr.duBistDran') : t('gr.nameDuBistDran', n);
    switch (st.phase) {
      case 'vokalfrei': return t('gr.auf.vokalfrei', wer);
      case 'extradreh': return t('gr.auf.extradreh', wer);
      case 'pflicht': return t('gr.auf.pflicht', wer);
      case 'risiko-betrag': return t('gr.auf.risikoBetrag', wer);
      case 'risiko-antwort': return t('gr.auf.risikoAntwort', wer);
      case 'risiko-verdeckt': return t('gr.auf.risikoVerdeckt', wer);
      case 'zusatz-start': return t('gr.auf.zusatzStart', wer);
      case 'bonus-wahl': return t('gr.auf.bonusWahl', wer);
      case 'bonus-raten': return t('gr.auf.bonusRaten', wer, BONUS_SEKUNDEN);
      case 'super': return t('gr.auf.super', wer, superSekunden(st.n));
      default: break;
    }
    if (st.phase === 'buchstabe') return t(st.signal ? 'gr.auf.signalKonsonant' : 'gr.aufKonsonant', wer, geld(st.betrag));
    if (!konsonantenOffen(st).length) return st.spieler[st.aktiv]!.runde >= VOKAL_PREIS ? t('gr.aufVokaleFrei', wer, geld(VOKAL_PREIS)) : t('gr.aufNurLoesen', wer);
    return t('gr.aufDrehen', wer, geld(vokalPreis(st)));
  }
  /** Text mit Du-Form, wenn „du“ gemeint ist (Schlüssel „….du“) */
  const m = (k: string, wer: number, ...a: (string | number)[]) => t((du(wer) ? `${k}.du` : k) as Schluessel, namen[wer]!, ...a);
  function beschreibe(st: S): string {
    // Wartet ein Extradreh auf die Entscheidung, bleibt derselbe Spieler dran: dann steht noch kein „… ist dran“ da
    const weiter = namen[st.aktiv]!, l = st.letzte, w = st.wer, dran = (n: string) => (st.phase === 'extradreh' ? '' : ` ${t('gr.dran', n)}`);
    switch (l.art) {
      case 'geld': return m('gr.e.geld', w, geld(l.betrag));
      case 'bankrott': return `${m('gr.e.bankrott', w)}${dran(weiter)}`;
      case 'aussetzen': return `${m('gr.e.aussetzen', w)}${dran(weiter)}`;
      case 'joker': return m('gr.e.joker', w);
      case 'extradreh': return m('gr.e.extradreh', w);
      case 'extradreh-nein': return `${m('gr.e.extradrehNein', w)} ${t('gr.dran', weiter)}`;
      case 'zeitsignal': return t('gr.e.zeitsignal', geld(l.betrag));
      case 'treffer': return m('gr.e.treffer', w, l.anzahl, l.b, geld(l.gewinn));
      case 'fehlt': return st.signal ? t('gr.e.fehlt', l.b) : `${t('gr.e.fehlt', l.b)}${dran(weiter)}`;
      case 'vokal': return l.anzahl ? m('gr.e.vokal', w, l.b, l.anzahl) : st.signal ? t('gr.e.fehlt', l.b) : `${t('gr.e.fehlt', l.b)}${dran(weiter)}`;
      case 'geloest': return m('gr.e.geloest', w, geld(l.gewinn));
      case 'falsch': return `${t('gr.e.falsch', l.text)}${dran(weiter)}`;
      case 'neue-runde': return t('gr.e.neueRunde', weiter);
      case 'vokalfeld': return m(l.frei ? 'gr.e.vokalfeld' : 'gr.e.vokalfeldLeer', w);
      case 'ueberraschung': return m('gr.e.ueberraschung', w, t(PREISE[l.preis]!.text), geld(l.wert));
      case 'risiko-feld': return m('gr.e.risikoFeld', w);
      case 'risiko-leer': return m('gr.e.risikoLeer', w);
      case 'risiko-frage': return m('gr.e.risikoFrage', w, geld(l.betrag));
      case 'risiko-antwort': return l.richtig ? m('gr.e.risikoRichtig', w, geld(l.betrag)) : `${m('gr.e.risikoFalsch', w, geld(l.betrag))}${dran(weiter)}`;
      case 'risiko-verdeckt': return m('gr.e.risikoVerdeckt', w);
      case 'risiko-abgelehnt': return m('gr.e.risikoAbgelehnt', w);
      case 'risiko-aufgedeckt': return l.was === 'verlust' ? `${m('gr.e.risikoVerlust', w)}${dran(weiter)}` : m(l.was === 'verdoppeln' ? 'gr.e.risikoVerdoppeln' : 'gr.e.risikoGewinn', w, geld(l.delta));
      case 'zusatz-start': return l.was === 'bonus' ? m('gr.e.zusatzBonus', w) : t('gr.e.zusatzSuper');
      case 'bonus-gewaehlt': return t('gr.e.bonusGewaehlt');
      case 'bonus-ergebnis': return l.gewinn ? m('gr.e.bonusRichtig', w, l.text, geld(l.gewinn)) : t('gr.e.bonusFalsch', l.text);
      case 'super-richtig': return t('gr.e.superRichtig', l.geloest);
      case 'super-falsch': return t('gr.e.superFalsch', l.text);
      case 'super-zeit': return t('gr.e.superZeit', namen[l.slot]!);
      case 'super-ende': return l.gewonnen ? t('gr.e.superGewonnen', geld(l.jeder)) : t('gr.e.superVerloren');
      default: return '';
    }
  }

  /** Eine Protokollzeile je Zug: wer, welche Phase, was, mit Rätsel und Lösungsversuch (Fehlersuche, nur im Gerät). */
  function zugZeile(vor: S, z: Z, ergebnis: string): string {
    const kopf = `seat=${vor.aktiv + 1} phase=${vor.phase} puzzle=${vor.nr + 1} move=${z.t}`;
    const gerufen = vor.gerufen.length ? ` called=${vor.gerufen.join('')}` : '';
    if (z.t === 'loesen') return `${kopf} guess="${z.text}" solution="${vor.raetsel[vor.nr]!.text}" result=${ergebnis}${gerufen}`;
    if ('b' in z) return `${kopf} letter=${z.b} result=${ergebnis}${gerufen}`;
    if ('feld' in z) return `${kopf} field=${z.feld} result=${ergebnis}`;
    return `${kopf} result=${ergebnis}${gerufen}`;
  }

  /** Zug ausführen, danach Ton, Text und Wartezeit fürs Aufdecken */
  async function ausfuehren(z: Z) {
    if (!s || !regeln.erlaubt(s, z)) return;
    beschaeftigt = true;
    const t = regeln.ziehe(s, z);
    const vor = s;
    s = t; meldung = beschreibe(t);
    const l = t.letzte;
    protokolliere('gluecksrad', 'zug', zugZeile(vor, z, l.art));
    if (l.art === 'treffer' || (l.art === 'vokal' && l.anzahl)) {
      const n = l.anzahl;
      // jedes Täfelchen klackt und läutet in der Mitte seiner Drehung, immer derselbe hohe Ton wie im Fernsehen
      for (let k = 0; k < n; k++) setTimeout(() => spieleKlang('tafel'), 200 + k * 260);
      setTimeout(() => melde('gut'), 120 + n * 260);
      // alle Konsonanten gefunden: akustisches Signal wie im Studio
      if (!konsonantenOffen(t).length) setTimeout(() => spieleKlang('signal'), 500 + n * 260);
      await warte(380 + n * 260);
    } else if (l.art === 'zeitsignal') { spieleKlang('signal'); melde('falsch'); await warte(1500);
    } else if (l.art === 'fehlt' || l.art === 'falsch' || (l.art === 'vokal' && !l.anzahl)) { melde('falsch'); await warte(700); }
    else if (l.art === 'geloest') {
      const nl = verzug.size;
      for (let k = 0; k < nl; k++) setTimeout(() => spieleKlang('tafel', 0.8), 200 + k * 140);
      const vonMensch = arten[vor.aktiv] === 'mensch'; // löst der Computer, kein Jubel
      setTimeout(() => { meldeEnde(vonMensch); konfetti(110); }, 300 + nl * 140);
      await warte(1200 + nl * 140);
    }
    else await warte(250);
    if (t.phase === 'ende') { const sieger = regeln.ende(t)!.sieger; if (sieger.includes(0) && modus === 'computer') konfetti(160); void werten(t, sieger); }
    beschaeftigt = false;
  }

  /** Nach Partieende: gegen den Computer und mit Vorlage gewertet (kern/wertung.ts), freie Regelsätze und Partien am Gerät nie. */
  async function werten(st: S, sieger: number[]) {
    const k = wertungsKlasse(st);
    if (modus !== 'computer') { gebucht = { art: 'geraet' }; return; }
    if (!gewertet(k)) { gebucht = { art: 'frei' }; return; }
    const ausgang = !sieger.includes(0) ? 'niederlage' : sieger.length > 1 ? 'unentschieden' : 'sieg';
    const b = await buchen('gluecksrad', k, ausgang, st.spieler[0]!.gesamt);
    gebucht = b ? { art: 'gewertet', klasse: k, b } : { art: 'frei' };
  }

  /** Wiederholung der letzten Drehung: Rad im vollen Fokus, angehalten am Anfang (wie bei Vier gewinnt) */
  function wiederAuf() {
    if (beschaeftigt || radOffen || !radKomp?.wiederholung()) return;
    radText = t('gr.wiederholung'); radMensch = true; radWartet = false; wiederOffen = true; radOffen = true;
  }
  /** Rad öffnen; Menschen wischen selbst, Computer drehen nach kurzer Pause mit zufälligem Schwung */
  async function radAuf(menschlich: boolean) {
    radText = menschlich ? t('gr.radWisch') : t('gr.radDreht', namen[s!.aktiv]!);
    radMensch = menschlich; radOffen = true; radWartet = menschlich; await tick();
    if (!menschlich) { await warte(650); await drehen(KI_OMEGA_MIN + kiStrom.bruch() * KI_OMEGA_SPANNE); }
  }
  /**
   * Das Rad dreht mit dem Schwung der Wischgeste (Grad/s). Das Feld ergibt sich aus der Physik; der Zufall ist ein Krypto-Rauschen
   * auf der Geschwindigkeit (Beschluss 03.12.: Sensoren und Gesten nur als Geste, Zufall immer Krypto), so bleibt es unvorhersagbar.
   */
  async function drehen(omega: number) {
    if (!s || !radKomp) return;
    if (!(omega >= GESTE_MIN)) { radText = t('gr.radZuSchwach'); return; } // zu langsam oder gegen den Uhrzeigersinn: Rad bleibt, nochmal versuchen
    radWartet = false; beschaeftigt = true; radText = t('gr.radLaeuft');
    const ziel = await radKomp.drehen(klemme(omega) * (1 + (Strom.frisch().bruch() - 0.5) * RAUSCHEN));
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
  /** Nach dem Zeitsignal ist ein Lösungsversuch Pflicht; „Keine Lösung“ zählt wie eine falsche (Fernsehen: falsch oder keine Lösung, der Nächste ist dran). */
  function keineLoesung() { loesenOffen = false; void ausfuehren({ t: 'loesen', text: '' }); }
  $effect(() => {
    if (s && ich && s.phase === 'pflicht' && !beschaeftigt) untrack(() => { if (!loesenOffen) void loesenAuf(); });
  });
  // Zeitsignal (Regelsatzfeld): Die Regeln haben keine Uhr; die Oberfläche misst die Zeit je Rätsel und meldet das Signal, sobald der Zug frei ist
  const RUNDENPHASEN = ['drehen', 'buchstabe', 'vokalfrei', 'extradreh', 'pflicht', 'risiko-betrag', 'risiko-antwort', 'risiko-verdeckt'];
  const signalKey = $derived(s && s.regelsatz.zeitsignal === 'an' && s.signal === 0 && RUNDENPHASEN.includes(s.phase) ? s.nr : -1);
  $effect(() => {
    if (signalKey < 0) return;
    const ende = performance.now() + ZEITSIGNAL_SEKUNDEN * 1000;
    const uhr = setInterval(() => {
      if (performance.now() < ende) return;
      untrack(() => {
        if (!s || s.phase !== 'drehen' || beschaeftigt || radOffen || loesenOffen) return;
        clearInterval(uhr); void ausfuehren({ t: 'zeitsignal', los: los() });
      });
    }, 400);
    return () => clearInterval(uhr);
  });
  function loesenAbschicken(e: Event) {
    e.preventDefault();
    if (!eingabe.trim()) return;
    loesenOffen = false; void ausfuehren({ t: 'loesen', text: eingabe });
  }


  // ── Sonderfelder und Zusatzrunden (A28): ein Blatt von unten für alle Phasen, damit kein Mensch festsitzt ──
  const blattAn = $derived(!!s && ich && BLATT_PHASEN.includes(s.phase));
  /** Letzter Stand, in dem das Blatt gebraucht wurde: Beim Herausgleiten bleibt der Inhalt stehen (nichts springt). */
  let zs: S | null = $state.raw(null);
  $effect(() => { if (blattAn && s) zs = s; });
  const rundengeld = (st: S) => st.spieler[st.aktiv]!.runde;
  /** Einsätze fürs Risiko: ein Viertel, die Hälfte, alles (gleiche Beträge zählen einmal, „alles“ gewinnt) */
  const einsaetze = (st: S) => {
    const r = rundengeld(st), karte = new Map<number, 'viertel' | 'haelfte' | 'alles'>();
    karte.set(Math.max(1, Math.ceil(r / 4)), 'viertel'); karte.set(Math.max(1, Math.ceil(r / 2)), 'haelfte'); karte.set(Math.max(1, r), 'alles');
    return [...karte].sort((a, b) => a[0] - b[0]).map(([betrag, art]) => ({ betrag, text: t(`gr.zb.${art}` as Schluessel) }));
  };
  const lauf = (z: Z) => { if (!beschaeftigt) void ausfuehren(z); };
  const los = () => losAus(Strom.frisch());

  // Bonusrunde: Auswahl von zwei Konsonanten und einem Vokal (ohne ERNSTL, die stehen schon da)
  const WAHL_K = KONSONANTEN.filter((b) => !ERNSTL.includes(b)), WAHL_V = VOKALE.filter((b) => !ERNSTL.includes(b));
  let wahlK: string[] = $state([]), wahlV = $state('');
  function wahlK_(b: string) { wahlK = wahlK.includes(b) ? wahlK.filter((x) => x !== b) : wahlK.length < 2 ? [...wahlK, b] : wahlK; }
  const wahlV_ = (b: string) => { wahlV = wahlV === b ? '' : b; };
  const inWahl = $derived(s?.phase === 'bonus-wahl');
  $effect(() => { if (inWahl) untrack(() => { wahlK = []; wahlV = ''; }); });

  // Zeit: Bonusrunde 15 s, Superspiel je Kandidat. Die Regeln kennen keine Uhr; bei Ablauf schickt die Oberfläche den Zug „Zeit um“.
  // Der Schlüssel ändert sich nur beim Wechsel von Phase oder Kandidat, nicht bei jedem Zug (richtige Antwort setzt die Zeit nicht zurück).
  const zeitKey = $derived(s && ich && (s.phase === 'bonus-raten' || s.phase === 'super') ? `${s.phase}:${s.zus?.slot ?? 0}` : '');
  let rest = $state(0), frist = $state(0), zeitEingabe = $state(''), zeitFeld: HTMLInputElement | undefined = $state();
  $effect(() => {
    const k = zeitKey;
    if (!k) return;
    const dauer = k.startsWith('bonus') ? BONUS_SEKUNDEN : superSekunden(untrack(() => s!.n)), ende = performance.now() + dauer * 1000;
    frist = dauer; rest = dauer; zeitEingabe = '';
    void tick().then(() => zeitFeld?.focus());
    const uhr = setInterval(() => {
      rest = Math.max(0, Math.ceil((ende - performance.now()) / 1000));
      if (rest > 0) return;
      clearInterval(uhr);
      untrack(() => { if (s?.phase === 'bonus-raten') void ausfuehren({ t: 'bonusloesen', text: '' }); else if (s?.phase === 'super') void ausfuehren({ t: 'superzeit' }); });
    }, 200);
    return () => clearInterval(uhr);
  });
  function zeitAbschicken(e: Event) {
    e.preventDefault();
    const text = zeitEingabe.trim();
    if (!text || !s) return;
    zeitEingabe = '';
    void ausfuehren({ t: s.phase === 'super' ? 'superloesen' : 'bonusloesen', text });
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
      protokolliere('gluecksrad', 'ki', `seat=${zustand.aktiv + 1} level=${a} phase=${zustand.phase} choice=${zug.t}${'text' in zug ? ` guess="${zug.text}"` : ''}${'b' in zug ? ` letter=${zug.b}` : ''}`);
      if (zug.t === 'drehen') { await radAuf(false); return; }
      beschaeftigt = true;
      // Sonderzüge (Risiko, Zusatzrunden) tragen keinen Buchstaben: keine Ankündigung, die Ergebnismeldung folgt dem Zug
      meldung = zug.t === 'loesen' ? t('gr.kiLoest', namen[zustand.aktiv]!, zug.text) : zug.t === 'vokal' || zug.t === 'konsonant' ? t(zug.t === 'vokal' ? 'gr.kiKauft' : 'gr.kiNennt', namen[zustand.aktiv]!, zug.b) : '';
      await warte(zug.t === 'loesen' ? 1400 : 800);
      beschaeftigt = false;
      await ausfuehren(zug);
    }, 900);
    return () => clearTimeout(uhr);
  });
  const rangliste = $derived(s ? s.spieler.map((p, i) => ({ i, name: namen[i]!, gesamt: p.gesamt })).sort((a, b) => b.gesamt - a.gesamt) : []);
</script>

{#if ansicht === 'start'}
  <Vorschalt spielen={starten}>
    {#snippet optionen()}
      <Wahl titel={t('vorschalt.mitspielen')} werte={[{ wert: 'computer' as const, text: t('vorschalt.computer') }, { wert: 'geraet' as const, text: t('vorschalt.einGeraet') }, { wert: 'online' as unknown as 'computer', text: t('vorschalt.online'), aus: t('allg.kommtSpaeter') }]} bind:wert={modus} onwahl={merken} />
      <Wahl titel={t('gr.spielerZahl')} werte={[2, 3].map((n) => ({ wert: n, text: String(n) }))} bind:wert={anzahl} onwahl={merken} />
      <!-- Stärke gilt nur gegen den Computer; ihr Platz bleibt, damit nichts springt. -->
      <div class="nur-computer" class:aus={modus !== 'computer'} inert={modus !== 'computer'}>
        <Wahl titel={t('vorschalt.staerke')} werte={STUFEN.map((n, k) => ({ wert: k + 1, text: t(n) }))} bind:wert={stufe} onwahl={merken} />
      </div>
      <p class="leise erklaerung">{t(modus === 'computer' ? 'gr.modusComputer.text' : 'gr.modusGeraet.text')}</p>
      <Regelwahl varianten={VARIANTEN} bind:satz vors={VORS} merke="gluecksrad" />
    {/snippet}
    {#snippet stand()}
      <Werte werte={[{ wert: String(gesehen.length), text: t('vorschalt.raetselGespielt') },
        { wert: standB ? String(standB.siege) : '–', text: t('vorschalt.siege') }, { wert: standB ? String(standB.unentschieden) : '–', text: t('vorschalt.remis') },
        { wert: standB ? String(standB.niederlagen) : '–', text: t('vorschalt.niederlagen') }]} />
      <p class="leise klein">{gewertet(klasse) ? t('regel.standFuer', klassenName(VORS, klasse)) : t('regel.standFrei')}</p>
    {/snippet}
  </Vorschalt>
{:else if s}
  <div class="spiel" class:fokus={radOffen && radMensch}>
    <div class="spieler" style:--n={s.n}>
      {#each s.spieler as p, i (i)}
        <div class="sp" class:dran={i === s.aktiv && s.phase !== 'ende' && s.phase !== 'rundenende'}>
          <span class="sname">{namen[i]}{#if arten[i] !== 'mensch'}<small> · {t(STUFEN[Number(arten[i]) - 1]!)}</small>{/if}</span>
          <span class="srunde zahl">{geld(p.runde)}</span>
          <span class="skonto zahl">{t('gr.konto', geld(p.gesamt))}<span class="joker" class:hat={p.joker > 0} aria-label={t('gr.jokerAnz', p.joker)}>★{p.joker > 1 ? p.joker : ''}</span>{#if s.regelsatz.ueberraschung === 'an'}<span class="joker preise" class:hat={p.preise.length > 0} aria-label={t('gr.preiseAnz', p.preise.length)}>?{p.preise.length || ''}</span>{/if}</span>
        </div>
      {/each}
    </div>

    <div class="wand" aria-label={t('gr.wand')}>
      {#each zellen as zeile, y (y)}
        {#each zeile as c, x (`${wandId}-${y}-${x}`)}
          <span class="zelle {c.art}" class:offen={c.art === 'b' && sichtbar(c.z)} style:--v="{verzug.get(`${y}-${x}`) ?? 0}ms" style:--j="{((x * 7 + y * 13) % 5) * 11}ms" style:--w="{(((x * 5 + y * 3) % 7) - 3) * 0.35}deg" aria-hidden="true">{#if c.art === 'b'}<i class="prisma" use:leuchte={{ offen: sichtbar(c.z), v: verzug.get(`${y}-${x}`) ?? 0 }}><b class="f0"></b><b class="f1">{sichtbar(c.z) ? c.z : ''}</b><b class="f2"></b></i>{:else if c.art === 'z'}{c.z}{/if}</span>
        {/each}
      {/each}
    </div>
    <p class="kategorie"><span>{wand(s).raetsel.kategorie}</span><span class="leise zahl">{rechts}</span></p>
    <p class="nur-leser" aria-live="polite">{meldung}</p>
    <div class="unten" class:voll={radOffen && radMensch}>
    <div class="steuer" inert={radOffen} class:weg={radOffen}>
    <div class="status"><p class="m1">{meldung}</p><p class="m2 leise">{aufforderung()}</p></div>

    <div class="drehzeile">
      <button class="knopf drehen" onclick={() => void radAuf(true)} disabled={!kannDrehen}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9" /><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" stroke-width="1.4" /></svg>
        {t('gr.amRadDrehen')}</button>
        {#if hatAufnahme}<button class="knopf leise aufnahme" disabled={beschaeftigt} onclick={wiederAuf} aria-label={t('gr.wiederholung')} title={t('gr.wiederholung')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /><path d="M10 9l5 3-5 3z" fill="currentColor" /></svg>
        </button>{/if}
    </div>

    <div class="tastatur" role="group" aria-label={t('gr.buchstaben')}>
      {#each TASTEN as zeile, r (r)}
        {#each zeile as b (b)}
          {@const vokal = VOKALE.includes(b)}
          <button class="taste" class:vokal class:weg={s.gerufen.includes(b)} disabled={!tasteAn(b)} onclick={() => taste(b)} aria-label={vokal ? t('gr.vokalFuer', b, tastenPreis) : b}>
            {b}{#if vokal}<small class="preis zahl">{tastenPreis ? tastenPreis : t('gr.frei')}</small>{/if}</button>
        {/each}
      {/each}
      <button class="taste loesen" disabled={!kannLoesen} onclick={loesenAuf}>{t('gr.loesen')}</button>
    </div>
    <p class="leise hinweis">{t('gr.hinweis', KONSONANTEN.length - KONSONANTEN.filter((k) => s!.gerufen.includes(k)).length, geld(preis))}</p>
    </div>
    <!-- Rad im Spielfluss: ersetzt nur Knöpfe und Tastatur, Tafel und Buchstaben bleiben im Bild, nichts springt (kein fixed) -->
    <div class="radpanel" class:offen={radOffen} class:mensch={radMensch} class:wieder={wiederOffen} inert={!radOffen} bind:this={radFlaeche}>
      <Rad bind:this={radKomp} felder={radFelder} name="gluecksrad" wartet={radWartet} onschwung={(v) => void drehen(v)} onaufnahme={() => (hatAufnahme = true)} onwiederende={() => { wiederOffen = false; radOffen = false; }} />
      <p class="radtext" aria-live="polite">{radText}</p>
      <div class="radknoepfe" style:visibility={radWartet ? "visible" : "hidden"} style:display={wiederOffen ? "none" : null}>
        <button class="knopf leise" disabled={!radWartet} onclick={() => (radOffen = false)}>{t('app.zurueck')}</button>
        <button class="knopf" disabled={!radWartet} onclick={() => void drehen(1200)}>{t('gr.drehen')}</button>
      </div>
    </div>
    </div>
  </div>

  <!-- Ebene: Lösen -->
  <Blatt offen={loesenOffen}>
    <form onsubmit={loesenAbschicken}>
      <label for="gr-loesung"><b>{t('gr.deineLoesung')}</b> <span class="leise">· {s.raetsel[s.nr]!.kategorie}</span></label>
      <input id="gr-loesung" bind:this={feldEl} bind:value={eingabe} autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" maxlength="120" />
      <div class="reihe"><button class="knopf" type="submit" disabled={!eingabe.trim()}>{t('gr.pruefen')}</button>
        {#if s.phase === 'pflicht'}<button class="knopf leise" type="button" onclick={keineLoesung}>{t('gr.keineLoesung')}</button>
        {:else}<button class="knopf leise" type="button" onclick={() => (loesenOffen = false)}>{t('app.zurueck')}</button>{/if}</div>
    </form>
  </Blatt>

  <!-- Ebene: Sonderfelder und Zusatzrunden (ein Blatt, feste Höhe; der Inhalt wechselt je Phase, das Blatt bleibt stehen) -->
  <Blatt klasse="zb" offen={blattAn} rolle="dialog" beschriftung={t('gr.zb.risikoTitel')}>
    {#if zs}
      {#if zs.phase === 'extradreh' && zs.wechsel}
        <h3>{t('gr.zb.extradrehTitel')}</h3>
        <p class="text">{t('gr.zb.extradrehText', t(`gr.zb.grund.${zs.wechsel}` as Schluessel), zs.spieler[zs.aktiv]!.joker)}</p>
        <div class="reihe gleich">
          <button class="knopf einsatz" disabled={beschaeftigt} onclick={() => lauf({ t: 'extradreh-ja' })}>{t('gr.zb.extradrehEinsetzen')}</button>
          <button class="knopf einsatz leise" disabled={beschaeftigt} onclick={() => lauf({ t: 'extradreh-nein' })}>{t('gr.zb.extradrehBehalten')}</button>
        </div>
      {:else if zs.phase === 'risiko-betrag'}
        <h3>{t('gr.zb.risikoTitel')}</h3>
        <p class="text">{t('gr.zb.risikoText', geld(rundengeld(zs)))}</p>
        <div class="reihe gleich">
          {#each einsaetze(zs) as e (e.betrag)}
            <button class="knopf einsatz" disabled={beschaeftigt} onclick={() => lauf({ t: 'risiko-setzen', betrag: e.betrag, los: los() })}><b class="zahl">{geld(e.betrag)}</b><small>{e.text}</small></button>
          {/each}
        </div>
      {:else if zs.phase === 'risiko-antwort' && zs.frage}
        <h3>{FRAGEN[zs.frage.nr]!.frage}</h3>
        <p class="text">{t('gr.zb.einsatz', geld(zs.frage.betrag))}</p>
        <div class="reihe gleich">
          {#each FRAGEN[zs.frage.nr]!.antworten as a, w (w)}
            <button class="knopf einsatz" disabled={beschaeftigt} onclick={() => lauf({ t: 'antwort', wahl: w as 0 | 1 })}>{a}</button>
          {/each}
        </div>
      {:else if zs.phase === 'risiko-verdeckt'}
        <h3>{t('gr.zb.verdeckt')}</h3>
        <p class="text">{t('gr.zb.verdecktText', geld(RISIKO_GEWINN))}</p>
        <div class="reihe gleich">
          <button class="knopf einsatz" disabled={beschaeftigt} onclick={() => lauf({ t: 'annehmen', los: los() })}>{t('gr.zb.annehmen')}</button>
          <button class="knopf einsatz leise" disabled={beschaeftigt} onclick={() => lauf({ t: 'ablehnen' })}>{t('gr.zb.ablehnen')}</button>
        </div>
      {:else if zs.phase === 'zusatz-start'}
        {@const bonus = zs.folge[zs.schritt] === 'bonus'}
        <h3>{t(bonus ? 'gr.zb.bonusTitel' : 'gr.zb.superTitel')}</h3>
        <p class="text">{bonus ? t('gr.zb.bonusText', BONUS_SEKUNDEN) : t('gr.zb.superText', superSekunden(zs.n))}</p>
        <div class="reihe"><button class="knopf einsatz" disabled={beschaeftigt} onclick={() => lauf({ t: 'zusatzstart', los: los() })}>{t('gr.zb.los')}</button></div>
      {:else if zs.phase === 'bonus-wahl'}
        <h3>{t('gr.zb.bonusTitel')}</h3>
        <p class="text zahl">{t('gr.zb.wahlZaehler', wahlK.length, wahlV ? 1 : 0)}</p>
        <div class="wahltasten" role="group" aria-label={t('gr.zb.konsonanten')}>
          {#each WAHL_K as b (b)}<button class="taste" class:an={wahlK.includes(b)} aria-pressed={wahlK.includes(b)} disabled={beschaeftigt || (!wahlK.includes(b) && wahlK.length >= 2)} onclick={() => wahlK_(b)}>{b}</button>{/each}
        </div>
        <div class="wahltasten vokale" role="group" aria-label={t('gr.zb.vokale')}>
          {#each WAHL_V as b (b)}<button class="taste vokal" class:an={wahlV === b} aria-pressed={wahlV === b} disabled={beschaeftigt} onclick={() => wahlV_(b)}>{b}</button>{/each}
        </div>
        <div class="reihe"><button class="knopf einsatz" disabled={beschaeftigt || wahlK.length !== 2 || !wahlV} onclick={() => lauf({ t: 'bonuswahl', k: [...wahlK], v: wahlV })}>{t('gr.zb.bestaetigen')}</button></div>
      {:else if zs.phase === 'bonus-raten' || zs.phase === 'super'}
        <h3>{zs.phase === 'super' ? t('gr.zb.superTitel') : t('gr.zb.bonusTitel')}<span class="uhr zahl" aria-live="off">{t('gr.zb.sekunden', rest)}</span></h3>
        <div class="zeit" aria-hidden="true">{#key zeitKey}<i style:animation-duration="{frist}s"></i>{/key}</div>
        <p class="text">{wand(zs).raetsel.kategorie}{zs.phase === 'super' && zs.zus ? ` · ${t('gr.zb.begriff', Math.min(zs.zus.nr + 1, SUPER_BEGRIFFE), SUPER_BEGRIFFE)}` : ''}</p>
        <form onsubmit={zeitAbschicken}>
          <label class="nur-leser" for="gr-zeit">{t('gr.deineLoesung')}</label>
          <input id="gr-zeit" bind:this={zeitFeld} bind:value={zeitEingabe} autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" maxlength="120" />
          <div class="reihe gleich">
            <button class="knopf" type="submit" disabled={!zeitEingabe.trim() || beschaeftigt}>{t('gr.pruefen')}</button>
            <button class="knopf leise" type="button" disabled={beschaeftigt} onclick={() => lauf(zs!.phase === 'super' ? { t: 'superzeit' } : { t: 'bonusloesen', text: '' })}>{zs.phase === 'super' ? t('gr.zb.weitergeben') : t('gr.zb.aufgeben')}</button>
          </div>
        </form>
      {/if}
    {/if}
  </Blatt>

  <!-- Ebene: Runde gelöst / Partie zu Ende -->
  <Blatt offen={(s.phase === 'rundenende' || s.phase === 'ende') && !beschaeftigt}>
    {#if s.phase === 'ende'}
      {@const sieger = regeln.ende(s)?.sieger ?? []}
      <h3>{sieger.length > 1 ? t('gr.unentschieden') : m('gr.gewinnt', sieger[0] ?? 0)}</h3>
    {:else}
      <h3>{t('gr.geloestText', s.raetsel[s.nr]!.text)}</h3>
    {/if}
    <ol class="rang">{#each rangliste as r (r.i)}<li><span>{r.name}</span><span class="zahl">{geld(r.gesamt)}</span></li>{/each}</ol>
    {#if s.phase === 'ende'}
      <p class="leise wertung">{#if gebucht?.art === 'gewertet'}{t('regel.gebucht', klassenName(VORS, gebucht.klasse), gebucht.b.siege, gebucht.b.unentschieden, gebucht.b.niederlagen)}{:else if gebucht?.art === 'geraet'}{t('regel.nurComputer')}{:else if gebucht?.art === 'frei'}{t('regel.frei')}{/if}</p>
    {/if}
    <div class="reihe">
      {#if s.phase === 'ende'}<button class="knopf" onclick={starten}>{t('quiz.neuePartie')}</button><button class="knopf leise" onclick={() => (ansicht = 'start')}>{t('einst.titel')}</button>
      {:else}<button class="knopf" onclick={() => void ausfuehren({ t: 'weiter' })}>{t('gr.naechstes')}</button>{/if}
    </div>
  </Blatt>
{/if}

<style>
  .nur-computer { transition: opacity var(--dauer); }
  .nur-computer.aus { opacity: .35; }
  .erklaerung { margin: 0; font-size: 15px; min-height: 2.9em; }
  .start { display: grid; gap: var(--a3); max-width: 560px; width: 100%; margin: 0 auto; }
  .gruppe { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--a2); }
  .zeile { display: grid; grid-template-columns: minmax(72px, auto) minmax(0, 1fr); align-items: center; gap: var(--a2); }
  .zeile.aus { opacity: .45; }
  .beschr { font-weight: 700; font-size: 14px; color: var(--leise); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { min-height: var(--ziel); min-width: var(--ziel); padding: 0 var(--a3); border-radius: 999px; border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); cursor: pointer; font-weight: 600; }
  .gross { min-height: 56px; font-size: 18px; margin-top: var(--a2); }

  /* Feste Spielfläche ohne Scrollen (Nutzer 15.12.): Das Spiel füllt den Rahmen, die Tastaturzeilen dehnen sich mit; erst unter dem Mindestmaß scrollt der Rahmen */
  .spiel { position: relative; display: flex; flex-direction: column; gap: 6px; flex: 1 1 auto; max-width: 640px; width: 100%; margin: 0 auto; }
  .spieler { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 6px; }
  .sp { display: grid; gap: 0; padding: 6px var(--a2); border-radius: var(--r2); background: var(--flaeche); border: 2px solid var(--linie); min-width: 0; transition: border-color var(--dauer), background var(--dauer); }
  .sp.dran { border-color: var(--akzent); background: color-mix(in srgb, var(--akzent) 10%, var(--flaeche)); }
  .sname { font-size: 14px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sname small { font-weight: 400; color: var(--leise); }
  .srunde { font-size: 22px; font-weight: 800; line-height: 1.15; }
  .skonto { font-size: 14px; color: var(--leise); display: flex; justify-content: space-between; gap: 4px; }
  .joker { color: transparent; font-size: 14px; }
  .joker.hat { color: #E9B23C; font-weight: 800; }

  /* Ratewand: 4 × 14 Felder, Fernsehgrün, weiße Täfelchen */
  .wand { display: grid; grid-template-columns: repeat(14, 1fr); gap: 3px; padding: 8px; border-radius: var(--r2); background: #0B3B32; box-shadow: inset 0 0 0 3px #E9B23C, 0 8px 20px rgb(0 0 0 / .2); perspective: 600px; container-type: inline-size; }
  .zelle { position: relative; aspect-ratio: 4 / 5; border-radius: 3px; display: grid; place-items: center; font-weight: 900; font-size: clamp(12px, 4.4vw, 26px); line-height: 1; color: #111; font-family: var(--schrift); }
  .zelle.aus { background: #15574A; }
  .zelle.z { background: #FAFAF6; box-shadow: inset 0 -2px 0 rgb(0 0 0 / .12); }
  /* Drehkörper wie im Studio: dreiseitiges Prisma (leer / Buchstabe / Rückseite), jede Drehung 120° um die Hochachse.
     Tiefe des Prismas = Inkreisradius der Kachel (Breite · 0,2887); Kachelbreite aus dem Container der Wand */
  .zelle.b { transform-style: preserve-3d; --a: calc((100cqw - 39px) / 14 * 0.2887); }
  .prisma { font-style: normal; position: absolute; inset: 0; transform-style: preserve-3d; transform: translateZ(calc(var(--a) * -1)); transition: transform 620ms cubic-bezier(.3, 1.4, .5, 1) calc(var(--v) + var(--j, 0ms)); will-change: transform; }
  .zelle.b.offen .prisma { transform: translateZ(calc(var(--a) * -1)) rotateY(-120deg); }
  .prisma b { position: absolute; inset: 0; display: grid; place-items: center; border-radius: 3px; background: #FAFAF6; backface-visibility: hidden; box-shadow: inset 0 -2px 0 rgb(0 0 0 / .12); font-weight: 900; }
  .prisma .f0 { transform: translateZ(var(--a)); }
  .prisma .f1 { transform: rotateY(120deg) translateZ(var(--a)); }
  .prisma .f2 { transform: rotateY(240deg) translateZ(var(--a)); background: #15574A; box-shadow: none; }
  /* unperfekter Realismus (Nutzer 15.12.): jedes Täfelchen dreht eine Spur versetzt, kippt beim Einrasten leicht und federt nach */
  @keyframes wackel { 0%, 100% { transform: none; } 40% { transform: rotateZ(var(--w, 0deg)) translateY(-1.5px); } 66% { transform: rotateZ(calc(var(--w, 0deg) * -.5)) translateY(.6px); } }
  .zelle.b.offen { animation: wackel 560ms ease-out calc(var(--v) + var(--j, 0ms) + 180ms) backwards; }
  @media (prefers-reduced-motion: reduce) { .prisma { transition: none; } .zelle.b.offen { animation: none; } }
  .kategorie { display: flex; justify-content: space-between; align-items: center; margin: 0; min-height: 28px; font-weight: 800; letter-spacing: .02em; }
  .kategorie span:first-child { background: #0B3B32; color: #FFF6D8; padding: 3px 12px; border-radius: 999px; font-size: 14px; }
  .kategorie .zahl { font-weight: 400; font-size: 14px; }
  .unten { position: relative; flex: 1 1 auto; display: grid; }
  .steuer { display: grid; gap: 6px; grid-template-rows: auto auto minmax(0, 1fr) auto; transition: opacity 160ms; }
  .steuer.weg { visibility: hidden; }
  .status { min-height: 60px; display: grid; align-content: center; gap: 2px; }
  .status p { margin: 0; line-height: 1.35; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .m1 { font-weight: 700; min-height: 1.35em; }
  .m2 { font-size: 14px; min-height: 1.35em; }
  .drehzeile { display: flex; gap: 8px; }
  /* Wiederholung als Zeichen-Knopf: die Zeile darf nie breiter als der Bildschirm werden (Nutzer 20.12.: Tasten rechts abgeschnitten) */
  .drehzeile .aufnahme { min-height: 48px; width: 56px; flex: 0 0 56px; padding: 0; }
  .drehzeile .aufnahme svg { width: 26px; height: 26px; }
  .drehen { min-height: 48px; font-size: 17px; gap: var(--a2); flex: 1 1 0; min-width: 0; width: auto; }
  .tastatur { display: grid; grid-template-columns: repeat(8, 1fr); grid-template-rows: repeat(4, minmax(36px, 1fr)); gap: 5px; }
  @media (max-height: 680px) { .hinweis { display: none; } }
  /* Kleine Handys (unter 640 px Höhe, ohne Vollbild): Punktestand in einer Zeile, Status enger – alles passt ohne Scrollen */
  @media (max-height: 639px) {
    .sp { padding: 3px var(--a2); grid-template-columns: 1fr auto; align-items: baseline; column-gap: 6px; }
    .sp .sname { grid-column: 1 / -1; }
    .srunde { font-size: 18px; }
    .skonto { font-size: 13px; white-space: nowrap; justify-content: flex-end; }
    .status { min-height: 44px; }
    .status .m2 { font-size: 13px; line-height: 16px; -webkit-line-clamp: 2; line-clamp: 2; }
    .tastatur { grid-template-rows: repeat(4, minmax(32px, 1fr)); gap: 4px; }
  }
  .taste { position: relative; min-height: 36px; border-radius: var(--r1); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); font-size: 18px; font-weight: 800; cursor: pointer; padding: 0; transition: background var(--dauer), opacity var(--dauer); }
  .taste.vokal { background: color-mix(in srgb, #3B82F6 14%, var(--flaeche)); }
  .taste .preis { position: absolute; bottom: 1px; left: 0; right: 0; font-size: 9px; font-weight: 600; color: var(--leise); }
  .taste[disabled] { opacity: .5; cursor: default; }
  .taste.weg { opacity: .2; text-decoration: line-through; }
  .taste.loesen { grid-column: span 3; font-size: 16px; background: var(--akzent); border-color: var(--akzent); color: var(--auf-akzent); }
  .hinweis { margin: 0; font-size: 14px; text-align: center; min-height: 1.4em; }
  .klein { font-size: 14px; margin: 0; }
  .preise.hat { color: #7C3AED; }
  .wertung { margin: 0 0 var(--a3); font-size: 14px; min-height: 20px; line-height: 20px; }

  /* Radpanel: liegt über Knöpfen und Tastatur (gleiche Fläche, kein fixed); das Rad passt sich der Höhe an (Containerhöhe cqh) */
  /* Wechsel ohne Überblenden (Regel: alte und neue Ansicht nie übereinander), also sofort */
  .radpanel { position: absolute; inset: 0; container-type: size; display: grid; justify-items: center; align-content: center; gap: 6px; visibility: hidden;
    --unter: 36px; --rw: min(100cqw, 440px, calc((100cqh - var(--unter) - 6px) / 1.5439)); }
  .radpanel.offen { visibility: visible; }
  /* Selbst drehen (Nutzer 19.12.): voller Fokus aufs Rad. Das Panel deckt das ganze Spiel ab, Spieler und Tafel sind so lange weg.
     Beim Computer bleibt die Tafel sichtbar, damit man währenddessen überlegen kann. Nichts verschiebt sich: nur die Ebene wechselt. */
  .unten.voll { position: static; }
  .radpanel.mensch { --unter: 90px; --rw: min(100cqw, 620px, calc((100cqh - var(--unter) - 6px) / 1.5439)); background: var(--grund); z-index: 2; }
  .spiel.fokus > :not(.unten) { visibility: hidden; }
  .radpanel.wieder { --unter: 160px; }
  .radtext { margin: 0; height: 1.3em; line-height: 1.3; font-size: 18px; font-weight: 900; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  .radknoepfe { display: flex; gap: var(--a2); min-height: 48px; width: 100%; max-width: 360px; }
  .radknoepfe .knopf { flex: 1; }
  .radpanel:not(.mensch) .radknoepfe { display: none; } /* Computer dreht: keine Knöpfe, die Fläche gehört dem Rad */

  /* Blätter von unten: ui/Blatt.svelte (kein fixed) */
  :global(.blatt) h3 { margin: 0 0 var(--a3); font-size: 19px; }
  :global(.blatt) form { display: grid; gap: var(--a3); }
  :global(.blatt) input { min-height: 52px; border-radius: var(--r1); border: 2px solid var(--linie); background: var(--flaeche2); color: var(--text); padding: 0 var(--a3); font: inherit; font-size: 20px; font-weight: 700; text-transform: uppercase; }
  .reihe { display: flex; gap: var(--a2); flex-wrap: wrap; }
  /* Blatt für Sonderfelder und Zusatzrunden: feste Mindesthöhe, damit der Inhaltswechsel nichts verschiebt */
  :global(.blatt.zb) { min-height: 300px; display: flex; flex-direction: column; gap: var(--a2); }
  :global(.zb) h3 { margin: 0; display: flex; justify-content: space-between; align-items: baseline; gap: var(--a2); }
  :global(.zb) .text { margin: 0; font-size: 15px; line-height: 1.4; min-height: 2.8em; }
  :global(.zb) .reihe.gleich > * { flex: 1 1 0; min-width: 0; }
  :global(.zb) .reihe { margin-top: auto; }
  .einsatz { min-height: 56px; display: grid; justify-items: center; align-content: center; gap: 0; font-size: 17px; }
  .einsatz small { font-size: 14px; font-weight: 400; }
  .wahltasten { display: grid; grid-template-columns: repeat(8, 1fr); gap: 5px; }
  .wahltasten .taste.an { background: var(--akzent); border-color: var(--akzent); color: var(--auf-akzent); }
  .uhr { font-size: 17px; min-width: 3.2ch; text-align: right; }
  .zeit { height: 6px; border-radius: 3px; background: var(--flaeche2); overflow: hidden; }
  .zeit i { display: block; height: 100%; background: var(--akzent); transform-origin: left; animation: ablauf linear forwards; }
  @keyframes ablauf { from { transform: scaleX(1); } to { transform: scaleX(0); } }
  :global(.zb) form { display: contents; }
  .rang { margin: 0 0 var(--a3); padding: 0; list-style: none; display: grid; gap: 4px; counter-reset: r; }
  .rang li { display: flex; justify-content: space-between; padding: 6px var(--a3); background: var(--flaeche2); border-radius: var(--r1); font-weight: 700; }
</style>
