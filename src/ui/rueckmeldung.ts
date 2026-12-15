// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Rückmeldung: Ton (Web Audio, selbst erzeugt, keine Dateien) und Vibration. Vibration gibt es im Browser nur in
// Chromium (W3C-Umsetzungsbericht); auf dem iPhone löst ein verstecktes Schalter-Element beim Tippen die Taptic Engine aus (Safari 18).
// Darum ist jede Rückmeldung zusätzlich sichtbar. Audiotyp „ambient“: respektiert den Stummschalter, unterbricht keine Musik. MPL-2.0
import { einst } from '../app/einstellungen.svelte';
import { spiele, marimba, type Rezept } from './klang';
import { protokolliere } from '../kern/protokoll';

type Art = 'tick' | 'setzen' | 'falsch' | 'dran' | 'gut' | 'ende';

let ctx: AudioContext | null = null;
export type TonArt = 'klicks' | 'spiel' | 'inhalt';
function audio(art: TonArt = 'inhalt'): AudioContext | null {
  if (!einst.ton) return null;
  if (art === 'klicks' && !einst.tonKlicks) return null;
  if (art === 'spiel' && !einst.tonSpiel) return null;
  if (art === 'inhalt' && !einst.tonInhalt) return null;
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'ambient';
    if (ctx && ctx.state === 'closed') ctx = null;
    if (!ctx) {
      ctx = new AudioContext();
      // Browser (Handy) unterbrechen den Ton gern (Bildschirm, Anruf, anderer Tab): sofort wieder aufnehmen
      ctx.addEventListener('statechange', () => { if (ctx) protokolliere('audio', 'state', `audio=${ctx.state} page=${document.visibilityState}`); if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && document.visibilityState === 'visible') void ctx.resume().catch(() => {}); });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') void ctx.resume().catch(() => {}); });
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}

// Klang je Art: Rezepte aus klang.ts (Rauschen, Holz-Resonanzen, FM-Glocken statt nackter Sinus-/Rechtecktöne)
const REZEPT: Record<Art, Rezept> = { tick: 'klick', setzen: 'holz', falsch: 'fehler', dran: 'dran', gut: 'erfolg', ende: 'fanfare' };
const MUSTER: Record<Art, number[]> = { tick: [8], setzen: [18], falsch: [20, 60, 20], dran: [40, 80, 40], gut: [15, 40, 15], ende: [30, 60, 60] };

function ton(art: Art): void {
  const a = audio(art === 'tick' ? 'klicks' : 'spiel');
  if (a) spiele(a, REZEPT[art]);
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
export function tonBereit(): void { audio('inhalt'); audio('spiel'); audio('klicks'); }

/// Zustand des Audio-Kontexts als Text (für das Protokoll).
export const tonZustand = (): string => (ctx ? ctx.state : 'keiner');

/// Gemeinsamer Audio-Kontext für Spiele mit eigener Klangerzeugung (z. B. Bühne). null, wenn Ton aus ist.
export function audioKontext(): AudioContext | null { return audio(); }

/// Ein einzelner Ton (z. B. Ton-Folge): immer gleiche Klangfarbe (Marimba), damit vorgemacht und nachgespielt gleich klingen.
export function spieleTon(frequenz: number, dauer = 0.4): void {
  const a = audio();
  if (a) marimba(a, frequenz, dauer);
}

/// Ein Rezept direkt abspielen (z. B. Stift am Glücksrad mit Stärke je Radgeschwindigkeit).
export function spieleKlang(rezept: Rezept, staerke = 1, hoehe = 1): void {
  const a = audio('spiel');
  if (a) spiele(a, rezept, staerke, hoehe);
}

/// Kurzer Stoß (z. B. Würfel schlägt auf): nur Vibration, kein Ton; folgt dem Vibrationsschalter.
export function vibriere(ms: number): void {
  if (einst.vibration && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
}
