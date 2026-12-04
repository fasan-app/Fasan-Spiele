// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Bühne: Klänge selbst erzeugt, keine Aufnahmen. Gitarre per Karplus-Strong (gezupfte Saite), Klavier aus Obertönen
// mit Abklingen, Geige als Sägezahn mit Vibrato und Filter (hält, solange man drückt), Schlagzeug aus Rauschen und Sinus. MPL-2.0
import { frequenz, type Instrument } from './noten';

const puffer = new Map<string, AudioBuffer>();

function saite(ctx: AudioContext, f: number): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(sr * 1.6), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  const p = Math.max(2, Math.round(sr / f)), ring = new Float32Array(p);
  for (let i = 0; i < p; i++) ring[i] = Math.random() * 2 - 1;
  let k = 0, letzte = 0;
  for (let i = 0; i < n; i++) {
    const neu = 0.4985 * (ring[k]! + ring[(k + 1) % p]!);
    d[i] = ring[k]! * 0.55 + letzte * 0.12; letzte = ring[k]!;
    ring[k] = neu; k = (k + 1) % p;
  }
  return b;
}

function klavierton(ctx: AudioContext, f: number): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(sr * 1.8), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  const teile = [[1, 1, 2.2], [2, 0.5, 3], [3, 0.28, 4], [4, 0.14, 5], [5, 0.08, 6], [6, 0.04, 7]] as const;
  for (let i = 0; i < n; i++) {
    const t = i / sr, an = Math.min(1, t / 0.004);
    let s = 0;
    for (const [h, a, abkl] of teile) s += a * Math.exp(-t * abkl * (1 + f / 900)) * Math.sin(2 * Math.PI * f * h * (1 + 0.0004 * h * h) * t);
    d[i] = s * an * 0.32;
  }
  return b;
}

function rauschen(ctx: AudioContext, sek: number): AudioBuffer {
  const k = `rauschen${sek}`;
  let b = puffer.get(k);
  if (!b) {
    b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sek), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    puffer.set(k, b);
  }
  return b;
}

/** Klänge für ein Lied vorab berechnen, damit beim Spielen nichts ruckelt. */
export function vorbereiten(ctx: AudioContext, instrument: Instrument, toene: number[]): void {
  for (const m of new Set(toene)) {
    const k = `${instrument}${m}`;
    if (puffer.has(k)) continue;
    if (instrument === 'gitarre') puffer.set(k, saite(ctx, frequenz(m)));
    if (instrument === 'klavier') puffer.set(k, klavierton(ctx, frequenz(m)));
  }
  rauschen(ctx, 1);
}

export class Klang {
  readonly ausgang: GainNode;
  private hall: ConvolverNode;
  constructor(private ctx: AudioContext, private instrument: Instrument) {
    this.ausgang = ctx.createGain();
    this.ausgang.gain.value = 0.9;
    // kurzer künstlicher Raum: abklingendes Rauschen als Impulsantwort
    this.hall = ctx.createConvolver();
    const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.25)) * 0.35; }
    this.hall.buffer = ir;
    const nass = ctx.createGain(); nass.gain.value = 0.18;
    this.ausgang.connect(ctx.destination);
    this.ausgang.connect(this.hall).connect(nass).connect(ctx.destination);
  }

  /** Spielt den Ton `klang` (MIDI) zur Zeit `wann`; gibt bei der Geige eine Funktion zum Loslassen zurück. */
  spiele(klang: number, wann = this.ctx.currentTime, laut = 1, instrument = this.instrument): () => void {
    const c = this.ctx;
    if (instrument === 'schlagzeug') { this.trommel(klang, wann, laut); return () => {}; }
    if (instrument === 'geige') return this.bogen(klang, wann, laut);
    const b = puffer.get(`${instrument}${klang}`) ?? (instrument === 'gitarre' ? saite(c, frequenz(klang)) : klavierton(c, frequenz(klang)));
    const q = c.createBufferSource(), g = c.createGain();
    q.buffer = b; g.gain.value = laut * (instrument === 'gitarre' ? 0.9 : 1);
    q.connect(g).connect(this.ausgang); q.start(wann);
    return () => {};
  }

  private bogen(klang: number, wann: number, laut: number): () => void {
    const c = this.ctx, f = frequenz(klang);
    const o = c.createOscillator(), o2 = c.createOscillator(), vib = c.createOscillator(), vibG = c.createGain();
    const filter = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f; o2.detune.value = 6;
    vib.frequency.value = 5.6; vibG.gain.value = f * 0.006; vib.connect(vibG); vibG.connect(o.frequency); vibG.connect(o2.frequency);
    filter.type = 'lowpass'; filter.frequency.value = Math.min(5200, f * 6); filter.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, wann); g.gain.exponentialRampToValueAtTime(0.16 * laut, wann + 0.07);
    o.connect(filter); o2.connect(filter); filter.connect(g).connect(this.ausgang);
    for (const x of [o, o2, vib]) x.start(wann);
    let aus = false;
    const los = () => {
      if (aus) return; aus = true;
      const t = Math.max(c.currentTime, wann + 0.08);
      g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value || 0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      for (const x of [o, o2, vib]) x.stop(t + 0.2);
    };
    setTimeout(los, 6000); // Sicherheit: nie ewig klingen
    return los;
  }

  private trommel(art: number, t: number, laut: number): void {
    const c = this.ctx, g = c.createGain();
    g.connect(this.ausgang);
    if (art === 35) { // Bass: Sinus mit fallender Tonhöhe
      const o = c.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(laut * 0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g); o.start(t); o.stop(t + 0.36); return;
    }
    const q = c.createBufferSource(); q.buffer = rauschen(c, 1);
    const f = c.createBiquadFilter();
    if (art === 38) { // Snare: Rauschen plus Ton
      f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
      g.gain.setValueAtTime(laut * 0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      const o = c.createOscillator(), og = c.createGain(); o.frequency.value = 190; og.gain.setValueAtTime(laut * 0.35, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      o.connect(og).connect(this.ausgang); o.start(t); o.stop(t + 0.12);
      q.connect(f).connect(g); q.start(t); q.stop(t + 0.22); return;
    }
    if (art === 42) { f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(laut * 0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      q.connect(f).connect(g); q.start(t); q.stop(t + 0.08); return; }
    if (art === 45) { const o = c.createOscillator(); o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.25);
      g.gain.setValueAtTime(laut * 0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g); o.start(t); o.stop(t + 0.32); return; }
    f.type = 'highpass'; f.frequency.value = 4000; g.gain.setValueAtTime(laut * 0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    q.connect(f).connect(g); q.start(t); q.stop(t + 1);
  }

  /** Leises Klacken für daneben. */
  daneben(): void {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = 'square'; o.frequency.value = 95; g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.08);
    o.connect(g).connect(this.ausgang); o.start(t); o.stop(t + 0.09);
  }
}
