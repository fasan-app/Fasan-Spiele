<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Sperrsteine: 2 bis 4 Plätze, jeder Mensch am Gerät oder Computer (Stufe 1–5). Bedienung: auf den Würfel tippen, dann
     eine Figur (oder das Haus) und das markierte Ziel. Der Finger darf ungenau sein: es zählt das nächste gültige Ziel in Reichweite.
     Nach einem Sperrstein setzt du ihn auf ein freies Feld. Bewegung nur über transform/opacity (Web Animations API).
     Online (2–4 im Raum, Muster von Mühle und Dame): Stand und Züge kommen aus dem Raum, die Augen aus dem gemeinsamen Wurf aller Geräte. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { t } from '../../texte';
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import Glanz from '../../ui/Glanz.svelte';
  import { melde, spieleKlang, vibriere } from '../../ui/rueckmeldung';
  import { konfetti } from '../../ui/effekte';
  import { schreiten, wenigerBewegung, type Laufweg } from '../brett/bewegung';
  import Wuerfel3D from '../../ui/Wuerfel3D.svelte';
  import { lesen } from '../../kern/speicher';
  import { SperrPartie } from './partie.svelte';
  import { BREITE, FELDER, HAUS_X, HOEHE, NACHBARN, SPERREN_START, ZIEL, freieFelder, wege, zugListe, regeln as R, type S, type Z } from './regeln';
  import { onMount } from 'svelte';
  import { einst } from '../../app/einstellungen.svelte';
  import OnlineWahl, { vorwaermen } from '../../app/netz/OnlineWahl.svelte';
  import OnlineSpiel from '../../app/netz/OnlineSpiel.svelte';
  import { onlineRaum } from '../../app/netz/kontext';
  import { OnlineRaum } from '../../app/netz/raum.svelte';
  import { sperreText } from '../../netz/texte';

  const C = 60; // Abstand der Spalten und der Reihen in Brett-Einheiten (Reihen weiter, damit das Brett die Höhe des Telefons nutzt)
  let bewegt = $state(-1); // Zugzahl, deren Zug gerade gezeigt wird (nur nach echtem Ziehen, nicht nach dem Laden)
  let alt = $state.raw<S | null>(null);
  let beruhigt = $state(true); // Würfel ist ausgerollt, Eingaben gelten
  let knopfAugen = $state<number | null>(null); // Augen auf dem Knopf: erst wenn der Würfel liegt (vorher rollt er noch)
  let wurfUhr: ReturnType<typeof setTimeout> | undefined;
  let wuerfelEl: SVGSVGElement | undefined = $state();
  // Würfel in 3D (ui/Wuerfel3D, Bahn aus ui/wuerfelwurf): fliegt von der Spielerseite über das Brett, springt, kippt über die Kante und
  // bleibt auf der Zahl liegen. Rein optisch: die Augenzahl kommt aus dem gemeinsamen Zufall, die Bahn wird dazu gerechnet.
  let w3d: Wuerfel3D | undefined = $state(), brettBreite = $state(360), wegUhr: ReturnType<typeof setTimeout> | undefined;
  const kante = $derived(Math.round(Math.max(34, Math.min(64, brettBreite * 0.1))));
  /** Wurf aus der Hand des Spielers: startet über seinem Haus am unteren Rand */
  async function werfeAnim(endAugen: number, wer: number) {
    clearTimeout(wegUhr);
    const ruhig = wenigerBewegung(), x0 = z ? hausX(wer) / (BREITE * C) : 0.8;
    await w3d?.werfen(endAugen, x0, 1.02, 0.3 + Math.random() * 0.4, 0.42 + Math.random() * 0.22, ruhig);
    wegUhr = setTimeout(() => w3d?.weg(), ruhig ? 700 : 1100); // liegt kurz, dann frei für das Brett
  }
  onDestroy(() => clearTimeout(wegUhr));
  // Du bist mit Würfeln dran: der Würfel liegt vor deinem Haus bereit (aufnehmen, bewegen, loslassen = werfen)
  $effect(() => { if (kann && z?.phase === 'wurf' && !ende && w3d) { clearTimeout(wegUhr); w3d.bereitlegen(hausX(z.aktiv) / (BREITE * C), 0.84); } });
  // Zeit je Feld beim Laufen (Hüpfer und kurzes Aufsetzen, wie von Hand gesetzt), im Spielmenü einstellbar (Nutzer 20.12.)
  const TEMPI = { gemaechlich: 340, normal: 230, flott: 150 } as const;
  let tempo = $state<keyof typeof TEMPI>('normal');
  const SCHRITT_MS = $derived(TEMPI[tempo]);
  let pfad = $state.raw<{ von: number; nach: number; felder: number[] } | null>(null);

  /** Ein Zug kam an (eigene Partie oder Raum): Bewegung, Würfel und Klang. */
  function reagieren(zug: Z, vorher: S, nachher: S, nr: number) {
      bewegt = nr; alt = vorher; wahl = null; vorschau = null; zieh = null;
      if (zug.t === 'wurf') {
        beruhigt = false; clearTimeout(wurfUhr);
        knopfAugen = null;
        void werfeAnim(nachher.augen, vorher.aktiv).then(() => { beruhigt = true; knopfAugen = nachher.augen; });
        partie.belegtBis = performance.now() + (wenigerBewegung() ? 300 : 1500);
        if (nachher.letzte.art === 'aussetzen') setTimeout(() => melde('falsch'), wenigerBewegung() ? 300 : 1400);
        wuerfelEl?.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(200deg) scale(1.18)', offset: .55 }, { transform: 'rotate(360deg) scale(1)' }], { duration: 520, easing: 'cubic-bezier(.3,.7,.3,1)' });
      } else if (zug.t === 'zug') {
        clearTimeout(wegUhr); w3d?.weg();
        const e = nachher.letzte;
        const felder = wege(vorher, vorher.aktiv, zug.von, vorher.augen).get(zug.nach) ?? [zug.nach];
        pfad = { von: zug.von, nach: zug.nach, felder };
        const ruhig = wenigerBewegung(), lauf = ruhig ? 0 : felder.length * SCHRITT_MS;
        // Je Feld ein Aufsetzen genau beim Landen (Hüpfer 78 % des Schritts), das letzte am deutlichsten
        felder.forEach((_, i) => setTimeout(() => spieleKlang('holz', i === felder.length - 1 ? 0.95 : 0.35 + Math.random() * 0.2, 0.9 + Math.random() * 0.25), ruhig ? 0 : i * SCHRITT_MS + SCHRITT_MS * 0.78));
        if (e.art === 'zug' && e.geschlagen !== null) setTimeout(() => { spieleKlang('aufprall', 1); spieleKlang('holz', 1, 0.75); vibriere(45); }, Math.max(0, lauf - 40));
        if (e.art === 'zug' && e.geschlagen !== null) setTimeout(() => spieleKlang('holz', 0.8, 1.05), lauf + 140 + 620 * 0.78); // landet im Haus
        if (e.art === 'zug' && e.sperre) setTimeout(() => spieleKlang('tafel', 0.9, 0.9), lauf);
        partie.belegtBis = performance.now() + lauf + (e.art === 'zug' && e.geschlagen !== null ? 900 : 150);
      } else spieleKlang('holz', 0.7, 0.8);
  }
  function feiern(sieg: boolean | null) {
    melde(sieg === false ? 'tick' : 'ende');
    if (sieg !== false) setTimeout(() => konfetti(140), 400);
  }
  const partie = new SperrPartie({ zug: (zug, vorher, nachher) => reagieren(zug, vorher, nachher, partie.laenge), ende: (_s, sieg) => feiern(sieg) });
  void partie.laden();
  onDestroy(() => { partie.zerstoeren(); clearTimeout(wurfUhr); });

  // ---- Online: Raum aus dem Weg (#/online/<Raum>), 2 bis 4 Plätze ----
  const raumTag = onlineRaum();
  let onlineWahl: OnlineWahl | undefined = $state();
  let onlineKnopf = $state(''), onlineArbeitet = $state(false);
  const raum = new OnlineRaum<S, Z>('sperrsteine', R, { min: 2, max: 4 }, {
    zug: (zug, vorher, nachher) => reagieren(zug, vorher, nachher, raum.lage?.stand.laenge ?? 0),
    ende: (sieg) => feiern(sieg),
  });
  // Bildschirmformat: seite = Querformat (Bedienung rechts neben dem Brett), flach = niedriger Bildschirm (Häuser als flache Leiste)
  let seite = $state(false), flach = $state(false);
  // Brettdesign (rein optisch, Einstellung auf diesem Gerät): sand, nacht, holz, wiese, klar
  const look = $derived(einst.brett);
  const MARKIERT = new Set(SPERREN_START);
  /** Feste Abweichung je Teil (0…1): kein Teil gleicht dem anderen, bei jedem Laden gleich (nur Optik, nie im Spielstand). */
  const abw = (n: number, salz = 0) => { let h = Math.imul(n + 1, 2654435761) ^ Math.imul(salz + 7, 40503); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const CY = $derived(flach ? 64 : seite ? 84 : 100); // Reihenabstand: im flachen Querformat enger, damit das Brett die Höhe nutzt
  onMount(() => {
    const m1 = matchMedia('(orientation: landscape) and (min-aspect-ratio: 5/4)'), m2 = matchMedia('(orientation: landscape) and (max-height: 520px)');
    const lies = () => { seite = m1.matches; flach = m2.matches; };
    lies(); m1.addEventListener('change', lies); m2.addEventListener('change', lies);
    return () => { m1.removeEventListener('change', lies); m2.removeEventListener('change', lies); };
  });
  onMount(() => { if (raumTag) void raum.oeffnen(raumTag); else void vorwaermen('sperrsteine'); });
  onDestroy(() => raum.zerstoeren());
  const ol = $derived(raum.lage);

  // Farben (Nutzer 19.12.: im Spielmenü einstellbar, Sperrsteine standardmäßig weiß); gemerkt auf diesem Gerät, auch beim Fortsetzen
  const STEINE = {
    weiss: ['#FFFFFF', '#ECE8E0', '#B9B1A3', '#2A241B'], schwarz: ['#6B6058', '#2E2824', '#16110E', '#F7F1E1'],
    grau: ['#D3D6DB', '#959BA4', '#5D636C', '#1F2229'], rot: ['#F29A8E', '#C0392B', '#7A1E14', '#FFFFFF'],
  } as const;
  const PALETTEN = {
    standard: null, klassisch: ['#C8352B', '#1F5FBF', '#1E8C4E', '#E3B21A'], kraeftig: ['#FF5A36', '#2E86DE', '#16C172', '#FFC312'], erdig: ['#A4502C', '#35606B', '#6B8E23', '#C08A1C'],
  } as const;
  let steinFarbe = $state<keyof typeof STEINE>('weiss'), palette = $state<keyof typeof PALETTEN>('standard');
  onMount(() => {
    void lesen<keyof typeof STEINE>('sperrsteine/stein').then((w) => { if (w && w in STEINE) steinFarbe = w; });
    void lesen<keyof typeof PALETTEN>('sperrsteine/farben').then((w) => { if (w && w in PALETTEN) palette = w; });
    void lesen<keyof typeof TEMPI>('sperrsteine/tempo').then((w) => { if (w && w in TEMPI) tempo = w; });
  });
  const farbStil = $derived.by(() => {
    const st = STEINE[steinFarbe], pl = PALETTEN[palette];
    return `--s1:${st[0]};--s2:${st[1]};--s3:${st[2]};--kr:${st[3]};` + (pl ? pl.map((c, i) => `--sp${i}:${c}`).join(';') : '');
  });

  // Vorschaltseite
  let anzahl = $state(2), art = $state<'computer' | 'tisch' | 'online'>('computer'), stufe = $state(2);
  const los = () => {
    if (art === 'online') { void onlineWahl?.weiter(); return; }
    partie.neu(art === 'computer' ? [0, ...Array<number>(anzahl - 1).fill(stufe)] : Array<number>(anzahl).fill(0));
  };

  // Spiel: online der Stand des Raums, sonst die eigene Partie
  const laenge = $derived(raumTag ? (ol?.stand.laenge ?? 0) : partie.laenge);
  const z = $derived.by(() => { void partie.laenge; return raumTag ? (ol?.stand.zustand ?? null) : partie.zustand; });
  const ende = $derived.by(() => { void partie.laenge; return raumTag ? (ol?.stand.ende ?? null) : partie.ende; });
  const nMenschen = $derived(partie.modus ? partie.modus.plaetze.filter((x) => x === 0).length : 0);
  /** „Du“ nur, wenn genau ein Mensch gegen Computer spielt (online: der eigene Platz); sonst Spielernummer. */
  const istDu = (p: number) => (raumTag ? p === ol?.meinPlatz : partie.modus?.plaetze[p] === 0 && nMenschen === 1 && partie.modus.plaetze.some((x) => x > 0));
  const name = (p: number) => (raumTag ? raum.name(p, t('brett.du'), (n) => t('brett.spieler', n))
    : partie.modus?.plaetze[p] === 0 ? (istDu(p) ? t('brett.du') : t('brett.spieler', p + 1)) : t('sperr.computerNr', p + 1));
  /** Darf jemand an diesem Gerät jetzt etwas tun? Online nicht, solange der gemeinsame Wurf läuft. */
  const menschDran = $derived(raumTag ? !!ol?.ziehenDarf && !ol.stand.wurf : partie.menschDran);
  const ziehen = (zug: Z) => (raumTag ? raum.zug(zug) : partie.ziehen(zug));
  /** Online legt der gemeinsame Zufall die Augen fest; die 1 ist nur ein Platzhalter. */
  const wuerfeln = () => (raumTag ? raum.zug({ t: 'wurf', augen: 1 }) : partie.wuerfeln());

  let wahl = $state<number | null>(null); // gewählte Figur (Feld, -1 = Haus)
  // Ziehen (Drag-and-drop) von Figuren und dem Sperrstein in der Hand; Antippen bleibt möglich
  let zieh = $state.raw<{ id: number; x: number; y: number; quelle: 'figur' | 'stein'; bewegt: boolean; sx: number; sy: number } | null>(null);
  let vorschau = $state.raw<Z | null>(null); // gewählter Zug wartet auf Bestätigung
  let nachZiehen = false;
  const kann = $derived(menschDran && beruhigt);
  const zuege = $derived(z && kann && z.phase === 'zug' ? zugListe(z) : []);
  const frei = $derived(z && kann && z.phase === 'sperre' ? freieFelder(z) : []);
  const vonSet = $derived(new Set(zuege.map((x) => x.von)));
  const quelle = $derived(zieh && zieh.quelle === 'figur' ? zieh.id : wahl);
  const ziele = $derived(new Set(zuege.filter((x) => x.von === quelle).map((x) => x.nach)));
  $effect(() => { if (vonSet.size === 1) wahl = [...vonSet][0]!; else if (wahl !== null && !vonSet.has(wahl)) wahl = null; });

  const fx = (f: number) => FELDER[f]!.x * C + C / 2, fy = (f: number) => (HOEHE - 1 - FELDER[f]!.y) * CY + CY / 2;
  const SLOT = $derived<[number, number][]>(flach ? [[-56, 0], [-28, 0], [0, 0], [28, 0], [56, 0]] : [0, 72, 144, 216, 288].map((a) => [46 * Math.sin((a * Math.PI) / 180), 7 - 46 * Math.cos((a * Math.PI) / 180)] as [number, number]));
  const rund = (n: number) => Math.round(n * 10) / 10;
  const fuenfeck = (cx: number, cy: number, r: number) => [0, 72, 144, 216, 288].map((a) => `${rund(cx + r * Math.sin((a * Math.PI) / 180))},${rund(cy - r * Math.cos((a * Math.PI) / 180))}`).join(' ');
  /** Häuser liegen unter der untersten Reihe: Oberkante, Höhe und Mitte in Brett-Einheiten. */
  const HAUS_Y0 = $derived((HOEHE - 0.5) * CY + (flach ? 30 : 38)), HAUS_B = 3.5 * C;
  const HAUS_H = $derived(flach ? 46 : 130);
  const hausX = (p: number) => HAUS_X[z!.haus[p]!]! * C + C / 2, hausY = $derived(HAUS_Y0 + HAUS_H / 2);
  /** Mittelpunkt einer Figur: auf dem Feld oder im Haus (Platz k). */
  const ort = (p: number, k: number, f: number): [number, number] => (f >= 0 ? [fx(f), fy(f)] : [hausX(p) + SLOT[k]![0], hausY + SLOT[k]![1]]);
  const frisch = $derived(bewegt === laenge && !!alt);
  /** Weg einer Figur, die sich im letzten Zug bewegt hat: die ziehende Figur hüpft jedes Feld ab; eine geschlagene wird nach der
   *  Landung des Angreifers in einem langen Bogen ins Haus getragen. Punkte relativ zum Ziel (x, y). */
  function laufweg(p: number, k: number, f: number, x: number, y: number, von: [number, number]): Laufweg {
    const zieht = !!pfad && !!alt && p === alt.aktiv && alt.fig[p]![k] === pfad.von && f === pfad.nach;
    if (zieht) return { id: laenge, schritt: SCHRITT_MS, punkte: [[von[0] - x, von[1] - y], ...pfad!.felder.slice(0, -1).map((g) => [fx(g) - x, fy(g) - y] as [number, number])] };
    // geschlagen: der Angreifer stößt sie beim Landen in seiner Laufrichtung weg, danach wird sie im hohen Bogen heimgetragen
    const vorletzt = pfad && pfad.felder.length > 1 ? pfad.felder[pfad.felder.length - 2]! : pfad?.von ?? -1;
    const ax = vorletzt >= 0 ? fx(vorletzt) : von[0], ay = vorletzt >= 0 ? fy(vorletzt) : von[1] + 60, l = Math.hypot(von[0] - ax, von[1] - ay) || 1;
    return { id: laenge, schritt: 620, punkte: [[von[0] - x, von[1] - y]], verzoegerung: pfad ? pfad.felder.length * SCHRITT_MS - 40 : 0, stoss: [((von[0] - ax) / l) * 18, ((von[1] - ay) / l) * 18] };
  }
  const MARKEN = ['', 'ring', 'punkt', 'raute'] as const;

  const edges = $derived.by(() => { let d = ''; for (let f = 0; f < FELDER.length; f++) for (const n of NACHBARN[f]!) if (n > f) d += `M${fx(f)} ${fy(f)}L${fx(n)} ${fy(n)}`; for (const x of HAUS_X) d += `M${x * C + C / 2} ${(HOEHE - 0.5) * CY}L${x * C + C / 2} ${HAUS_Y0}`; return d; });

  function nahe(px: number, py: number, kand: { id: number; x: number; y: number }[], radius: number): number | null {
    let best: number | null = null, d = radius * radius;
    for (const k of kand) { const dx = k.x - px, dy = k.y - py, q = dx * dx + dy * dy; if (q < d) { d = q; best = k.id; } }
    return best;
  }
  const STEIN_X = (BREITE * C) / 2, steinY = $derived(HAUS_Y0 + HAUS_H / 2);
  /** Zug ausführen, oder (Einstellung) erst zur Bestätigung vormerken. */
  function anwenden(zug: Z) {
    if (einst.zugBestaetigung) { vorschau = zug; melde('tick'); return; }
    if (!ziehen(zug)) melde('falsch');
  }
  function punkt(e: PointerEvent | MouseEvent) {
    const svg = (e.currentTarget as SVGSVGElement), m = svg.getScreenCTM();
    return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : null;
  }
  function hinunter(e: PointerEvent) {
    if (!z || !kann || vorschau || (e.button ?? 0) > 0) return;
    const q = punkt(e); if (!q) return;
    if (z.phase === 'zug') {
      const von = nahe(q.x, q.y, [...vonSet].map((id) => ({ id, x: id >= 0 ? fx(id) : hausX(z.aktiv), y: id >= 0 ? fy(id) : hausY })), 62);
      if (von !== null) { zieh = { id: von, x: q.x, y: q.y, quelle: 'figur', bewegt: false, sx: q.x, sy: q.y }; (e.currentTarget as Element).setPointerCapture(e.pointerId); }
    } else if (z.phase === 'sperre' && Math.hypot(q.x - STEIN_X, q.y - steinY) < 60) {
      zieh = { id: -2, x: q.x, y: q.y, quelle: 'stein', bewegt: false, sx: q.x, sy: q.y }; (e.currentTarget as Element).setPointerCapture(e.pointerId);
    }
  }
  function bewege(e: PointerEvent) {
    if (!zieh) return;
    const q = punkt(e); if (!q) return;
    zieh = { ...zieh, x: q.x, y: q.y, bewegt: zieh.bewegt || Math.hypot(q.x - zieh.sx, q.y - zieh.sy) > 14 };
  }
  function hoch(e: PointerEvent) {
    const g = zieh; zieh = null;
    if (!g || !g.bewegt || !z) return;
    nachZiehen = true; setTimeout(() => (nachZiehen = false), 60);
    const q = punkt(e); if (!q) return;
    if (g.quelle === 'figur') {
      const ziel = nahe(q.x, q.y, [...ziele].map((id) => ({ id, x: fx(id), y: fy(id) })), 62);
      if (ziel !== null) { wahl = g.id; anwenden({ t: 'zug', von: g.id, nach: ziel }); } else melde('falsch');
    } else {
      const f = nahe(q.x, q.y, frei.map((id) => ({ id, x: fx(id), y: fy(id) })), 70);
      if (f !== null) anwenden({ t: 'sperre', feld: f }); else melde('falsch');
    }
  }
  function bestaetigen() { const zg = vorschau; vorschau = null; if (zg && !ziehen(zg)) melde('falsch'); }
  function tippe(e: MouseEvent) {
    if (nachZiehen) { nachZiehen = false; return; }
    if (!z || !kann || vorschau) return;
    const svg = e.currentTarget as SVGSVGElement, m = svg.getScreenCTM();
    if (!m) return;
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const feldKand = (ids: Iterable<number>) => [...ids].map((id) => ({ id, x: id >= 0 ? fx(id) : hausX(z.aktiv), y: id >= 0 ? fy(id) : hausY }));
    if (z.phase === 'sperre') {
      const f = nahe(q.x, q.y, feldKand(frei), 70);
      if (f !== null) anwenden({ t: 'sperre', feld: f }); else melde('falsch');
      return;
    }
    if (z.phase !== 'zug') return;
    if (wahl !== null) {
      const ziel = nahe(q.x, q.y, feldKand(ziele), 62);
      if (ziel !== null) { anwenden({ t: 'zug', von: wahl, nach: ziel }); return; }
    }
    const von = nahe(q.x, q.y, feldKand(vonSet), 62);
    if (von !== null) { wahl = wahl === von ? null : von; melde('tick'); return; }
    melde('falsch');
  }

  const hinweis = $derived.by(() => {
    if (!z || ende) return ' ';
    if (raumTag && ol) {
      if (raum.zugFehler) return t('online.zugFehler', sperreText(raum.zugFehler as never));
      if (ol.stand.wurf) {
        const fehlt = ol.stand.wurf.wartetAuf.filter((p) => p !== ol.stand.ich).map((p) => name(ol.stand.kopf?.spieler.indexOf(p) ?? 0));
        return fehlt.length ? t('online.wurfWartet', fehlt.join(', ')) : t('online.wurf');
      }
      if (ol.sperre && ol.sperre !== 'nicht-am-zug') return sperreText(ol.sperre);
    }
    if (!menschDran) return z.letzte.art === 'aussetzen' ? t('sperr.aussetzt', name(z.wer), z.letzte.augen) : ' ';
    return z.phase === 'wurf' ? t('sperr.hinweis.wurf') : z.phase === 'sperre' ? t('sperr.hinweis.sperre') : wahl === null ? t('sperr.hinweis.figur') : t('sperr.hinweis.ziel');
  });
  const zeile1 = $derived.by(() => {
    if (!z) return '';
    if (ende) {
      const w = ende.sieger[0]!;
      if (raumTag) return istDu(w) ? t('brett.duGewinnst') : t('online.gewonnen', name(w));
      const m = partie.modus!;
      return m.plaetze[w] === 0 ? (istDu(w) ? t('brett.duGewinnst') : t('brett.spielerGewinnt', w + 1)) : t('sperr.computerGewinnt', w + 1);
    }
    return istDu(z.aktiv) ? t('brett.duDran') : t('brett.spielerDran', name(z.aktiv));
  });

  const PUNKTE: Record<number, [number, number][]> = {
    1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  };

  let sicher = $state(false), sicherUhr: ReturnType<typeof setTimeout> | undefined;
  function beenden() {
    if (!sicher) { sicher = true; clearTimeout(sicherUhr); sicherUhr = setTimeout(() => (sicher = false), 3000); return; }
    clearTimeout(sicherUhr); sicher = false; partie.beenden();
  }
  onDestroy(() => clearTimeout(sicherUhr));
</script>

{#snippet figur(p: number, x: number, y: number, r: number, seed = 0)}
  {#if look === 'klar'}
    <Glanz cx={x} cy={y} {r} licht={false} />
    <circle cx={x} cy={y} {r} style:fill="var(--sp{p})" stroke="#fff" stroke-width={Math.max(2, r * 0.13)} />
    <Glanz cx={x} cy={y} {r} schatten={false} />
  {:else}
    <!-- Holzkegel von oben gesehen (gleiche Ansicht wie das Brett): Schatten, Fuß, Kegelhang, Kopf; Licht oben links.
         Lackton, Drechselringe, Kopfsitz und Kratzer je Figur ein wenig anders. -->
    {@const dx = (abw(seed, 3) - 0.5) * r * 0.06}
    {@const dy = (abw(seed, 4) - 0.5) * r * 0.06}
    {@const ton = 0.04 + abw(seed, 5) * 0.12}
    <circle class="kegel-schatten" cx={x + r * 0.2} cy={y + r * 0.26} r={r * 0.96} />
    <circle cx={x} cy={y} r={r * 0.96} style:fill="var(--sp{p})" />
    <circle cx={x} cy={y} r={r * 0.96} fill="#000" opacity={0.2 + ton} />
    <circle cx={x} cy={y} r={r * 0.72} style:fill="var(--sp{p})" />
    <circle cx={x} cy={y} r={r * 0.72} fill="url(#hangLicht)" />
    <circle cx={x} cy={y} r={r * (0.56 + abw(seed, 7) * 0.04)} fill="none" stroke="#000" stroke-width={r * 0.03} opacity={0.12 + abw(seed, 9) * 0.1} />
    <circle cx={x + dx} cy={y + dy} r={r * 0.4} style:fill="var(--sp{p})" />
    <circle cx={x + dx} cy={y + dy} r={r * 0.4} fill="url(#kopfOben)" />
    <ellipse cx={x + dx - r * 0.12} cy={y + dy - r * 0.15} rx={r * 0.13} ry={r * 0.08} fill="#fff" opacity={0.3 + abw(seed, 11) * 0.2} />
    <path d="M{x - r * 0.82} {y + r * (0.1 + abw(seed, 13) * 0.4)}a{r * 0.9} {r * 0.9} 0 0 0 {r * 0.2} {r * 0.45}" fill="none" stroke="#fff" stroke-width={r * 0.06} stroke-linecap="round" opacity={0.12 + abw(seed, 17) * 0.25} />
  {/if}
  {#if !einst.figurenZeichen}{:else if MARKEN[p] === 'ring'}<circle cx={x} cy={y} r={r * 0.5} fill="none" stroke="var(--grund)" stroke-opacity="0.9" stroke-width={r * 0.16} />
  {:else if MARKEN[p] === 'punkt'}<circle cx={x} cy={y} r={r * 0.26} fill="var(--grund)" fill-opacity="0.9" />
  {:else if MARKEN[p] === 'raute'}<rect x={x - r * 0.27} y={y - r * 0.27} width={r * 0.54} height={r * 0.54} transform="rotate(45 {x} {y})" fill="var(--grund)" fill-opacity="0.9" />{/if}
{/snippet}

{#snippet brettBild()}
  <div class="brettbox" bind:clientWidth={brettBreite}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <svg class="sperr {look}" style={farbStil} viewBox="0 0 {BREITE * C} {HAUS_Y0 + HAUS_H + 14}" role="img" aria-label={t('sperr.brett')} onclick={tippe} onpointerdown={hinunter} onpointermove={bewege} onpointerup={hoch} onpointercancel={() => (zieh = null)}>
    <defs>
      <radialGradient id="hangLicht" cx="38%" cy="34%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".24" /><stop offset=".6" stop-color="#000" stop-opacity="0" /><stop offset="1" stop-color="#000" stop-opacity=".38" /></radialGradient>
      <radialGradient id="kopfOben" cx="36%" cy="32%" r="78%"><stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset=".55" stop-color="#000" stop-opacity="0" /><stop offset="1" stop-color="#000" stop-opacity=".4" /></radialGradient>
      <radialGradient id="lochH" cx="58%" cy="60%" r="75%"><stop offset="0" stop-color="#4B2F19" /><stop offset="1" stop-color="#2E1B0D" /></radialGradient>
      <radialGradient id="lochHR" cx="50%" cy="62%" r="70%"><stop offset="0" stop-color="#E0604D" /><stop offset="1" stop-color="#8E241A" /></radialGradient>
      <radialGradient id="steinH" cx="38%" cy="34%" r="80%"><stop offset="0" stop-color="#6B6058" /><stop offset=".6" stop-color="#2E2824" /><stop offset="1" stop-color="#16110E" /></radialGradient>
      <radialGradient id="lochG" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="#F4F5F8" /><stop offset="1" stop-color="#D5D9E1" /></radialGradient>
      <radialGradient id="lochR" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="#FFE3DF" /><stop offset="1" stop-color="#F2A9A0" /></radialGradient>
      <radialGradient id="steinF" cx="38%" cy="34%" r="80%"><stop offset="0" style:stop-color="var(--s1)" /><stop offset=".6" style:stop-color="var(--s2)" /><stop offset="1" style:stop-color="var(--s3)" /></radialGradient>
      <linearGradient id="steinG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A4F5A" /><stop offset="1" stop-color="#1F2229" /></linearGradient>
      <linearGradient id="platteG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" /><stop offset="1" stop-color="#E8EAF0" /></linearGradient>
      <filter id="schattenS" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="3" dy="4" stdDeviation="2.4" flood-color="#000" flood-opacity=".38" /></filter>
    </defs>
    <rect class="platte" x="0" y="0" width={BREITE * C} height={HAUS_Y0 + HAUS_H + 14} rx="28" style:stroke={!ende && look !== 'klar' ? `var(--sp${z!.aktiv})` : undefined} style:stroke-width={!ende && look !== 'klar' ? 22 : undefined} class:duDran={kann} />
    {#each HAUS_X as _, h (h)}
      {@const besitzer = z!.haus.indexOf(h)}
      {@const hx = HAUS_X[h]! * C + C / 2}
      {@const dran = besitzer >= 0 && besitzer === z!.aktiv && !ende}
      {@const fuell = besitzer >= 0 ? `color-mix(in srgb, var(--sp${besitzer}) ${dran ? 38 : 20}%, transparent)` : 'transparent'}
      {#if flach}
        <rect x={hx - HAUS_B / 2} y={HAUS_Y0} width={HAUS_B} height={HAUS_H} rx="23" style:fill={fuell} style:stroke={besitzer >= 0 ? `var(--sp${besitzer})` : 'var(--wr)'} stroke-width={dran ? 7 : 3} stroke-dasharray={dran ? undefined : '2 7'} stroke-linecap="round" opacity={besitzer >= 0 ? (dran || ende ? 1 : 0.6) : 0.5} />
      {:else}
        <polygon points={fuenfeck(hx, HAUS_Y0 + 72, 72)} stroke-linejoin="round" style:fill={fuell} style:stroke={besitzer >= 0 ? `var(--sp${besitzer})` : 'var(--wr)'} stroke-width={dran ? 7 : 3} stroke-dasharray={dran ? undefined : '2 7'} stroke-linecap="round" opacity={besitzer >= 0 ? (dran || ende ? 1 : 0.6) : 0.5} />
      {/if}
    {/each}
    <path d={edges} fill="none" class="wegrand" stroke-width="5" stroke-linecap="round" />
    {#each FELDER as _, f (f)}<circle class="loch" class:rot={MARKIERT.has(f)} cx={fx(f) + (abw(f, 1) - 0.5) * 1.2} cy={fy(f) + (abw(f, 2) - 0.5) * 1.2} r="26" style:opacity={0.9 + abw(f, 4) * 0.1} />{/each}
    <!-- Ziel oben: goldener Stern -->
    <circle cx={fx(ZIEL)} cy={fy(ZIEL)} r="30" fill="#E9B23C" />
    <path transform="translate({fx(ZIEL)} {fy(ZIEL)}) scale(1.15)" d="M0 -17L5 -6 17 -5 8 3 11 15 0 9 -11 15 -8 3 -17 -5 -5 -6Z" fill="#fff" fill-opacity="0.95" />

    <!-- mögliche Ziele und freie Felder für einen Sperrstein -->
    {#each frei as f (f)}<circle cx={fx(f)} cy={fy(f)} r="11" fill="var(--akzent)" opacity="0.75" />{/each}
    {#each [...ziele] as f (f)}
      <circle cx={fx(f)} cy={fy(f)} r="30" fill="none" stroke="var(--akzent)" stroke-width="6" class="ziel" />
      <circle cx={fx(f)} cy={fy(f)} r="14" fill="var(--akzent)" opacity="0.9" class="ziel" />
    {/each}

    <!-- Sperrsteine -->
    {#each z!.sperren as f (f)}
      <g class="sperre">
        <circle cx={fx(f) + (abw(f, 6) - 0.5)} cy={fy(f) + (abw(f, 7) - 0.5)} r="21" class="stein" style:opacity={0.9 + abw(f, 8) * 0.1} />
        <path d="M{fx(f) - 11} {fy(f) - 11}L{fx(f) + 11} {fy(f) + 11}M{fx(f) + 11} {fy(f) - 11}L{fx(f) - 11} {fy(f) + 11}" class="kreuz" stroke-width="5" stroke-linecap="round" />
      </g>
    {/each}

    <!-- Sperrstein in der Hand (zum Ziehen auf ein freies Feld) -->
    {#if z!.phase === 'sperre' && kann}
      <g class="stein-hand" transform="translate({zieh && zieh.quelle === 'stein' ? zieh.x : STEIN_X} {zieh && zieh.quelle === 'stein' ? zieh.y : steinY}) scale({zieh && zieh.quelle === 'stein' ? 1.3 : 1})">
        <circle r="21" class="stein" /><path d="M-11 -11L11 11M11 -11L-11 11" class="kreuz" stroke-width="5" stroke-linecap="round" />
      </g>
    {/if}
    {#if vorschau}
      {#if vorschau.t === 'sperre'}
        <g opacity="0.6" transform="translate({fx(vorschau.feld)} {fy(vorschau.feld)})"><circle r="21" class="stein" /><path d="M-11 -11L11 11M11 -11L-11 11" class="kreuz" stroke-width="5" stroke-linecap="round" /></g>
      {:else if vorschau.t === 'zug'}
        <g opacity="0.55">{@render figur(z!.aktiv, fx(vorschau.nach), fy(vorschau.nach), 23)}</g>
        <circle cx={fx(vorschau.nach)} cy={fy(vorschau.nach)} r="32" fill="none" stroke="var(--akzent)" stroke-width="5" stroke-dasharray="6 6" />
      {/if}
    {/if}

    <!-- Figuren (alle gleich groß; Marke je Platz: kein Zeichen, Ring, Punkt, Raute) -->
    {#each z!.fig as figs, p (p)}
      {#each figs as f, k (`${p}-${k}`)}
        {@const gez = !!zieh && zieh.quelle === 'figur' && p === z!.aktiv && f === zieh.id && k === figs.indexOf(f)}
        {@const [x, y] = gez ? [zieh!.x, zieh!.y] : ort(p, k, f)}
        {@const von = frisch && alt && alt.fig[p]![k] !== f ? ort(p, k, alt.fig[p]![k]!) : null}
        <g use:schreiten={von && !gez ? laufweg(p, k, f, x, y, von) : null} class:waehlbar={kann && z!.phase === 'zug' && vonSet.has(f) && f >= 0} class:gehoben={gez}>
          {@render figur(p, x, y, (f >= 0 ? 23 : flach ? 14 : 20) * (gez ? 1.2 : 1), p * 5 + k)}
          {#if f >= 0 && wahl === f && p === z!.aktiv && kann}<circle cx={x} cy={y} r="33" fill="none" stroke="var(--akzent)" stroke-width="6" />{/if}
        </g>
      {/each}
    {/each}
    {#if kann && z!.phase === 'zug' && vonSet.has(-1)}
      <rect x={hausX(z!.aktiv) - HAUS_B / 2 - 4} y={HAUS_Y0 - 4} width={HAUS_B + 8} height={HAUS_H + 8} rx="30" fill="none" stroke={wahl === -1 ? 'var(--akzent)' : 'var(--text)'} stroke-opacity={wahl === -1 ? 1 : 0.35} stroke-width="5" stroke-dasharray={wahl === -1 ? '0' : '9 8'} />
    {/if}
  </svg>
  <Wuerfel3D bind:this={w3d} {kante} greifbar={kann && z?.phase === 'wurf' && !ende} onwurf={() => wuerfeln()} />
  </div>
{/snippet}

{#snippet wuerfelKnopf()}
  <button class="knopf wurf" class:auffordern={kann && z!.phase === 'wurf'} disabled={!(kann && z!.phase === 'wurf')} onclick={() => wuerfeln()} aria-label={knopfAugen ? `${t('sperr.wuerfeln')}. ${t('sperr.augen', knopfAugen)}` : t('sperr.wuerfeln')}>
    <svg bind:this={wuerfelEl} viewBox="0 0 48 48" class="wuerfel" aria-hidden="true">
      <rect x="3" y="3" width="42" height="42" rx="9" class="w-korper" />
      <rect class="wglanz" x="4.5" y="4.5" width="39" height="39" rx="8.5" />
      {#each PUNKTE[knopfAugen ?? 0] ?? [] as [dx, dy], i (i)}<circle class="auge" cx={24 + dx * 11 + (abw(i, 31) - 0.5) * 0.8} cy={24 + dy * 11 + (abw(i, 33) - 0.5) * 0.8} r={4 + abw(i, 35) * 0.5} />{/each}
    </svg>
    <span>{t('sperr.wuerfeln')}</span>
  </button>
{/snippet}

{#if raumTag}
  <OnlineSpiel lage={ol} link={raum.link} fehlt={raum.fehlt} spielId="sperrsteine" {zeile1} zeile2={hinweis}
    bereit={(b) => raum.bereit(b)} starten={() => raum.starten()} verlassen={() => void raum.verlassen(raumTag)} erneut={() => raum.wecken()}>
    {#snippet punkt()}<svg class="punkt" viewBox="0 0 20 20" aria-hidden="true" style:opacity={ende || !z ? 0 : 1}><circle cx="10" cy="10" r="9" style:fill="var(--sp{z?.aktiv ?? 0})" /></svg>{/snippet}
    {#snippet flaeche()}{#if z}{@render brettBild()}{/if}{/snippet}
    {#snippet aktion()}{#if z}{@render wuerfelKnopf()}{/if}{/snippet}
  </OnlineSpiel>
{:else if !partie.modus || !partie.zustand}
  {#if partie.geladen}
    <Vorschalt spielen={los} spielenText={art === 'online' ? onlineKnopf || undefined : undefined}>
      {#snippet optionen()}
        <Wahl titel={t('vorschalt.mitspielen')} werte={[{ wert: 'computer' as const, text: t('sperr.gegenComputer') }, { wert: 'tisch' as const, text: t('sperr.alleAmGeraet') }, { wert: 'online' as const, text: t('vorschalt.online') }]} bind:wert={art} merke="sperrsteine/art" />
        {#if art === 'online'}
          <OnlineWahl bind:this={onlineWahl} spielId="sperrsteine" bind:knopfText={onlineKnopf} bind:arbeitet={onlineArbeitet} />
        {/if}
        <!-- online bestimmt der Raum die Spielerzahl (alle Bereiten, höchstens vier) -->
        <div class="optionen" class:weg={art === 'online'}>
          <Wahl titel={t('sperr.anzahl')} werte={[2, 3, 4].map((k) => ({ wert: k, text: t('sperr.zahl', k) }))} bind:wert={anzahl} merke="sperrsteine/anzahl" />
        </div>
        <div class="optionen" class:aus={art !== 'computer'} class:weg={art === 'online'} inert={art !== 'computer'}>
          <Wahl titel={t('vorschalt.staerke')} werte={[1, 2, 3, 4, 5].map((k) => ({ wert: k, text: t(`ki.stufe${k}` as 'ki.stufe1') }))} bind:wert={stufe} merke="sperrsteine/stufe" />
          <p class="leise klein">{t('brett.computerSiehtNur')}</p>
        </div>
        <Wahl titel={t('sperr.lauftempo')} werte={(['gemaechlich', 'normal', 'flott'] as const).map((w) => ({ wert: w, text: t(`sperr.tempo.${w}`) }))} bind:wert={tempo} merke="sperrsteine/tempo" />
        <Wahl titel={t('sperr.farbeSteine')} werte={(['weiss', 'schwarz', 'grau', 'rot'] as const).map((w) => ({ wert: w, text: t(`sperr.stein.${w}`) }))} bind:wert={steinFarbe} merke="sperrsteine/stein" />
        <Wahl titel={t('sperr.farbenSpieler')} werte={(['standard', 'klassisch', 'kraeftig', 'erdig'] as const).map((w) => ({ wert: w, text: t(`sperr.palette.${w}`) }))} bind:wert={palette} merke="sperrsteine/farben" />
        <div class="farbprobe" style={farbStil} aria-hidden="true">
          <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="url(#steinProbe)" /><defs><radialGradient id="steinProbe" cx="38%" cy="34%" r="80%"><stop offset="0" style:stop-color="var(--s1)" /><stop offset=".6" style:stop-color="var(--s2)" /><stop offset="1" style:stop-color="var(--s3)" /></radialGradient></defs></svg>
          {#each [0, 1, 2, 3] as i (i)}<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" style:fill="var(--sp{i})" /></svg>{/each}
        </div>
      {/snippet}
      {#snippet stand()}
        {@const b = partie.bilanz[String(stufe)] ?? [0, 0, 0]}
        <Werte werte={[{ wert: String(b[0]), text: t('vorschalt.siege') }, { wert: String(b[2]), text: t('vorschalt.niederlagen') }]} />
        <p class="leise klein">{t('vorschalt.gegenStufe', t(`ki.stufe${stufe}` as 'ki.stufe1'))}</p>
      {/snippet}
    </Vorschalt>
  {/if}
{:else}
  <div class="spiel" class:seite style={farbStil}>
    <div class="status" class:duDran={kann} style:--dran="var(--sp{z?.aktiv ?? 0})" aria-live="polite">
      <p class="z1">
        <svg class="punkt" viewBox="0 0 20 20" aria-hidden="true" style:opacity={ende ? 0 : 1}><circle cx="10" cy="10" r="9" style:fill="var(--sp{z!.aktiv})" /></svg>
        <span>{zeile1}</span>
      </p>
      <p class="z2 leise">{hinweis}</p>
    </div>
    <div class="flaeche">
      {@render brettBild()}
    </div>
    <div class="leiste">
      {#if ende}
        <button class="knopf leise" onclick={() => partie.beenden()}>{t('brett.anderePartie')}</button>
        <button class="knopf" onclick={() => partie.nochmal()}>{t('brett.nochEinmal')}</button>
      {:else if vorschau}
        <button class="knopf leise" onclick={() => (vorschau = null)}>{t('app.zurueck')}</button>
        <button class="knopf" onclick={bestaetigen}>{t('sperr.bestaetigen')}</button>
      {:else}
        {@render wuerfelKnopf()}
        <button class="knopf leise" onclick={beenden}>{t(sicher ? 'brett.wirklich' : 'brett.beenden')}</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .optionen { display: grid; gap: var(--a4); transition: opacity var(--dauer); }
  .optionen.aus { opacity: .35; }
  .optionen.weg { display: none; }
  .farbprobe { display: flex; gap: 8px; justify-content: center; }
  .farbprobe svg { width: 32px; height: 32px; filter: drop-shadow(0 2px 2px rgb(0 0 0 / .3)); }
  .klein { font-size: 14px; margin: var(--a2) 0 0; }
  .spiel { display: flex; flex-direction: column; align-items: stretch; gap: var(--a2); flex: 1; min-height: 0; }
  /* Zwei Zeilen fester Höhe: wechselnde Texte verschieben nie das Brett. */
  .status { display: grid; gap: 2px; }
  .status p { margin: 0; text-align: center; text-wrap: balance; hyphens: manual; overflow-wrap: normal; }
  .z1 { height: 24px; font-size: 17px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: var(--a2); }
  .z2 { height: 20px; font-size: 14px; line-height: 20px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .punkt { width: 16px; height: 16px; flex: none; transition: opacity var(--dauer); }
  .spiel.seite { height: calc(100dvh - 92px); flex: none; display: grid; grid-template-columns: minmax(0, 1fr) minmax(200px, 260px); grid-template-rows: auto 1fr auto; column-gap: var(--a4); }
  .spiel.seite .flaeche { grid-column: 1; grid-row: 1 / 4; min-height: 0; }
  .spiel.seite .status { grid-column: 2; grid-row: 1; align-content: start; }
  .spiel.seite .leiste { grid-column: 2; grid-row: 3; grid-template-columns: 1fr; }
  .flaeche { flex: 1; min-height: 300px; position: relative; }
  .gehoben { filter: drop-shadow(0 8px 6px rgba(0, 0, 0, .35)); pointer-events: none; }
  .stein-hand { animation: puls 1.4s ease-in-out infinite; transform-box: fill-box; }
  .sperr { --pl: #F1E3C0; --pl2: #CDB98A; --wr: #6B5A3A; --lo: #2A241B; --lo-r: #2A241B; --ro: #D6402F; --st: #F7F1E1; --kr: #2A241B; }
  .sperr.glas { --pl: #F6F7FA; --pl2: #D9DCE4; --wr: #C5CAD6; --lo: #E3E6EC; --lo-r: #B9BFCC; --ro: #EF8B80; --st: #2A2D35; --kr: #2A2D35; }
  .sperr.glas .platte { fill: url(#platteG); stroke-width: 2; }
  .sperr.glas .wegrand { stroke-width: 4; stroke-opacity: .8; }
  .sperr.glas .loch { fill: url(#lochG); stroke: rgba(40, 50, 80, .22); stroke-width: 1.5; r: 20px; }
  .sperr.glas .loch.rot { fill: url(#lochR); stroke: rgba(200, 70, 60, .5); }
  .sperr.glas .stein { fill: url(#steinG); stroke: none; filter: url(#schattenS); }
  .sperr.glas .kreuz { display: none; }
  .sperr.sand { --pl: #F1E3C0; --pl2: #CDB98A; --wr: #6B5A3A; --lo: #2A241B; --lo-r: #2A241B; --ro: #D6402F; }
  .sperr.nacht { --pl: #121826; --pl2: #3B4B6E; --wr: #4B5C85; --lo: #0A0E18; --lo-r: #7C90C4; --ro: #E2574A; --st: #E8ECF7; --kr: #121826; }
  .sperr.holz { --pl: #B9803F; --pl2: #6B4220; --wr: #5A3519; --lo: #3A2212; --lo-r: #E8C58F; --ro: #B4382B; --st: #2A2420; --kr: #2A2420; background: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%22720%22%20height%3D%221000%22%3E%3Cdefs%3E%3Cfilter%20id%3D%22w%22%20x%3D%220%22%20y%3D%220%22%20width%3D%22100%25%22%20height%3D%22100%25%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.006%200.16%22%20numOctaves%3D%224%22%20seed%3D%227%22/%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.45%20%200%200%200%200%200.27%20%200%200%200%200%200.12%20%200%200%200%20-2.2%201.5%22/%3E%3C/filter%3E%3Cfilter%20id%3D%22f%22%20x%3D%220%22%20y%3D%220%22%20width%3D%22100%25%22%20height%3D%22100%25%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.02%22%20numOctaves%3D%223%22%20seed%3D%223%22/%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.25%20%200%200%200%200%200.12%20%200%200%200%200%200.04%20%200%200%200%20-1.6%200.95%22/%3E%3C/filter%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%23C98F52%22/%3E%3Cstop%20offset%3D%22.5%22%20stop-color%3D%22%23BE8447%22/%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23A9703B%22/%3E%3C/linearGradient%3E%3CradialGradient%20id%3D%22v%22%20cx%3D%2250%25%22%20cy%3D%2245%25%22%20r%3D%2275%25%22%3E%3Cstop%20offset%3D%220.55%22%20stop-color%3D%22%23000%22%20stop-opacity%3D%220%22/%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%232a1608%22%20stop-opacity%3D%22.5%22/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect%20width%3D%22720%22%20height%3D%221000%22%20fill%3D%22url%28%23g%29%22/%3E%3Crect%20width%3D%22720%22%20height%3D%221000%22%20filter%3D%22url%28%23w%29%22%20opacity%3D%22.55%22/%3E%3Crect%20width%3D%22720%22%20height%3D%221000%22%20filter%3D%22url%28%23f%29%22%20opacity%3D%22.35%22/%3E%3Cpath%20d%3D%22M326%20560l76%20-1%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.8%22%20opacity%3D%220.23%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M133%20512l23%208%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.5%22%20opacity%3D%220.17%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M65%20810l35%20-13%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%221.1%22%20opacity%3D%220.29%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M471%20616l-62%20-14%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.8%22%20opacity%3D%220.13%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M137%20242l-85%20-1%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.7%22%20opacity%3D%220.27%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M374%20640l-0%205%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.7%22%20opacity%3D%220.17%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M718%20996l61%206%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.6%22%20opacity%3D%220.16%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M208%2070l48%20-3%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.0%22%20opacity%3D%220.19%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M690%20847l-90%20-8%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%221.0%22%20opacity%3D%220.20%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M706%20397l-77%204%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.9%22%20opacity%3D%220.17%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M63%20333l84%207%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.5%22%20opacity%3D%220.16%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M73%2060l53%20-9%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.8%22%20opacity%3D%220.20%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M137%20732l-66%204%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.5%22%20opacity%3D%220.20%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M153%20270l85%208%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.6%22%20opacity%3D%220.28%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M152%20394l64%204%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.5%22%20opacity%3D%220.30%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M154%20258l49%20-5%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.6%22%20opacity%3D%220.13%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M65%20583l-46%203%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.7%22%20opacity%3D%220.20%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M691%20484l13%2010%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.5%22%20opacity%3D%220.15%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M654%20818l-45%20-9%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.9%22%20opacity%3D%220.29%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M142%20950l69%203%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.7%22%20opacity%3D%220.14%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M28%20963l-47%206%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.6%22%20opacity%3D%220.27%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M429%20293l-58%206%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.4%22%20opacity%3D%220.16%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M403%20852l21%20-6%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%221.0%22%20opacity%3D%220.16%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M12%20269l-10%20-12%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.5%22%20opacity%3D%220.19%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M412%20132l-25%2011%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%221.1%22%20opacity%3D%220.24%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M498%20584l-65%20-13%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.4%22%20opacity%3D%220.28%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M505%20963l-86%204%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.7%22%20opacity%3D%220.25%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M230%20999l-76%201%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.9%22%20opacity%3D%220.28%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M531%20704l53%2012%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.6%22%20opacity%3D%220.24%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M649%20871l-15%208%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.0%22%20opacity%3D%220.22%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M450%20382l15%203%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.5%22%20opacity%3D%220.24%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M715%20880l41%20-3%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.9%22%20opacity%3D%220.22%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M317%20838l-75%207%22%20stroke%3D%22%232a1608%22%20stroke-width%3D%220.4%22%20opacity%3D%220.23%22%20fill%3D%22none%22/%3E%3Cpath%20d%3D%22M346%20230l36%20-0%22%20stroke%3D%22%23fff%22%20stroke-width%3D%220.8%22%20opacity%3D%220.29%22%20fill%3D%22none%22/%3E%3Crect%20width%3D%22720%22%20height%3D%221000%22%20fill%3D%22url%28%23v%29%22/%3E%3C/svg%3E") center / cover; border-radius: 28px; }
  .sperr.holz .platte { fill: none; stroke: #5B3716; stroke-width: 6; }
  .sperr.holz .wegrand { stroke: #4A2B13; stroke-width: 6; stroke-opacity: .9; }
  .sperr.holz .loch { fill: url(#lochH); stroke: rgba(255, 224, 170, .55); stroke-width: 1.6; r: 22px; }
  .sperr.holz .loch.rot { fill: url(#lochHR); stroke: rgba(255, 190, 150, .7); }
  .sperr.holz .stein { fill: url(#steinH); stroke: rgba(255, 255, 255, .22); stroke-width: 1.5; filter: url(#schattenS); }
  .sperr.holz .kreuz { display: none; }
  .sperr.wiese { --pl: #CFE3B2; --pl2: #6F9450; --wr: #4E6E36; --lo: #2F4A22; --lo-r: #2F4A22; --ro: #D6402F; --st: #FBF7E4; --kr: #2F4A22; }
  .sperr.klar { --pl: transparent; --pl2: transparent; --wr: var(--text); --lo: var(--loch); --lo-r: var(--text); --ro: var(--akzent); --st: #1F1F1F; --kr: #fff; }
  .platte { fill: var(--pl); stroke: var(--pl2); stroke-width: 5; }
  .sperr.klar .platte { stroke: none; }
  .wegrand { stroke: var(--wr); }
  .sperr.klar .wegrand { stroke-opacity: .32; stroke-width: 7; }
  .loch { fill: var(--lo); stroke: var(--lo-r); stroke-width: 3; }
  .sperr.klar .loch { r: 17px; stroke-opacity: .32; }
  .loch.rot { fill: var(--ro); stroke: var(--ro); }
  .stein { fill: var(--st); stroke: var(--kr); stroke-width: 3; }
  /* Farbe der Sperrsteine aus dem Spielmenü, in jedem Brettdesign (Lichtverlauf wie gedrechselt) */
  .sperr .stein, .sperr.holz .stein, .sperr.glas .stein { fill: url(#steinF); stroke: color-mix(in srgb, var(--s3) 70%, transparent); stroke-width: 1.5; }
  .kreuz { stroke: var(--kr); }
  /* Brett füllt die Fläche, ohne sie aus seiner Breite heraus höher zu machen (sonst fallen die Knöpfe unten aus dem Bild) */
  .brettbox { position: absolute; inset: 0; }
  .sperr { inset: 0; width: 100%; height: 100%; max-width: 720px; margin: 0 auto; touch-action: none; cursor: pointer; -webkit-tap-highlight-color: transparent; user-select: none; }
  .leiste { display: grid; grid-template-columns: 1fr 1fr; gap: var(--a2); align-items: center; }
  .leiste .knopf { padding: 0 var(--a2); min-width: 0; }
  .wurf { gap: var(--a2); }
  .w-korper { fill: #E6C08A; stroke: #7B4F25; stroke-width: 2.5; }
  .auge { fill: #2A180B; }
  .kegel-schatten { fill: rgba(30, 14, 4, .32); }
  .wuerfel { width: 32px; height: 32px; flex: none; }
  .wurf:disabled { opacity: 1; }
  .wurf:disabled span { opacity: .55; }
  .ziel { pointer-events: none; animation: puls 1.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
  @keyframes puls { 50% { opacity: .55; } }
  /* Wer dran ist (Nutzer 20.12.: Rahmen zu dünn, Aufforderung deutlicher): Status in Spielerfarbe, dicker Brettrand, und wenn du dran
     bist pulsiert, was du tun musst – Würfelknopf, ziehbare Figuren, Felder für den Sperrstein */
  /* Größe ist immer gleich (Rand 3 px, keine Schatten nach außen): nur Farben wechseln, nichts springt */
  .status { border-radius: var(--r2); padding: 2px 8px; border: 3px solid color-mix(in srgb, var(--dran) 45%, transparent); background: color-mix(in srgb, var(--dran) 10%, transparent); }
  .status.duDran { border-color: var(--dran); background: color-mix(in srgb, var(--dran) 22%, transparent); animation: statuspuls 1.6s ease-in-out infinite; }
  @keyframes statuspuls { 50% { background: color-mix(in srgb, var(--dran) 34%, transparent); } }
  .platte.duDran { animation: randpuls 1.6s ease-in-out infinite; }
  @keyframes randpuls { 50% { stroke-opacity: .45; } }
  .wurf.auffordern { animation: knopfpuls 1.2s ease-in-out infinite; }
  @keyframes knopfpuls { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--akzent) 70%, transparent); } 70%, 100% { box-shadow: 0 0 0 12px color-mix(in srgb, var(--akzent) 0%, transparent); } 35% { filter: brightness(1.15); } }
  .waehlbar { animation: figurpuls 1.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
  @keyframes figurpuls { 50% { transform: scale(1.12); } }
  .sperre { animation: erscheinen 260ms ease-out; transform-box: fill-box; transform-origin: center; }
  @keyframes erscheinen { from { opacity: 0; transform: scale(.5); } }
  @media (prefers-reduced-motion: reduce) { .ziel, .sperre, .status.duDran, .platte.duDran, .wurf.auffordern, .waehlbar { animation: none; } }
</style>
