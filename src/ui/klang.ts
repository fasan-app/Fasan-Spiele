// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – zentrale Klangfamilie (Web Audio): Buchenholz, Leder, Marimba, Vibrafon, alles in C-Dur (Auswahl des Nutzers per Gehör,
// 22.12.). Die Klänge sind vorab berechnet (proben/klang/synth.py) und liegen als kleine Dateien bei; Raum und Pegel stecken schon
// darin, darum laufen sie am Hall vorbei. Mehrere Fassungen je Klang, nie zweimal dieselbe hintereinander. Keine fremden Server.
// Noch alt: fanfare, tafel, fehler (live erzeugt), wuerfel (Aufnahmen); Auswahl läuft. Alle Spiele nutzen nur diese Rezepte.

export type Rezept = 'klick' | 'zapfen' | 'stift' | 'holz' | 'aufprall' | 'wuerfel' | 'karte' | 'erfolg' | 'fanfare' | 'tafel' | 'signal' | 'fehler' | 'dran' | 'knopf';

interface Kette { ctx: AudioContext; ein: GainNode; trocken: GainNode; hall: GainNode; rauschen: AudioBuffer }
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
  // Proben: unverfärbt, nur ein Schutz gegen Übersteuern, wenn viele zugleich klingen
  const trocken = ctx.createGain(), schutz = ctx.createDynamicsCompressor();
  schutz.threshold.value = -3; schutz.knee.value = 0; schutz.ratio.value = 20; schutz.attack.value = 0.001; schutz.release.value = 0.06;
  trocken.connect(schutz).connect(ctx.destination);
  const n = Math.floor(ctx.sampleRate * 1), rauschen = ctx.createBuffer(1, n, ctx.sampleRate), d = rauschen.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  kette = { ctx, ein, trocken, hall: hallEin, rauschen };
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

// ---- Proben: Dateien beim Start holen, beim ersten Ton dekodieren ----
const URLS = import.meta.glob('./proben-klang/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const GRUPPE: Partial<Record<Rezept, string>> = {
  holz: 'holz', aufprall: 'aufprall', karte: 'karte', klick: 'klick', knopf: 'knopf', stift: 'stift',
  dran: 'dran', erfolg: 'erfolg', signal: 'signal', wuerfel: 'wurf',
};
/** Melodische Klänge behalten Tonhöhe und Pegel genau, sonst passen sie nicht zueinander. */
const GESTIMMT = new Set<Rezept>(['dran', 'erfolg', 'signal']);
interface Probe { puffer: AudioBuffer; ab: number }
const dateien = new Map<string, Promise<ArrayBuffer>>();
let proben = new Map<string, Probe[]>();
let ladeCtx: AudioContext | null = null, fertig: Promise<void> = Promise.resolve();
const zuletzt = new Map<string, number>();

function hole(pfad: string, url: string): Promise<ArrayBuffer> {
  let p = dateien.get(pfad);
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); });
    p.catch(() => dateien.delete(pfad)); // beim nächsten Kontext erneut versuchen
    dateien.set(pfad, p);
  }
  return p;
}
/** Dateien vorab holen (gleiche Herkunft), damit der erste Tipp nur noch dekodieren muss. */
export function klangVorladen(): void { for (const [pfad, url] of Object.entries(URLS)) void hole(pfad, url).catch(() => {}); }

/** MP3 beginnt je nach Browser mit bis zu 50 ms Stille: ersten hörbaren Wert suchen, sonst käme jeder Tipp verspätet. */
function anfang(b: AudioBuffer): number {
  const d = b.getChannelData(0), n = Math.min(d.length, Math.floor(b.sampleRate * 0.08));
  for (let i = 0; i < n; i++) if (Math.abs(d[i]!) > 0.004) return Math.max(0, i - 24) / b.sampleRate;
  return 0;
}

