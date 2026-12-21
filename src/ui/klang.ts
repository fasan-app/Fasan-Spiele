// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – zentrale Klangerzeugung (Web Audio). Holz, Würfel und Aufprall: echte freie Aufnahmen (CC0, siehe proben-klang/LIZENZEN.md),
// jeder Aufruf mit anderer Aufnahme, Tonhöhe, Lautstärke und Lage; alles andere erzeugt. Keine fremden Server.
// Statt nackter Sinus- und Rechtecktöne: Rauschen durch Filter (Klick, Holz, Würfel), modale Resonanzen (Holz, Marimba),
// FM-Glocken (Erfolg), weiche Hüllkurven ohne Knacken, ein erzeugter kurzer Raumhall und ein Begrenzer am Ausgang.
// Jeder Aufruf variiert Tonhöhe und Lautstärke leicht, damit Wiederholungen nicht maschinell klingen.
// Alle Spiele nutzen nur diese Rezepte: Ein besserer Klang wirkt so überall auf einmal.

export type Rezept = 'klick' | 'zapfen' | 'stift' | 'holz' | 'aufprall' | 'wuerfel' | 'karte' | 'erfolg' | 'fanfare' | 'tafel' | 'signal' | 'fehler' | 'dran' | 'knopf';

interface Kette { ctx: AudioContext; ein: GainNode; hall: GainNode; rauschen: AudioBuffer }
let kette: Kette | null = null;

/** Baut die Ausgangskette einmal: Eingang → (trocken + Hall) → Begrenzer → Lautsprecher. */
export function klangKette(ctx: AudioContext): Kette {
  if (kette && kette.ctx === ctx) return kette;
  const ein = ctx.createGain(); ein.gain.value = 0.9;
  const begrenzer = ctx.createDynamicsCompressor();
  begrenzer.threshold.value = -14; begrenzer.knee.value = 8; begrenzer.ratio.value = 6; begrenzer.attack.value = 0.003; begrenzer.release.value = 0.12;
  const hallEin = ctx.createGain(); hallEin.gain.value = 0.14;
  const faltung = ctx.createConvolver(); faltung.buffer = impuls(ctx, 0.9, 3.2);
  ein.connect(begrenzer); ein.connect(hallEin).connect(faltung).connect(begrenzer);
  begrenzer.connect(ctx.destination);
  const n = Math.floor(ctx.sampleRate * 1), rauschen = ctx.createBuffer(1, n, ctx.sampleRate), d = rauschen.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  kette = { ctx, ein, hall: hallEin, rauschen };
  return kette;
}

/** Erzeugte Raum-Impulsantwort (Stereo-Rauschen mit exponentiellem Abklingen): kleiner, warmer Raum. */
function impuls(ctx: AudioContext, dauer: number, abfall: number): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * dauer), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let k = 0; k < 2; k++) {
    const d = b.getChannelData(k);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** abfall;
  }
  return b;
}

const streu = (x: number, anteil = 0.04) => x * (1 + (Math.random() * 2 - 1) * anteil);

/** Hüllkurve ohne Knacken: kurzer Anstieg, exponentielles Abklingen. */
function huelle(ctx: AudioContext, ziel: AudioNode, t: number, laut: number, an: number, ab: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, laut), t + an);
  g.gain.exponentialRampToValueAtTime(0.0001, t + an + ab);
  g.connect(ziel);
  return g;
}

function rauschStoss(k: Kette, t: number, typ: BiquadFilterType, f: number, q: number, laut: number, ab: number, panorama = 0): void {
  const { ctx } = k, q1 = ctx.createBufferSource(); q1.buffer = k.rauschen;
  q1.playbackRate.value = streu(1, 0.1);
  const filter = ctx.createBiquadFilter(); filter.type = typ; filter.frequency.value = streu(f); filter.Q.value = q;
  const pan = ctx.createStereoPanner(); pan.pan.value = panorama;
  q1.connect(filter).connect(pan);
  pan.connect(huelle(ctx, k.ein, t, streu(laut, 0.12), 0.0015, ab));
  q1.start(t, Math.random() * 0.5); q1.stop(t + ab + 0.05);
}

/** Gedämpfte Eigenschwingung (modale Synthese): Grundlage für Holz, Marimba, Stifte. */
function mode(k: Kette, t: number, f: number, laut: number, ab: number, panorama = 0): void {
  const { ctx } = k, o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
  const pan = ctx.createStereoPanner(); pan.pan.value = panorama;
  o.connect(pan); pan.connect(huelle(ctx, k.ein, t, laut, 0.002, ab));
  o.start(t); o.stop(t + ab + 0.05);
}

