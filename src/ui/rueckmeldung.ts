// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Rückmeldung: Ton (Web Audio, selbst erzeugt, keine Dateien) und Vibration. Vibration gibt es im Browser nur in
// Chromium (W3C-Umsetzungsbericht); auf dem iPhone löst ein verstecktes Schalter-Element beim Tippen die Taptic Engine aus (Safari 18).
// Darum ist jede Rückmeldung zusätzlich sichtbar. Audiotyp „ambient“: respektiert den Stummschalter, unterbricht keine Musik. MPL-2.0
import { einst } from '../app/einstellungen.svelte';

type Art = 'tick' | 'setzen' | 'falsch' | 'dran' | 'gut' | 'ende';

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (!einst.ton) return null;
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'ambient';
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

const TOENE: Record<Art, [number, number, number, OscillatorType][]> = {
  // [Frequenz Hz, Start s, Dauer s, Form]
  tick: [[1200, 0, 0.03, 'sine']],
  setzen: [[180, 0, 0.09, 'triangle'], [90, 0, 0.12, 'sine']],
  falsch: [[220, 0, 0.09, 'square'], [180, 0.1, 0.12, 'square']],
  dran: [[660, 0, 0.12, 'sine'], [880, 0.13, 0.16, 'sine']],
  gut: [[880, 0, 0.08, 'sine'], [1320, 0.08, 0.12, 'sine']],
  ende: [[523, 0, 0.15, 'sine'], [659, 0.15, 0.15, 'sine'], [784, 0.3, 0.3, 'sine']],
};
const MUSTER: Record<Art, number[]> = { tick: [8], setzen: [18], falsch: [20, 60, 20], dran: [40, 80, 40], gut: [15, 40, 15], ende: [30, 60, 60] };

function ton(art: Art): void {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime;
  for (const [f, s, d, form] of TOENE[art]) {
    const o = a.createOscillator(), g = a.createGain();
    o.type = form; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + s);
    g.gain.exponentialRampToValueAtTime(art === 'falsch' ? 0.05 : 0.12, t0 + s + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + s + d);
    o.connect(g).connect(a.destination);
    o.start(t0 + s); o.stop(t0 + s + d + 0.02);
  }
}

let schalter: HTMLLabelElement | null = null;
function vibration(art: Art): void {
  if (!einst.vibration) return;
  if (typeof navigator.vibrate === 'function') { navigator.vibrate(MUSTER[art]); return; }
  // iOS: Schalter-Element umschalten (wirkt nur während einer Nutzeraktion)
  if (!/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
  if (!schalter) {
    schalter = document.createElement('label');
    schalter.ariaHidden = 'true';
    schalter.style.cssText = 'position:fixed;left:-9999px;opacity:0;pointer-events:none';
    const i = document.createElement('input');
    i.type = 'checkbox'; i.setAttribute('switch', '');
    schalter.append(i);
    document.body.append(schalter);
  }
  schalter.click();
}

export function melde(art: Art): void { ton(art); vibration(art); }

/// Ton bereit machen – muss in einer Nutzeraktion (Tippen) passieren. Browser lassen Ton erst nach einer Geste zu; ohne diesen
/// Aufruf blieben Töne stumm, die später per Zeitgeber starten (gefunden bei der Ton-Folge: vorgemacht stumm, nachgespielt hörbar).
export function tonBereit(): void { audio(); }

/// Gemeinsamer Audio-Kontext für Spiele mit eigener Klangerzeugung (z. B. Bühne). null, wenn Ton aus ist.
export function audioKontext(): AudioContext | null { return audio(); }

/// Ein einzelner Ton (z. B. Ton-Folge): immer gleiche Hüllkurve und Klangfarbe, damit vorgemacht und nachgespielt gleich klingen.
export function spieleTon(frequenz: number, dauer = 0.4): void {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + 0.005, g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.015);
  g.gain.setValueAtTime(0.16, t0 + dauer * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dauer);
  g.connect(a.destination);
  for (const [faktor, laut] of [[1, 1], [2, 0.18]] as const) {
    const o = a.createOscillator(), og = a.createGain();
    o.type = 'sine'; o.frequency.value = frequenz * faktor; og.gain.value = laut;
    o.connect(og).connect(g); o.start(t0); o.stop(t0 + dauer + 0.02);
  }
}