export function ladeProben(ctx: AudioContext): Promise<void> {
  if (ladeCtx === ctx) return fertig;
  ladeCtx = ctx;
  const neu = new Map<string, Probe[]>(); proben = new Map();
  fertig = Promise.all(Object.entries(URLS).map(async ([pfad, url]) => {
    const [gruppe, nr] = pfad.split('/').pop()!.replace('.mp3', '').split('-') as [string, string];
    try {
      const puffer = await ctx.decodeAudioData((await hole(pfad, url)).slice(0)); // Kopie: Dekodieren leert den Puffer
      const l = neu.get(gruppe) ?? []; l[Number(nr) - 1] = { puffer, ab: anfang(puffer) }; neu.set(gruppe, l);
    } catch { /* dieser Klang bleibt stumm, das Spiel läuft weiter */ }
  })).then(() => { if (ladeCtx === ctx) proben = new Map([...neu].map(([g, l]) => [g, l.filter(Boolean)])); });
  return fertig;
}

function spieleProbe(k: Kette, p: Probe, t: number, laut: number, tempo: number): { quelle: AudioBufferSourceNode; gain: GainNode } {
  const quelle = k.ctx.createBufferSource(), gain = k.ctx.createGain();
  quelle.buffer = p.puffer; quelle.playbackRate.value = tempo; gain.gain.value = laut;
  quelle.connect(gain).connect(k.trocken); quelle.start(t, p.ab);
  return { quelle, gain };
}