/** FM-Glocke: Träger mit nicht-harmonischem Modulator, Modulationstiefe klingt ab → heller Anschlag, warmes Ausklingen. */
function glocke(k: Kette, t: number, f: number, laut: number, ab: number): void {
  const { ctx } = k, traeger = ctx.createOscillator(), mod = ctx.createOscillator(), tiefe = ctx.createGain();
  traeger.frequency.value = f; mod.frequency.value = f * 3.5;
  tiefe.gain.setValueAtTime(f * 2.2, t); tiefe.gain.exponentialRampToValueAtTime(f * 0.05, t + ab * 0.6);
  mod.connect(tiefe).connect(traeger.frequency);
  traeger.connect(huelle(ctx, k.ein, t, laut, 0.003, ab));
  traeger.start(t); mod.start(t); traeger.stop(t + ab + 0.05); mod.stop(t + ab + 0.05);
}

/** Marimba-artiger Ton: Grundton plus vierfacher Teilton, der schneller verklingt. */
export function marimba(ctx: AudioContext, f: number, dauer = 0.4, laut = 0.22, t = ctx.currentTime + 0.005): void {
  const k = klangKette(ctx);
  mode(k, t, f, laut, Math.max(0.03, dauer));
  mode(k, t, f * 3.93, laut * 0.18, Math.max(0.02, dauer * 0.25));
  mode(k, t, f * 2, laut * 0.08, Math.max(0.02, dauer * 0.4));
}

