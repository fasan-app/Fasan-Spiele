// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – zentrale Klangfamilie (Web Audio): Holz, Marimba, Vibrafon, Harfe, gezupfte Streicher, alles in C-Dur (jeder Klang vom
// Nutzer per Gehör gewählt, 22.12.). Kleine Dateien, teils berechnet, teils echte Aufnahmen (proben-klang/LIZENZEN.md, Werkstatt in
// proben/klang/). Raum und Pegel stecken schon darin. Mehrere Fassungen je Klang, nie zweimal dieselbe hintereinander.
// Keine fremden Server. Alle Spiele nutzen nur diese Rezepte: Ein besserer Klang wirkt so überall auf einmal.

export type Rezept = 'klick' | 'zapfen' | 'stift' | 'holz' | 'aufprall' | 'wuerfel' | 'karte' | 'erfolg' | 'fanfare' | 'tafel' | 'signal' | 'fehler' | 'dran' | 'knopf';

interface Kette { ctx: AudioContext; aus: GainNode }
let kette: Kette | null = null;

/** Ausgang, einmal je Kontext: unverfärbt, nur ein Schutz gegen Übersteuern, wenn viele Klänge zugleich laufen. */
function klangKette(ctx: AudioContext): Kette {
  if (kette && kette.ctx === ctx) return kette;
  const aus = ctx.createGain(), schutz = ctx.createDynamicsCompressor();
  schutz.threshold.value = -3; schutz.knee.value = 0; schutz.ratio.value = 20; schutz.attack.value = 0.001; schutz.release.value = 0.06;
  aus.connect(schutz).connect(ctx.destination);
  return (kette = { ctx, aus });
}

const streu = (x: number, anteil = 0.04) => x * (1 + (Math.random() * 2 - 1) * anteil);

// ---- Proben: Dateien beim Start holen, beim ersten Ton dekodieren ----
const URLS = import.meta.glob('./proben-klang/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** Melodische Klänge behalten Tonhöhe und Pegel genau, sonst passen sie nicht zueinander. */
const GESTIMMT = new Set<Rezept>(['dran', 'erfolg', 'signal', 'tafel', 'fanfare', 'fehler']);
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
  quelle.connect(gain).connect(k.aus); quelle.start(t, p.ab);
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

// ---- Glücksrad ----
const zapfenStimmen: number[] = [];
let zapfenLetzter = 0;
export const zapfenStatistik = { gespielt: 0, verworfen: 0 };

/**
 * Laufgeräusch des schweren Rades: Lagerbrummen (≈180–620 Hz, schwankt je Umdrehung) und leises Luftrauschen (≈0,9–3,5 kHz), Pegel im
 * selben Verhältnis zum Klack wie in der gewählten Hörprobe (Rad C). Brummen wächst linear, Luft quadratisch. `setze(gradProSekunde)` je Bild.
 */
export function radLauf(ctx: AudioContext): { setze: (v: number) => void; stopp: () => void } {
  const k = klangKette(ctx), quelle = ctx.createBufferSource(), rauschen = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = rauschen.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  quelle.buffer = rauschen; quelle.loop = true;
  const zweig = (f: number, q: number) => {
    const filter = ctx.createBiquadFilter(), g = ctx.createGain();
    filter.type = 'bandpass'; filter.frequency.value = f; filter.Q.value = q; g.gain.value = 0;
    quelle.connect(filter).connect(g).connect(k.aus); return g;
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

const stimmen: number[] = [];
const MAX_STIMMEN = 28; // gleichzeitig klingende Aufrufe; mehr überlastet schwache Handys (Aussetzer, leiser werdend)
let fanfare: { ctx: AudioContext; gain: GainNode } | null = null;

/** Spielt ein Rezept. `staerke` 0…1 skaliert die Lautstärke (z. B. Fallhöhe), `hoehe` die Tonhöhe. */
export function spiele(ctx: AudioContext, rezept: Rezept, staerke = 1, hoehe = 1): void {
  if (rezept === 'zapfen') { zapfen(ctx, staerke, hoehe); return; } // eigener, leichter Weg (zählt nicht in die Stimmenliste)
  const jetzt = ctx.currentTime;
  while (stimmen.length && stimmen[0]! < jetzt) stimmen.shift();
  if (stimmen.length >= MAX_STIMMEN && staerke < 0.7) return; // leise Nebengeräusche zuerst opfern
  stimmen.push(jetzt + 0.6); stimmen.sort((a, b) => a - b);
  const s = Math.max(0.15, Math.min(1, staerke)), fest = GESTIMMT.has(rezept);
  mitProben(ctx, () => {
    const p = waehle(rezept);
    if (!p) return;
    const t = ctx.currentTime + 0.003, { gain } = spieleProbe(klangKette(ctx), p, t, fest ? s : streu(s, 0.1), fest ? hoehe : streu(hoehe, 0.025));
    if (rezept !== 'fanfare') return;
    if (fanfare?.ctx === ctx) fanfare.gain.gain.setTargetAtTime(0, t, 0.06); // nie zwei Fanfaren übereinander
    fanfare = { ctx, gain };
  });
}