function waehle(gruppe: string): Probe | null {
  const l = proben.get(gruppe);
  if (!l || !l.length) return null;
  let i = Math.floor(Math.random() * l.length);
  if (l.length > 1 && i === zuletzt.get(gruppe)) i = (i + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length;
  zuletzt.set(gruppe, i);
  return l[i]!;
}

/** Allererster Ton: spielen, sobald die Proben da sind; nach über 0,4 s lieber still als falsch im Takt. */
function mitProben(ctx: AudioContext, tu: () => void): void {
  if (ladeCtx === ctx && proben.size) { tu(); return; }
  const seit = performance.now();
  void ladeProben(ctx).then(() => { if (performance.now() - seit < 400) tu(); });
}

const STAEBE = [261.63, 523.25, 1046.5]; // stab-1..3: C4, C5, C6
/** Ein Marimbaton in beliebiger Höhe: nächster berechneter Stab, umgestimmt; nach `dauer` abgedämpft wie mit der Hand. */
export function marimba(ctx: AudioContext, f: number, dauer = 0.4, laut = 1): void {
  mitProben(ctx, () => {
    let i = 0;
    STAEBE.forEach((s, j) => { if (Math.abs(Math.log2(f / s)) < Math.abs(Math.log2(f / STAEBE[i]!))) i = j; });
    const p = proben.get('stab')?.[i];
    if (!p) return;
    const t = ctx.currentTime + 0.003, { quelle, gain } = spieleProbe(klangKette(ctx), p, t, laut, f / STAEBE[i]!);
    gain.gain.setValueAtTime(laut, t + dauer); gain.gain.setTargetAtTime(0, t + dauer, 0.05); quelle.stop(t + dauer + 0.4);
  });
}

/** Alte, live erzeugte Stäbe, nur noch für die nicht ersetzte Fanfare. */
function marimbaAlt(k: Kette, f: number, dauer: number, laut: number, t: number): void {
  mode(k, t, f, laut, dauer); mode(k, t, f * 3.93, laut * 0.18, dauer * 0.25); mode(k, t, f * 2, laut * 0.08, dauer * 0.4);
}

// ---- Glücksrad ----
const zapfenStimmen: number[] = [];
let zapfenLetzter = 0;
export const zapfenStatistik = { gespielt: 0, verworfen: 0 };

/**
 * Laufgeräusch des schweren Rades: Lagerbrummen (≈180–620 Hz, schwankt je Umdrehung) und leises Luftrauschen (≈0,9–3,5 kHz), Pegel im
 * selben Verhältnis zum Klack wie in der gewählten Hörprobe (Rad C). Brummen wächst linear, Luft quadratisch. `setze(gradProSekunde)` je Bild.
 */
export function radLauf(ctx: AudioContext): { setze: (v: number) => void; stopp: () => void } {
  const k = klangKette(ctx), quelle = ctx.createBufferSource(); quelle.buffer = k.rauschen; quelle.loop = true;
  const zweig = (f: number, q: number) => {
    const filter = ctx.createBiquadFilter(), g = ctx.createGain();
    filter.type = 'bandpass'; filter.frequency.value = f; filter.Q.value = q; g.gain.value = 0;
    quelle.connect(filter).connect(g).connect(k.trocken); return g;
  };
  const brumm = zweig(334, 0.76), luft = zweig(1775, 0.68);
  quelle.start();
  let aus = false;
  return {
    setze(v: number) {
      if (aus) return;
      const x = Math.min(1, Math.abs(v) / 1500), t = ctx.currentTime, schwanken = 1 + 0.35 * Math.sin((t * Math.abs(v)) / 360 * 2 * Math.PI);
      brumm.gain.setTargetAtTime(0.15 * x * schwanken, t, 0.05);
      luft.gain.setTargetAtTime(0.03 * x * x, t, 0.08);
    },
    stopp() { if (aus) return; aus = true; const t = ctx.currentTime; brumm.gain.setTargetAtTime(0, t, 0.08); luft.gain.setTargetAtTime(0, t, 0.08); quelle.stop(t + 0.6); },
  };
}

/** Ein Zapfenklack. Höchstens ~160 je Sekunde und 10 gleichzeitig; Überzähliges fällt weg (zählt in zapfenStatistik). */
export function zapfen(ctx: AudioContext, staerke = 1, hoehe = 1): boolean {
  const jetzt = ctx.currentTime;
  if (ladeCtx !== ctx) void ladeProben(ctx);
  while (zapfenStimmen.length && zapfenStimmen[0]! < jetzt) zapfenStimmen.shift();
  const p = jetzt - zapfenLetzter < 0.006 || zapfenStimmen.length >= 10 ? null : waehle('zapfen');
  if (!p) { zapfenStatistik.verworfen++; return false; }
  spieleProbe(klangKette(ctx), p, jetzt + 0.002, Math.max(0.05, Math.min(1, staerke)) * streu(1, 0.06), streu(hoehe, 0.015));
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
  const gruppe = GRUPPE[rezept], fest = GESTIMMT.has(rezept);
  if (gruppe) {
    mitProben(ctx, () => { const p = waehle(gruppe); if (p) spieleProbe(k, p, ctx.currentTime + 0.003, fest ? s : streu(s, 0.1), fest ? hoehe : streu(hoehe, 0.025)); });
    return;
  }
  switch (rezept) {
    case 'tafel': { // Drehkörper der Ratewand: mechanisches Klacken plus helles Läuten, steigt mit jeder Tafel (hoehe)
      rauschStoss(k, t, 'bandpass', 2200, 2.5, 0.22 * s, 0.02);
      mode(k, t, streu(420), 0.12 * s, 0.05);
      glocke(k, t + 0.012, 1318 * hoehe, 0.15 * s, 0.55);
      break;
    }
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
      noten.forEach((f, i) => { marimbaAlt(k, f, 0.5, 0.17 * s, t + i * 0.09); glocke(k, t + i * 0.09, f * 2, 0.04 * s, 0.8); });
      for (const f of [261.63, 392, 523.25]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(600, t + 0.3); lp.frequency.exponentialRampToValueAtTime(2200, t + 0.7);
        o.connect(lp).connect(huelle(ctx, k.ein, t + 0.3, 0.035 * s, 0.25, 1.1)); o.start(t + 0.3); o.stop(t + 1.8);
      }
      break;
    }
  }
}