// ---- Echte Aufnahmen (CC0): je Rezept mehrere Varianten, zufällig gewählt, nie zweimal dieselbe hintereinander ----
const URLS = import.meta.glob('./proben-klang/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const GRUPPE: Partial<Record<Rezept, string>> = { holz: 'schritt', aufprall: 'schlag', wuerfel: 'wurf' };
const puffer = new Map<string, AudioBuffer[]>();
const zuletzt = new Map<string, number>();
let ladeCtx: AudioContext | null = null;

/** Lädt und dekodiert alle Aufnahmen einmal (gleiche Herkunft, kein Fremdserver); bis dahin klingt die erzeugte Fassung. */
function ladeProben(ctx: AudioContext): void {
  if (ladeCtx === ctx) return;
  ladeCtx = ctx; puffer.clear();
  for (const [pfad, url] of Object.entries(URLS)) {
    const gruppe = pfad.split('/').pop()!.split('-')[0]!;
    void fetch(url).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((buf) => {
      const l = puffer.get(gruppe) ?? []; l.push(buf); puffer.set(gruppe, l);
    }).catch(() => { /* ohne Aufnahme bleibt die erzeugte Fassung */ });
  }
}

function probe(k: Kette, rezept: Rezept, t: number, s: number, hoehe: number): boolean {
  const g = GRUPPE[rezept], l = g ? puffer.get(g) : undefined;
  if (!g || !l || !l.length) return false;
  let i = Math.floor(Math.random() * l.length);
  if (l.length > 1 && i === zuletzt.get(g)) i = (i + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length;
  zuletzt.set(g, i);
  const q = k.ctx.createBufferSource(); q.buffer = l[i]!;
  q.playbackRate.value = streu(hoehe, 0.07);
  const gain = k.ctx.createGain(); gain.gain.value = streu(0.9 * s, 0.14);
  const pan = k.ctx.createStereoPanner(); pan.pan.value = Math.random() * 0.3 - 0.15;
  q.connect(gain).connect(pan).connect(k.ein); q.start(t);
  return true;
}


// ---- Zapfen am Glücksrad: leicht und gleichartig ----
// Früher: je Zapfen zwei verschiedene Rezepte aus Rauschen, Filter, Panner und Schwingern (6 bis 9 Knoten, bis 200 Aufrufe/s).
// Jetzt: wenige fertig berechnete Varianten desselben Klangs (Holz-/Kunststoffklack), je Anschlag nur Quelle und Verstärker.
// Varianten, Tonhöhe (±1,5 %) und Lautstärke (±6 %) schwanken kaum hörbar: gleicher Klang, nie maschinell gleich.
const ZAPFEN_VARIANTEN = 6;
let zapfenPuffer: { ctx: AudioContext; liste: AudioBuffer[] } | null = null;
const zapfenStimmen: number[] = [];
let zapfenLetzter = 0, zapfenZuletzt = -1;
export const zapfenStatistik = { gespielt: 0, verworfen: 0 };

/** Deterministischer Zufall (kein Math.random): jede Sitzung klingt gleich. */
function lcg(seed: number): () => number { let x = seed >>> 0; return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296); }

/**
 * Klack eines Radzapfens, nachgebaut wie der echte Vorgang (Nutzer 21.12.: „Sound immer noch schlecht“): Die Zunge (Gummi/Leder)
 * rutscht vom Zapfen und schlägt zurück. Anregung ist ein sehr kurzer Rauschstoß (kein Sinuston), der drei breite Eigenschwingungen
 * des Blatts und des Holzzapfens anstößt (≈1,1 / 2,4 / 4,3 kHz, niedrige Güte → trocken, holzig), dazu ein kurzer tiefer Stoß in den
 * schweren Radkörper (≈130 Hz) und 7–9 ms später ein leiser zweiter Schlag, wenn das Blatt an den nächsten Zapfen bzw. seinen
 * Anschlag klatscht. Sechs leicht verschiedene Varianten. Exportiert nur für die Klangprobe (proben/radklang.py).
 */
export function zapfenBaue(ctx: AudioContext): AudioBuffer[] {
  const sr = ctx.sampleRate, n = Math.floor(sr * 0.09), liste: AudioBuffer[] = [];
  const reso = (f: number, q: number) => { const r = Math.exp(-Math.PI * f / (q * sr)), w = 2 * Math.PI * f / sr; return { a1: 2 * r * Math.cos(w), a2: -r * r, g: 1 - r, y1: 0, y2: 0 }; };
  for (let v = 0; v < ZAPFEN_VARIANTEN; v++) {
    const r = lcg(7919 * (v + 1)), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    const moden = [reso(1100 * (1 + (r() - 0.5) * 0.08), 7), reso(2400 * (1 + (r() - 0.5) * 0.08), 6), reso(4300 * (1 + (r() - 0.5) * 0.1), 4)];
    const mGew = [1, 0.7, 0.35], koerper = reso(130 * (1 + (r() - 0.5) * 0.06), 2.5), nach = 0.007 + r() * 0.002;
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, rausch = r() * 2 - 1;
      // Anregung: Hauptschlag (1,2 ms) und leiser Nachschlag des Blatts
      const stoss = rausch * (Math.exp(-t / 0.0012) + (t > nach ? 0.35 * Math.exp(-(t - nach) / 0.0008) : 0));
      let y = 0;
      moden.forEach((m, k) => { const o = m.a1 * m.y1 + m.a2 * m.y2 + m.g * stoss; m.y2 = m.y1; m.y1 = o; y += o * mGew[k]!; });
      lp += 0.08 * (stoss - lp);
      const kb = koerper.a1 * koerper.y1 + koerper.a2 * koerper.y2 + koerper.g * lp * 6; koerper.y2 = koerper.y1; koerper.y1 = kb;
      const klick = (rausch - lp) * Math.exp(-t / 0.0004) * 0.25; // Kante des Anschlags
      const an = Math.min(1, i / (sr * 0.0002));
      d[i] = (y * 2.2 + kb * 0.9 + klick) * an;
    }
    // auf gleiche Spitze bringen (Varianten gleich laut)
    let max = 0; for (let i = 0; i < n; i++) max = Math.max(max, Math.abs(d[i]!));
    for (let i = 0; i < n; i++) d[i] = d[i]! / (max || 1) * 0.9;
    liste.push(buf);
  }
  return liste;
}

/**
 * Laufgeräusch des schweren Rades: tiefes Lagerbrummen (Rauschen unter ≈180 Hz, schwankt leicht je Umdrehung) und leises Luftrauschen
 * (≈2,5 kHz breit), beide mit der Drehzahl lauter; das Brummen wächst etwa linear, die Luft quadratisch. `setze(gradProSekunde)` je Bild.
 */
