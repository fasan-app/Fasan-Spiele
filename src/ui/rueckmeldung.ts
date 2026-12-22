// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Rückmeldung: Ton (Web Audio, selbst berechnete Klänge aus klang.ts) und Vibration. Vibration gibt es im Browser nur in
// Chromium (W3C-Umsetzungsbericht); auf dem iPhone löst ein verstecktes Schalter-Element beim Tippen die Taptic Engine aus (Safari 18).
// Darum ist jede Rückmeldung zusätzlich sichtbar. Audiotyp „ambient“: respektiert den Stummschalter, unterbricht keine Musik. MPL-2.0
import { einst } from '../app/einstellungen.svelte';
import { spiele, marimba, radLauf, klangVorladen, ladeProben, type Rezept } from './klang';
import { protokolliere } from '../kern/protokoll';

type Art = 'tick' | 'setzen' | 'falsch' | 'dran' | 'gut' | 'ende' | 'schluss';

let ctx: AudioContext | null = null, beobachtet = false, weckt = false;
/**
 * Angehaltenen Kontext wieder anwerfen. Firefox auf Android hält ihn manchmal an (Audiofokus, Bildschirm aus) und resume() bleibt
 * danach hängen – Protokoll 19.12.: ab da „audio=suspended, played=0“ in jedem Spiel. Lief er schon einmal und läuft nach 1 s noch
 * nicht wieder, wird er verworfen; die nächste Berührung legt einen frischen an. Ein frischer Kontext, der noch nie lief, wird nie
 * verworfen: Das Öffnen des Audioausgangs kann auf dem Handy länger dauern, und Verwerfen hätte sonst eine Schleife ohne Ton erzeugt.
 */
const liefSchon = new WeakSet<AudioContext>();
function wecken(c: AudioContext): void {
  if (weckt) return;
  weckt = true;
  const versuch = c.resume().catch(() => {});
  void Promise.race([versuch, new Promise((ok) => setTimeout(ok, 1000))]).then(() => {
    weckt = false;
    if (c === ctx && c.state !== 'running' && liefSchon.has(c) && document.visibilityState === 'visible') {
      protokolliere('audio', 'verworfen', `audio=${c.state}`);
      ctx = null; void c.close().catch(() => {});
    }
  });
}
// Jede Berührung ist eine Nutzergeste: hängt der Ton, hier neu anwerfen (nicht erst, wenn ein Spiel einen Ton will)
if (typeof document !== 'undefined') document.addEventListener('pointerdown', () => { if (einst.ton && (!ctx || ctx.state !== 'running')) audio('inhalt'); }, { capture: true, passive: true });
if (typeof window !== 'undefined') window.addEventListener('load', () => setTimeout(() => { if (einst.ton) klangVorladen(); }, 1500), { once: true });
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
      const c = ctx;
      void ladeProben(c);
      protokolliere('audio', 'neu', `audio=${c.state} page=${document.visibilityState}`);
      // Browser (Handy) unterbrechen den Ton gern (Bildschirm, Anruf, anderer Tab): sofort wieder aufnehmen
      c.addEventListener('statechange', () => { if (c.state === 'running') liefSchon.add(c); protokolliere('audio', 'state', `audio=${c.state} page=${document.visibilityState}`); if (c === ctx && c.state !== 'running' && c.state !== 'closed' && document.visibilityState === 'visible') void c.resume().catch(() => {}); });
      if (!beobachtet) { beobachtet = true; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') void ctx.resume().catch(() => {}); }); }
    }
    if (ctx.state === 'running') liefSchon.add(ctx); else wecken(ctx);
    return ctx;
  } catch { return null; }
}

// Klang je Art: Rezepte aus klang.ts (Familie Holz, Marimba, Vibrafon)
const REZEPT: Record<Art, Rezept> = { tick: 'klick', setzen: 'holz', falsch: 'fehler', dran: 'dran', gut: 'erfolg', ende: 'fanfare', schluss: 'signal' };
const MUSTER: Record<Art, number[]> = { tick: [8], setzen: [18], falsch: [20, 60, 20], dran: [40, 80, 40], gut: [15, 40, 15], ende: [30, 60, 60], schluss: [30] };

function ton(art: Art, staerke: number): void {
  const a = audio(art === 'tick' ? 'klicks' : 'spiel');
  if (a) spiele(a, REZEPT[art], staerke);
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

export function melde(art: Art, staerke = 1): void { ton(art, staerke); vibration(art); }

/// Ende einer Partie: Fanfare nur bei Sieg oder neuem Rekord, sonst ein ruhiger Schlusston (Nutzer 22.12.). Jubel nach einer
/// Niederlage wirkt wie Spott und nutzt sich ab.
export function meldeEnde(gewonnen: boolean): void { melde(gewonnen ? 'ende' : 'schluss'); }

/// Rekord, der gefeiert wird: übertrifft einen früheren Wert (die allererste Partie zählt nicht).
export const neuerRekord = (punkte: number, bisher: number): boolean => bisher > 0 && punkte > bisher;

/// Ton bereit machen – muss in einer Nutzeraktion (Tippen) passieren. Browser lassen Ton erst nach einer Geste zu; ohne diesen
/// Aufruf blieben Töne stumm, die später per Zeitgeber starten (gefunden bei der Ton-Folge: vorgemacht stumm, nachgespielt hörbar).
export function tonBereit(): void { audio('inhalt'); audio('spiel'); audio('klicks'); }

/// Zustand des Audio-Kontexts als Text (für das Protokoll).
export const tonZustand = (): string => (ctx ? ctx.state : 'keiner');

/// Gemeinsamer Audio-Kontext für Spiele mit eigener Klangerzeugung (z. B. Bühne). null, wenn Ton aus ist.
export function audioKontext(): AudioContext | null { return audio(); }

/// Laufgeräusch eines Rades (Glücksrad, Zufallsrad); null, wenn Spielton aus ist.
export function radLaufStarten(): ReturnType<typeof radLauf> | null { const a = audio('spiel'); return a ? radLauf(a) : null; }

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
