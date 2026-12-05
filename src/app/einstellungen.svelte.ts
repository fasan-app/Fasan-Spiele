// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Einstellungen (Stil, Hell/Dunkel, Akzent, Ton, Vibration), sofort wirksam und sofort gespeichert. MPL-2.0
import { lesen, schreiben } from '../kern/speicher';
import { sprache, SPRACHEN } from '../texte';

export type Stil = 'ruhe' | 'spieltisch' | 'bauhaus';
/** Optik der Spielgrafik: flach (2D), plastisch (Licht, Glanz, Schatten aus Verläufen), foto (Maserung, Spiegelung, Randlicht). */
export type Optik = 'flach' | 'plastisch' | 'foto';
export interface Einstellungen {
  stil: Stil;
  optik: Optik;
  retro: boolean; // Arcade-Spiele im Retro-Look (grobe Pixel, wenige Farben, feste Zeilenstreifen)
  hell: 'system' | 'hell' | 'dunkel';
  akzent: string | null;
  ton: boolean;
  vibration: boolean;
  weniger: boolean; // weniger Bewegung (zusätzlich zur Systemeinstellung)
  sprache: string; // 'system' oder ein Sprachcode aus src/texte
  ergebnisseTeilen: boolean; // Partie-Ergebnisse öffentlich teilen (nur Schlüssel-Pseudonym, kein Name); Standard aus (A31)
}
const STANDARD: Einstellungen = { stil: 'ruhe', optik: 'plastisch', retro: true, hell: 'system', akzent: null, ton: true, vibration: true, weniger: false, sprache: 'system', ergebnisseTeilen: false };

export const einst: Einstellungen = $state({ ...STANDARD });

const systemDunkel = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

/** Sprache: gewählt, sonst die des Geräts, wenn sie fertig übersetzt ist, sonst Deutsch. Die Pseudosprache gibt es nur im Test. */
function spracheWaehlen(): string {
  const fertig = SPRACHEN.filter((x) => x.fertig).map((x) => x.code);
  if (einst.sprache !== 'system' && (fertig.includes(einst.sprache) || einst.sprache === 'qps')) return einst.sprache;
  const geraet = (navigator.languages ?? [navigator.language]).map((l) => l.slice(0, 2));
  return geraet.find((l) => fertig.includes(l)) ?? 'de';
}

export function anwenden(): void {
  const r = document.documentElement;
  sprache.code = spracheWaehlen();
  r.lang = sprache.code === 'qps' ? 'de' : sprache.code;
  r.dataset.stil = einst.stil;
  r.dataset.optik = einst.optik;
  r.dataset.retro = einst.retro ? 'an' : 'aus';
  r.dataset.hell = einst.hell === 'system' ? (systemDunkel?.matches ? 'dunkel' : 'hell') : einst.hell;
  if (einst.akzent) { r.dataset.akzent = ''; r.style.setProperty('--eigener-akzent', einst.akzent); }
  else { delete r.dataset.akzent; r.style.removeProperty('--eigener-akzent'); }
  r.style.setProperty('--dauer', einst.weniger || matchMedia('(prefers-reduced-motion: reduce)').matches ? '0ms' : '220ms');
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', getComputedStyle(r).getPropertyValue('--grund').trim() || '#F4F2EE');
}

export async function laden(): Promise<void> {
  Object.assign(einst, STANDARD, (await lesen<Partial<Einstellungen>>('einstellungen')) ?? {});
  // Nur für die Browser-Prüfung: Stil von außen setzen (wird nie gespeichert)
  const t = (window as unknown as { __fasanTest?: Partial<Einstellungen> }).__fasanTest;
  if (t) Object.assign(einst, t);
  anwenden();
  systemDunkel?.addEventListener('change', anwenden);
}

export async function aendern(teil: Partial<Einstellungen>): Promise<void> {
  Object.assign(einst, teil);
  anwenden();
  await schreiben('einstellungen', $state.snapshot(einst));
}