export function radLauf(ctx: AudioContext): { setze: (v: number) => void; stopp: () => void } {
  const k = klangKette(ctx), sr = ctx.sampleRate, n = sr * 2, buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), r = lcg(4711);
  for (let i = 0; i < n; i++) d[i] = r() * 2 - 1;
  const quelle = ctx.createBufferSource(); quelle.buffer = buf; quelle.loop = true;
  const tief = ctx.createBiquadFilter(); tief.type = 'lowpass'; tief.frequency.value = 180; tief.Q.value = 0.9;
  const tief2 = ctx.createBiquadFilter(); tief2.type = 'lowpass'; tief2.frequency.value = 450;
  const brumm = ctx.createGain(); brumm.gain.value = 0;
  const luftF = ctx.createBiquadFilter(); luftF.type = 'bandpass'; luftF.frequency.value = 2500; luftF.Q.value = 0.6;
  const luft = ctx.createGain(); luft.gain.value = 0;
  quelle.connect(tief).connect(tief2).connect(brumm).connect(k.ein);
  quelle.connect(luftF).connect(luft).connect(k.ein);
  quelle.start();
  let aus = false;
  return {
    setze(v: number) {
      if (aus) return;
      const x = Math.min(1, Math.abs(v) / 3000), t = ctx.currentTime, schwanken = 1 + 0.12 * Math.sin((t * Math.abs(v)) / 360 * 2 * Math.PI);
      brumm.gain.setTargetAtTime(0.3 * x * schwanken, t, 0.05); // deutlich unter dem Klack (Spitze ≈ 0,7)
      luft.gain.setTargetAtTime(0.05 * x * x, t, 0.08);
      tief.frequency.setTargetAtTime(150 + 250 * x, t, 0.1); // schneller → heller; Handylautsprecher geben erst ab ≈300 Hz etwas wieder
    },
    stopp() { if (aus) return; aus = true; const t = ctx.currentTime; brumm.gain.setTargetAtTime(0, t, 0.08); luft.gain.setTargetAtTime(0, t, 0.08); quelle.stop(t + 0.6); },
  };
}

/** Ein Zapfenklack. Höchstens ~160 je Sekunde und 10 gleichzeitig; Überzähliges fällt weg (zählt in zapfenStatistik). */
export function zapfen(ctx: AudioContext, staerke = 1, hoehe = 1): boolean {
  const jetzt = ctx.currentTime;
  while (zapfenStimmen.length && zapfenStimmen[0]! < jetzt) zapfenStimmen.shift();
  if (jetzt - zapfenLetzter < 0.006 || zapfenStimmen.length >= 10) { zapfenStatistik.verworfen++; return false; }
  if (!zapfenPuffer || zapfenPuffer.ctx !== ctx) zapfenPuffer = { ctx, liste: zapfenBaue(ctx) };
  const k = klangKette(ctx), l = zapfenPuffer.liste;
  let i = Math.floor(Math.random() * l.length);
  if (i === zapfenZuletzt) i = (i + 1) % l.length;
  zapfenZuletzt = i;
  const q = ctx.createBufferSource(); q.buffer = l[i]!;
  q.playbackRate.value = streu(hoehe, 0.015);
  const g = ctx.createGain(); g.gain.value = Math.max(0.05, Math.min(1, staerke)) * streu(0.8, 0.06);
  q.connect(g).connect(k.ein);
  q.start(jetzt + 0.002);
  zapfenLetzter = jetzt; zapfenStimmen.push(jetzt + 0.08); zapfenStatistik.gespielt++;
  return true;
}

/** Spielt ein Rezept. stärke 0…1 skaliert Lautstärke (z. B. Fallhöhe). */
const stimmen: number[] = [];
const MAX_STIMMEN = 28; // gleichzeitig klingende Aufrufe; mehr überlastet schwache Handys (Aussetzer, leiser werdend)

export function spiele(ctx: AudioContext, rezept: Rezept, staerke = 1, hoehe = 1): void {
  if (rezept === 'zapfen') { zapfen(ctx, staerke, hoehe); return; } // eigener, leichter Weg (zählt nicht in die Stimmenliste)
  const jetzt = ctx.currentTime;
  while (stimmen.length && stimmen[0]! < jetzt) stimmen.shift();
  if (stimmen.length >= MAX_STIMMEN && staerke < 0.7) return; // leise Nebengeräusche zuerst opfern
  stimmen.push(jetzt + 0.6); stimmen.sort((a, b) => a - b);
  const k = klangKette(ctx), t = ctx.currentTime + 0.005, s = Math.max(0.15, Math.min(1, staerke));
  ladeProben(ctx);
  if (GRUPPE[rezept] && probe(k, rezept, t, s, hoehe)) return;
  switch (rezept) {
    case 'klick': rauschStoss(k, t, 'highpass', 3800, 0.7, 0.10 * s, 0.012); break;
    case 'knopf': rauschStoss(k, t, 'bandpass', 2600, 1.2, 0.07 * s, 0.018); mode(k, t, streu(1900), 0.025 * s, 0.03); break;
    case 'stift': // Klapper am Rad: harter Anschlag plus kurzer heller Nachklang
      rauschStoss(k, t, 'bandpass', 3000 * hoehe, 2.5, 0.2 * s, 0.012 + 0.012 * s);
      mode(k, t, streu(1700 * hoehe, 0.06), 0.07 * s, 0.02 + 0.03 * s);
      break;
    case 'holz': // Spielstein auf Holzbrett
      rauschStoss(k, t, 'bandpass', 900, 2.2, 0.32 * s, 0.05);
      mode(k, t, streu(185), 0.30 * s, 0.09); mode(k, t, streu(540), 0.11 * s, 0.06); mode(k, t, streu(1230), 0.05 * s, 0.035);
      break;
    case 'aufprall': { // tiefer, mit kurzem Nachfedern
      rauschStoss(k, t, 'lowpass', 1400, 0.8, 0.30 * s, 0.07);
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
      o.connect(huelle(ctx, k.ein, t, 0.35 * s, 0.002, 0.14)); o.start(t); o.stop(t + 0.2);
      rauschStoss(k, t + 0.085, 'bandpass', 900, 2, 0.08 * s, 0.03);
      break;
    }
    case 'wuerfel': { // Würfel springt über den Tisch: Abstände schrumpfen wie bei einem springenden Ball, jeder Anschlag klingt anders
      const n = 5 + Math.floor(Math.random() * 4), r = 0.6 + Math.random() * 0.14, hart = 0.8 + Math.random() * 0.5;
      let z = 0, d = 0.10 + Math.random() * 0.05, l = s;
      for (let i = 0; i < n; i++) {
        const pan = Math.random() * 0.8 - 0.4;
        rauschStoss(k, t + z, 'bandpass', 1500 * hart + Math.random() * 1500, 2.2 + Math.random(), 0.2 * l, 0.02 + 0.015 * l, pan);
        mode(k, t + z, 380 + Math.random() * 520, 0.07 * l, 0.025 + 0.02 * l, pan);
        mode(k, t + z, 1400 + Math.random() * 900, 0.025 * l * hart, 0.012, pan);
        z += d * (0.85 + Math.random() * 0.3); d *= r; l *= 0.62 + Math.random() * 0.12;
      }
      rauschStoss(k, t + z * 0.7, 'lowpass', 500 + Math.random() * 300, 0.7, 0.05 * s, z * 0.5 + 0.08); // Auslaufen: kurzes Kullern
      break;
    }
    case 'karte': { // Wischen: Rauschen mit wanderndem Filter
      const { ctx: c } = k, q1 = c.createBufferSource(); q1.buffer = k.rauschen;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
      f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(3400, t + 0.11);
      q1.connect(f).connect(huelle(c, k.ein, t, 0.12 * s, 0.02, 0.1)); q1.start(t); q1.stop(t + 0.16);
      break;
    }
    case 'tafel': { // Drehkörper der Ratewand: mechanisches Klacken plus helles Läuten, steigt mit jeder Tafel (hoehe)
      rauschStoss(k, t, 'bandpass', 2200, 2.5, 0.22 * s, 0.02);
      mode(k, t, streu(420), 0.12 * s, 0.05);
      glocke(k, t + 0.012, 1318 * hoehe, 0.15 * s, 0.55);
      break;
    }
    case 'signal': { // alle Konsonanten gefunden: zwei helle Töne, aufwärts
      glocke(k, t, 1568, 0.2 * s, 0.9); glocke(k, t + 0.16, 2093, 0.2 * s, 1.2);
      break;
    }
    case 'dran': marimba(ctx, streu(659, 0.01), 0.35, 0.16 * s, t); marimba(ctx, streu(988, 0.01), 0.45, 0.14 * s, t + 0.11); break;
    case 'erfolg': glocke(k, t, 1046, 0.16 * s, 0.9); glocke(k, t + 0.07, 1568, 0.10 * s, 1.1); break;
    case 'fehler': { // weiches, tiefes „Bonk“ statt Rechteck-Schnarren
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.18);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      o.connect(f).connect(huelle(ctx, k.ein, t, 0.22 * s, 0.006, 0.22)); o.start(t); o.stop(t + 0.3);
      mode(k, t, 116, 0.12 * s, 0.18);
      break;
    }
    case 'fanfare': { // Dur-Arpeggio mit Glocke und warmem Bett
      const noten = [523.25, 659.25, 783.99, 1046.5];
      noten.forEach((f, i) => { marimba(ctx, f, 0.5, 0.17 * s, t + i * 0.09); glocke(k, t + i * 0.09, f * 2, 0.04 * s, 0.8); });
      for (const f of [261.63, 392, 523.25]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(600, t + 0.3); lp.frequency.exponentialRampToValueAtTime(2200, t + 0.7);
        o.connect(lp).connect(huelle(ctx, k.ein, t + 0.3, 0.035 * s, 0.25, 1.1)); o.start(t + 0.3); o.stop(t + 1.8);
      }
      break;
    }
  }
}
